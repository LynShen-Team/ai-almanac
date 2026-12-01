package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// hook is a fake destination that records what it got and answers with a chosen status.
type hook struct {
	mu     sync.Mutex
	bodies []map[string]any
	status int
	srv    *httptest.Server
}

func newHook(t *testing.T) *hook {
	h := &hook{status: 200}
	h.srv = httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		var m map[string]any
		_ = json.Unmarshal(raw, &m)
		h.mu.Lock()
		h.bodies = append(h.bodies, m)
		st := h.status
		h.mu.Unlock()
		w.WriteHeader(st)
	}))
	t.Cleanup(h.srv.Close)
	return h
}

func (h *hook) count() int { h.mu.Lock(); defer h.mu.Unlock(); return len(h.bodies) }
func (h *hook) last() map[string]any {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.bodies[len(h.bodies)-1]
}
func (h *hook) setStatus(s int) { h.mu.Lock(); h.status = s; h.mu.Unlock() }

type tenv struct {
	t     *testing.T
	store *Store
	w     *Worker
	api   *API
	srv   *httptest.Server
	feed  string
	now   time.Time
}

func newEnv(t *testing.T) *tenv {
	dir := t.TempDir()
	key := bytes.Repeat([]byte{7}, 32)
	st, err := OpenStore(filepath.Join(dir, "push.db"), key)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	client := newHTTPClient(true)
	client.Transport.(*http.Transport).TLSClientConfig = &tls.Config{InsecureSkipVerify: true}
	sender := &Sender{Client: client}
	cfg := Config{BaseURL: "https://loop.example", ChangesURL: "https://loop.example/", Feed: filepath.Join(dir, "events.json"),
		MaxAge: 72 * time.Hour, MaxSubs: 100, PerIPHourly: 50, GlobalHourly: 500}
	e := &tenv{t: t, store: st, feed: cfg.Feed, now: time.Now()}
	e.w = NewWorker(st, sender, cfg)
	e.w.now = func() time.Time { return e.now }
	e.api = NewAPI(st, sender, e.w, cfg)
	e.api.resolve = func(context.Context, string) error { return nil }
	e.srv = httptest.NewServer(e.api.Routes())
	t.Cleanup(e.srv.Close)
	return e
}

func (e *tenv) writeFeed(events ...Event) {
	raw, _ := json.Marshal(Feed{Version: 1, Events: events})
	if err := os.WriteFile(e.feed, raw, 0o644); err != nil {
		e.t.Fatal(err)
	}
	// make sure the file looks changed even within the same mtime tick
	_ = os.Chtimes(e.feed, e.now, e.now.Add(time.Duration(len(events))*time.Second))
}

func (e *tenv) subscribe(body map[string]any) (int, map[string]any) {
	raw, _ := json.Marshal(body)
	resp, err := http.Post(e.srv.URL+"/push/api/subscribe", "application/json", bytes.NewReader(raw))
	if err != nil {
		e.t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&out)
	return resp.StatusCode, out
}

// drain runs the dispatcher until nothing is due, moving the clock past any waits.
func (e *tenv) drain() {
	for i := 0; i < 50; i++ {
		e.w.DispatchOnce(context.Background())
		e.w.waitIdle()
		jobs, _ := e.store.DueJobs(e.now.Add(3*time.Hour), 10)
		if len(jobs) == 0 {
			return
		}
		e.now = e.now.Add(5 * time.Second)
		if due, _ := e.store.DueJobs(e.now, 1); len(due) == 0 {
			e.now = e.now.Add(3 * time.Hour)
		}
	}
}

func ev(id, typ, vendor string, at time.Time) Event {
	return Event{ID: id, Type: typ, Time: at, Vendor: vendor, VendorName: Text{En: strings.ToUpper(vendor)},
		Title: Text{En: "title " + id, Zh: "标题 " + id}, URL: "https://loop.example/x/" + id}
}

func TestSubscribeSendsTestAndStores(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL + "/in", "types": []string{"price", "outage"}, "lang": "zh"})
	if st != 200 || out["ok"] != true {
		t.Fatalf("subscribe: %d %v", st, out)
	}
	if out["secret"] == nil || out["unsubscribe_url"] == nil {
		t.Fatalf("subscribe response lacks secret or unsubscribe link: %v", out)
	}
	if h.count() != 1 || h.last()["test"] != true {
		t.Fatalf("test message not sent: %d", h.count())
	}
	// The same address again is refused.
	st, out = e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL + "/in", "types": []string{"price"}})
	if st != 409 || out["error"] != "exists" {
		t.Fatalf("duplicate: %d %v", st, out)
	}
	// A destination that fails the test message is not stored.
	bad := newHook(t)
	bad.setStatus(400)
	st, out = e.subscribe(map[string]any{"kind": "webhook", "url": bad.srv.URL + "/in", "types": []string{"price"}})
	if st != 422 || out["error"] != "test_failed" || out["detail"] != "http_400" {
		t.Fatalf("failed test: %d %v", st, out)
	}
	if n, _ := e.store.CountActive(); n != 1 {
		t.Fatalf("active subs = %d", n)
	}
	// Bad input.
	for _, b := range []map[string]any{
		{"kind": "webhook", "url": h.srv.URL, "types": []string{}},
		{"kind": "webhook", "url": h.srv.URL, "types": []string{"gossip"}},
		{"kind": "feishu", "url": h.srv.URL, "types": []string{"price"}},
		{"kind": "webhook", "url": h.srv.URL, "types": []string{"price"}, "vendors": []string{"Bad Vendor"}},
		{"kind": "webhook", "url": h.srv.URL, "types": []string{"price"}, "website": "x"},
		{"kind": "webhook", "url": h.srv.URL, "types": []string{"price"}, "extra": 1},
	} {
		if st, _ := e.subscribe(b); st != 400 {
			t.Errorf("bad input %v: status %d", b, st)
		}
	}
}

func TestPerIPLimit(t *testing.T) {
	e := newEnv(t)
	e.api.perIP = newLimiter(2, time.Hour)
	for i := 0; i < 3; i++ {
		h := newHook(t)
		st, _ := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": []string{"price"}})
		if i < 2 && st != 200 || i == 2 && st != 429 {
			t.Fatalf("attempt %d: status %d", i, st)
		}
	}
}

func TestFeedToDelivery(t *testing.T) {
	e := newEnv(t)
	all := newHook(t)
	onlyDS := newHook(t)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": all.srv.URL, "types": AllTypes}); st != 200 {
		t.Fatal(out)
	}
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": onlyDS.srv.URL, "types": []string{"price"}, "vendors": []string{"deepseek"}}); st != 200 {
		t.Fatal(out)
	}
	ctx := context.Background()

	// First read only remembers.
	e.writeFeed(ev("old", TypePrice, "deepseek", e.now.Add(-time.Hour)))
	if err := e.w.PollOnce(ctx); err != nil {
		t.Fatal(err)
	}
	e.drain()
	if all.count() != 1 || onlyDS.count() != 1 {
		t.Fatalf("bootstrap sent messages: %d %d", all.count(), onlyDS.count())
	}

	// Two new events, one old event that just appeared (ignored), one already seen.
	e.writeFeed(
		ev("old", TypePrice, "deepseek", e.now.Add(-time.Hour)),
		ev("p1", TypePrice, "deepseek", e.now),
		ev("o1", TypeOutage, "openai", e.now),
		ev("ancient", TypeNew, "openai", e.now.Add(-30*24*time.Hour)),
	)
	if err := e.w.PollOnce(ctx); err != nil {
		t.Fatal(err)
	}
	e.drain()
	if all.count() != 3 {
		t.Fatalf("all-subscriber got %d messages, want 1 test + 2 events", all.count())
	}
	if onlyDS.count() != 2 {
		t.Fatalf("deepseek-subscriber got %d messages, want 1 test + 1 event", onlyDS.count())
	}
	last := onlyDS.last()
	if evs := last["events"].([]any); len(evs) != 1 || evs[0].(map[string]any)["id"] != "p1" {
		t.Fatalf("wrong event delivered: %v", last)
	}
	if !strings.HasPrefix(last["unsubscribe_url"].(string), "https://loop.example/push/api/unsubscribe?t=") {
		t.Fatalf("no unsubscribe link: %v", last)
	}

	// Polling again with the same file sends nothing.
	if err := e.w.PollOnce(ctx); err != nil {
		t.Fatal(err)
	}
	e.drain()
	if all.count() != 3 {
		t.Fatalf("re-poll resent: %d", all.count())
	}

	// Many events at once become one digest.
	var many []Event
	for i := 0; i < 12; i++ {
		many = append(many, ev(fmt.Sprintf("n%d", i), TypeNew, "google", e.now))
	}
	e.writeFeed(many...)
	if err := e.w.PollOnce(ctx); err != nil {
		t.Fatal(err)
	}
	e.drain()
	if all.count() != 4 || len(all.last()["events"].([]any)) != 12 {
		t.Fatalf("digest: %d messages, last %v", all.count(), all.last()["title"])
	}
}

func TestFailureStreakStops(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": AllTypes}); st != 200 {
		t.Fatal(out)
	}
	ctx := context.Background()
	e.writeFeed()
	_ = e.w.PollOnce(ctx)
	h.setStatus(400) // a permanent error: counted, not retried
	var evs []Event
	for i := 0; i < 3; i++ {
		evs = append(evs, ev(fmt.Sprintf("f%d", i), TypeNew, "x", e.now))
		e.writeFeed(evs...)
		if err := e.w.PollOnce(ctx); err != nil {
			t.Fatal(err)
		}
		e.drain()
	}
	if n, _ := e.store.CountActive(); n != 0 {
		t.Fatalf("subscription still active after %d failures", maxStreak)
	}
	// A paused destination can subscribe again once it works.
	h.setStatus(200)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": AllTypes}); st != 200 {
		t.Fatalf("resubscribe: %d %v", st, out)
	}
}

func TestRetryThenSuccess(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": AllTypes}); st != 200 {
		t.Fatal(out)
	}
	ctx := context.Background()
	e.writeFeed()
	_ = e.w.PollOnce(ctx)
	h.setStatus(503)
	e.writeFeed(ev("r1", TypeOutage, "x", e.now))
	_ = e.w.PollOnce(ctx)
	e.w.DispatchOnce(ctx)
	e.w.waitIdle()
	jobs, _ := e.store.DueJobs(e.now.Add(time.Hour), 10)
	if len(jobs) != 1 || jobs[0].Attempts != 1 {
		t.Fatalf("job not rescheduled: %+v", jobs)
	}
	h.setStatus(200)
	e.drain()
	if n, _ := e.store.QueueLen(); n != 0 {
		t.Fatalf("queue not empty: %d", n)
	}
	sub, _ := e.store.GetSub(jobs[0].SubID)
	if sub.FailStreak != 0 || !sub.Active {
		t.Fatalf("sub after retry: %+v", sub)
	}
}

func TestUnsubscribe(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	_, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": AllTypes, "lang": "zh"})
	link := out["unsubscribe_url"].(string)
	u, _ := url.Parse(link)
	tok := u.Query().Get("t")

	// Opening the link only shows a button.
	resp, err := http.Get(e.srv.URL + "/push/api/unsubscribe?" + u.RawQuery)
	if err != nil {
		t.Fatal(err)
	}
	page, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || !strings.Contains(string(page), "确认退订") {
		t.Fatalf("unsubscribe page: %d %s", resp.StatusCode, page)
	}
	if n, _ := e.store.CountActive(); n != 1 {
		t.Fatal("GET must not unsubscribe")
	}
	resp, err = http.PostForm(e.srv.URL+"/push/api/unsubscribe", url.Values{"t": {tok}, "l": {"zh"}})
	if err != nil {
		t.Fatal(err)
	}
	page, _ = io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || !strings.Contains(string(page), "已退订") {
		t.Fatalf("unsubscribe: %d %s", resp.StatusCode, page)
	}
	if n, _ := e.store.CountActive(); n != 0 {
		t.Fatal("still subscribed")
	}
	resp, _ = http.PostForm(e.srv.URL+"/push/api/unsubscribe", url.Values{"t": {tok}})
	resp.Body.Close()
	if resp.StatusCode != 404 {
		t.Fatalf("second unsubscribe: %d", resp.StatusCode)
	}
}

func TestTargetEncryptedAtRest(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL + "/very-secret-path", "types": AllTypes}); st != 200 {
		t.Fatal(out)
	}
	e.store.Close()
	raw, err := os.ReadFile(filepath.Join(filepath.Dir(e.feed), "push.db"))
	if err != nil {
		t.Fatal(err)
	}
	wal, _ := os.ReadFile(filepath.Join(filepath.Dir(e.feed), "push.db-wal"))
	if bytes.Contains(raw, []byte("very-secret-path")) || bytes.Contains(wal, []byte("very-secret-path")) {
		t.Fatal("webhook address stored in clear text")
	}
}

func TestTelegramDefaultBot(t *testing.T) {
	e := newEnv(t)
	var got []string
	var mu sync.Mutex
	tg := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		got = append(got, r.URL.Path)
		mu.Unlock()
		w.Write([]byte(`{"ok":true}`))
	}))
	defer tg.Close()
	e.api.Sender.TelegramBaseURL = tg.URL
	// No default bot: a bot token is required.
	if st, out := e.subscribe(map[string]any{"kind": "telegram", "chat_id": "@somechannel", "types": AllTypes}); st != 400 || out["error"] != "bad_bot_token" {
		t.Fatalf("no default bot: %d %v", st, out)
	}
	e.api.Sender.TelegramToken = "42:default"
	if st, out := e.subscribe(map[string]any{"kind": "telegram", "chat_id": "@somechannel", "types": AllTypes}); st != 200 {
		t.Fatalf("default bot: %d %v", st, out)
	}
	if len(got) != 1 || got[0] != "/bot42:default/sendMessage" {
		t.Fatalf("telegram calls: %v", got)
	}
}

func TestPublicChannel(t *testing.T) {
	e := newEnv(t)
	cfg := e.w.Cfg
	cfg.PublicChat = "@ai_almanac"
	cfg.TelegramToken = "42:x"
	id1, err := ensurePublic(e.store, cfg)
	if err != nil || id1 <= 0 {
		t.Fatal(id1, err)
	}
	id2, err := ensurePublic(e.store, cfg)
	if err != nil || id2 != id1 {
		t.Fatalf("second ensurePublic: %d %v", id2, err)
	}
	e.w.PublicSubID = id1
	sub, _ := e.store.GetSub(id1)
	if e.w.unsubURL(sub) != "" {
		t.Fatal("public channel messages must not carry an unsubscribe link")
	}
}
