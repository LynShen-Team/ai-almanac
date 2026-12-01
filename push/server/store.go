package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

// The database holds only what sending needs: the encrypted destination, the chosen event types and
// vendors, the language, and delivery state. No names, emails or IP addresses.

const schema = `
CREATE TABLE IF NOT EXISTS subs (
  id          INTEGER PRIMARY KEY,
  kind        TEXT NOT NULL,
  target      BLOB NOT NULL,          -- AES-GCM sealed Target JSON
  target_key  BLOB NOT NULL UNIQUE,   -- HMAC of the canonical destination, for "one subscription per address"
  unsub_key   BLOB NOT NULL UNIQUE,   -- HMAC of the unsubscribe token, for lookup
  unsub       BLOB NOT NULL,          -- AES-GCM sealed unsubscribe token, to put the link in each message
  types       TEXT NOT NULL,          -- comma-separated event types
  vendors     TEXT NOT NULL,          -- comma-separated vendor ids, empty = all
  lang        TEXT NOT NULL,
  active      INTEGER NOT NULL DEFAULT 1,
  fail_streak INTEGER NOT NULL DEFAULT 0,
  last_code   TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  last_ok_at  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS queue (
  id        INTEGER PRIMARY KEY,
  sub_id    INTEGER NOT NULL REFERENCES subs(id) ON DELETE CASCADE,
  events    TEXT NOT NULL,            -- JSON array of events in this message
  attempts  INTEGER NOT NULL DEFAULT 0,
  limited   INTEGER NOT NULL DEFAULT 0,
  next_at   INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS queue_next ON queue(next_at);
CREATE TABLE IF NOT EXISTS seen (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
`

type Store struct {
	db      *sql.DB
	aead    cipher.AEAD
	hashKey []byte
}

func deriveKey(master []byte, label string) []byte {
	m := hmac.New(sha256.New, master)
	m.Write([]byte(label))
	return m.Sum(nil)
}

func OpenStore(path string, master []byte) (*Store, error) {
	if len(master) < 32 {
		return nil, errors.New("key must be at least 32 bytes")
	}
	dsn := "file:" + path + "?_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_pragma=foreign_keys(1)&_pragma=synchronous(NORMAL)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // one writer; the service is small
	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("schema: %w", err)
	}
	block, _ := aes.NewCipher(deriveKey(master, "almanac-push/encrypt/v1"))
	aead, _ := cipher.NewGCM(block)
	return &Store{db: db, aead: aead, hashKey: deriveKey(master, "almanac-push/lookup/v1")}, nil
}

func (s *Store) Close() error { return s.db.Close() }

func (s *Store) keyOf(v string) []byte {
	m := hmac.New(sha256.New, s.hashKey)
	m.Write([]byte(v))
	return m.Sum(nil)
}

func (s *Store) seal(plain []byte) []byte {
	nonce := make([]byte, s.aead.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		panic(err)
	}
	return s.aead.Seal(nonce, nonce, plain, nil)
}

func (s *Store) open(sealed []byte) ([]byte, error) {
	n := s.aead.NonceSize()
	if len(sealed) < n {
		return nil, errors.New("sealed value too short")
	}
	return s.aead.Open(nil, sealed[:n], sealed[n:], nil)
}

// Sub is one subscription as the sender sees it.
type Sub struct {
	ID         int64
	Target     Target
	Types      []string
	Vendors    []string
	Lang       string
	Active     bool
	FailStreak int
	UnsubToken string
}

func (s Sub) wants(e Event) bool {
	if !contains(s.Types, e.Type) {
		return false
	}
	return len(s.Vendors) == 0 || contains(s.Vendors, e.Vendor)
}

func contains(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

func splitList(s string) []string {
	if s == "" {
		return nil
	}
	return strings.Split(s, ",")
}

var ErrExists = errors.New("already subscribed")

// TargetState reports whether a destination already has a subscription: "", "active" or "paused".
func (s *Store) TargetState(targetKey string) (string, error) {
	var active int
	err := s.db.QueryRow(`SELECT active FROM subs WHERE target_key = ?`, s.keyOf(targetKey)).Scan(&active)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if active == 1 {
		return "active", nil
	}
	return "paused", nil
}

// Upsert stores a new subscription, or replaces a paused one for the same destination (a new
// subscribe after the destination was fixed). An active subscription for the destination is an error.
func (s *Store) Upsert(targetKey string, sub Sub, unsubToken string, now time.Time) (int64, error) {
	plain, err := json.Marshal(sub.Target)
	if err != nil {
		return 0, err
	}
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	tk := s.keyOf(targetKey)
	var id int64
	var active int
	err = tx.QueryRow(`SELECT id, active FROM subs WHERE target_key = ?`, tk).Scan(&id, &active)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		res, err := tx.Exec(`INSERT INTO subs (kind, target, target_key, unsub_key, unsub, types, vendors, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
			sub.Target.Kind, s.seal(plain), tk, s.keyOf("unsub:"+unsubToken), s.seal([]byte(unsubToken)), strings.Join(sub.Types, ","), strings.Join(sub.Vendors, ","), sub.Lang, now.Unix())
		if err != nil {
			return 0, err
		}
		id, _ = res.LastInsertId()
	case err != nil:
		return 0, err
	case active == 1:
		return 0, ErrExists
	default:
		if _, err := tx.Exec(`UPDATE subs SET target=?, unsub_key=?, unsub=?, types=?, vendors=?, lang=?, active=1, fail_streak=0, last_code='', created_at=? WHERE id=?`,
			s.seal(plain), s.keyOf("unsub:"+unsubToken), s.seal([]byte(unsubToken)), strings.Join(sub.Types, ","), strings.Join(sub.Vendors, ","), sub.Lang, now.Unix(), id); err != nil {
			return 0, err
		}
		if _, err := tx.Exec(`DELETE FROM queue WHERE sub_id=?`, id); err != nil {
			return 0, err
		}
	}
	return id, tx.Commit()
}

// SubIDByTarget returns the subscription id for a destination, or 0.
func (s *Store) SubIDByTarget(targetKey string) (int64, error) {
	var id int64
	err := s.db.QueryRow(`SELECT id FROM subs WHERE target_key = ?`, s.keyOf(targetKey)).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, nil
	}
	return id, err
}

// Unsubscribe deletes the subscription for a token. It reports whether one was found.
func (s *Store) Unsubscribe(token string) (bool, error) {
	res, err := s.db.Exec(`DELETE FROM subs WHERE unsub_key = ?`, s.keyOf("unsub:"+token))
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

func (s *Store) scanSub(id int64, kind string, sealed, unsub []byte, types, vendors, lang string, active, streak int) (Sub, error) {
	plain, err := s.open(sealed)
	if err != nil {
		return Sub{}, fmt.Errorf("sub %d: cannot decrypt target", id)
	}
	var t Target
	if err := json.Unmarshal(plain, &t); err != nil {
		return Sub{}, fmt.Errorf("sub %d: bad target", id)
	}
	tok, err := s.open(unsub)
	if err != nil {
		return Sub{}, fmt.Errorf("sub %d: cannot decrypt token", id)
	}
	return Sub{ID: id, Target: t, Types: splitList(types), Vendors: splitList(vendors), Lang: lang, Active: active == 1, FailStreak: streak, UnsubToken: string(tok)}, nil
}

func (s *Store) ActiveSubs() ([]Sub, error) {
	rows, err := s.db.Query(`SELECT id, kind, target, unsub, types, vendors, lang, active, fail_streak FROM subs WHERE active = 1`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Sub
	for rows.Next() {
		var (
			id                         int64
			kind, types, vendors, lang string
			sealed, unsub              []byte
			active, streak             int
		)
		if err := rows.Scan(&id, &kind, &sealed, &unsub, &types, &vendors, &lang, &active, &streak); err != nil {
			return nil, err
		}
		sub, err := s.scanSub(id, kind, sealed, unsub, types, vendors, lang, active, streak)
		if err != nil {
			return nil, err
		}
		out = append(out, sub)
	}
	return out, rows.Err()
}

func (s *Store) GetSub(id int64) (Sub, error) {
	var (
		kind, types, vendors, lang string
		sealed, unsub              []byte
		active, streak             int
	)
	err := s.db.QueryRow(`SELECT kind, target, unsub, types, vendors, lang, active, fail_streak FROM subs WHERE id = ?`, id).
		Scan(&kind, &sealed, &unsub, &types, &vendors, &lang, &active, &streak)
	if err != nil {
		return Sub{}, err
	}
	return s.scanSub(id, kind, sealed, unsub, types, vendors, lang, active, streak)
}

func (s *Store) CountActive() (int, error) {
	var n int
	err := s.db.QueryRow(`SELECT COUNT(*) FROM subs WHERE active = 1`).Scan(&n)
	return n, err
}

// Seen events.

// MarkSeen records event ids and returns the ones that were new.
func (s *Store) MarkSeen(ids []string, now time.Time) (map[string]bool, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	fresh := map[string]bool{}
	for _, id := range ids {
		res, err := tx.Exec(`INSERT OR IGNORE INTO seen (id, at) VALUES (?, ?)`, id, now.Unix())
		if err != nil {
			return nil, err
		}
		if n, _ := res.RowsAffected(); n > 0 {
			fresh[id] = true
		}
	}
	// Ids that left the feed long ago are not needed any more.
	if _, err := tx.Exec(`DELETE FROM seen WHERE at < ?`, now.Add(-120*24*time.Hour).Unix()); err != nil {
		return nil, err
	}
	return fresh, tx.Commit()
}

func (s *Store) Meta(k string) (string, error) {
	var v string
	err := s.db.QueryRow(`SELECT v FROM meta WHERE k = ?`, k).Scan(&v)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return v, err
}

func (s *Store) SetMeta(k, v string) error {
	_, err := s.db.Exec(`INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, k, v)
	return err
}

// Queue.

type Job struct {
	ID       int64
	SubID    int64
	Events   []Event
	Attempts int
	Limited  int
}

func (s *Store) Enqueue(subID int64, events []Event, at time.Time) error {
	raw, err := json.Marshal(events)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(`INSERT INTO queue (sub_id, events, next_at, created_at) VALUES (?, ?, ?, ?)`, subID, string(raw), at.UnixMilli(), at.Unix())
	return err
}

func (s *Store) DueJobs(now time.Time, limit int) ([]Job, error) {
	rows, err := s.db.Query(`SELECT id, sub_id, events, attempts, limited FROM queue WHERE next_at <= ? ORDER BY next_at, id LIMIT ?`, now.UnixMilli(), limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Job
	for rows.Next() {
		var j Job
		var raw string
		if err := rows.Scan(&j.ID, &j.SubID, &raw, &j.Attempts, &j.Limited); err != nil {
			return nil, err
		}
		if err := json.Unmarshal([]byte(raw), &j.Events); err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return out, rows.Err()
}

func (s *Store) Reschedule(jobID int64, at time.Time, attempts, limited int) error {
	_, err := s.db.Exec(`UPDATE queue SET next_at = ?, attempts = ?, limited = ? WHERE id = ?`, at.UnixMilli(), attempts, limited, jobID)
	return err
}

func (s *Store) DeleteJob(jobID int64) error {
	_, err := s.db.Exec(`DELETE FROM queue WHERE id = ?`, jobID)
	return err
}

func (s *Store) QueueLen() (int, error) {
	var n int
	err := s.db.QueryRow(`SELECT COUNT(*) FROM queue`).Scan(&n)
	return n, err
}

// RecordOK resets the failure streak after a successful send.
func (s *Store) RecordOK(subID int64, now time.Time) error {
	_, err := s.db.Exec(`UPDATE subs SET fail_streak = 0, last_code = '', last_ok_at = ? WHERE id = ?`, now.Unix(), subID)
	return err
}

// RecordFailure counts a failed message. After maxStreak failures in a row, or at once when the
// destination is gone, the subscription stops (active = 0) and its queued messages are dropped.
// It reports whether the subscription was stopped.
func (s *Store) RecordFailure(subID int64, code string, gone bool, maxStreak int) (bool, error) {
	tx, err := s.db.Begin()
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	var streak int
	if err := tx.QueryRow(`UPDATE subs SET fail_streak = fail_streak + 1, last_code = ? WHERE id = ? RETURNING fail_streak`, code, subID).Scan(&streak); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return false, nil
		}
		return false, err
	}
	stop := gone || streak >= maxStreak
	if stop {
		if _, err := tx.Exec(`UPDATE subs SET active = 0 WHERE id = ?`, subID); err != nil {
			return false, err
		}
		if _, err := tx.Exec(`DELETE FROM queue WHERE sub_id = ?`, subID); err != nil {
			return false, err
		}
	}
	return stop, tx.Commit()
}

// Stats are counts only, for the health endpoint.
type Stats struct {
	Active  int            `json:"active"`
	Paused  int            `json:"paused"`
	ByKind  map[string]int `json:"by_kind"`
	Queue   int            `json:"queue"`
	FeedAt  string         `json:"feed_checked_at,omitempty"`
	FeedErr string         `json:"feed_error,omitempty"`
}

func (s *Store) Stats() (Stats, error) {
	st := Stats{ByKind: map[string]int{}}
	rows, err := s.db.Query(`SELECT kind, active, COUNT(*) FROM subs GROUP BY kind, active`)
	if err != nil {
		return st, err
	}
	defer rows.Close()
	for rows.Next() {
		var kind string
		var active, n int
		if err := rows.Scan(&kind, &active, &n); err != nil {
			return st, err
		}
		if active == 1 {
			st.Active += n
			st.ByKind[kind] += n
		} else {
			st.Paused += n
		}
	}
	st.Queue, _ = s.QueueLen()
	return st, rows.Err()
}
