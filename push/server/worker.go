package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"math/rand/v2"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
)

// backoff is the wait before each retry of a temporary failure; after the last one the message is dropped.
var backoff = []time.Duration{30 * time.Second, 2 * time.Minute, 10 * time.Minute, 30 * time.Minute, 2 * time.Hour}

const (
	maxStreak  = 3  // messages in a row that failed (after their retries) before a subscription stops
	maxLimited = 30 // rate-limit waits for one message before it is dropped
)

type Worker struct {
	Store       *Store
	Sender      *Sender
	Cfg         Config
	FeedClient  *http.Client
	PublicSubID int64

	wake     chan struct{}
	mu       sync.Mutex
	inflight map[int64]bool
	nextOK   map[int64]time.Time // earliest time the next message may go to a subscription
	sem      chan struct{}

	feedMu  sync.Mutex
	feedAt  time.Time
	feedErr string
	now     func() time.Time
}

func NewWorker(st *Store, sender *Sender, cfg Config) *Worker {
	return &Worker{
		Store:      st,
		Sender:     sender,
		Cfg:        cfg,
		FeedClient: &http.Client{Timeout: 30 * time.Second},
		wake:       make(chan struct{}, 1),
		inflight:   map[int64]bool{},
		nextOK:     map[int64]time.Time{},
		sem:        make(chan struct{}, 8),
		now:        time.Now,
	}
}

func (w *Worker) Wake() {
	select {
	case w.wake <- struct{}{}:
	default:
	}
}

func (w *Worker) unsubURL(sub Sub) string {
	if sub.ID == w.PublicSubID {
		return ""
	}
	u := w.Cfg.BaseURL + "/push/api/unsubscribe?t=" + sub.UnsubToken
	if sub.Lang == "zh" {
		u += "&l=zh"
	}
	return u
}

// Feed.

// readFeed loads the change feed from a URL (with a conditional request) or a local file.
// It returns a nil feed when nothing changed. commit remembers the version read; call it once the
// events are handled, so a bad read is tried again next time.
func (w *Worker) readFeed(ctx context.Context) (f *Feed, commit func(), err error) {
	src := w.Cfg.Feed
	var raw []byte
	commit = func() {}
	if strings.HasPrefix(src, "https://") || strings.HasPrefix(src, "http://") {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, src, nil)
		if err != nil {
			return nil, nil, err
		}
		req.Header.Set("User-Agent", "Loop-Push/1.0 (+https://loop.firmiana.si/push/)")
		if v, _ := w.Store.Meta("feed_etag:" + w.Cfg.Feed); v != "" {
			req.Header.Set("If-None-Match", v)
		}
		if v, _ := w.Store.Meta("feed_modified:" + w.Cfg.Feed); v != "" {
			req.Header.Set("If-Modified-Since", v)
		}
		resp, err := w.FeedClient.Do(req)
		if err != nil {
			return nil, nil, err
		}
		defer resp.Body.Close()
		if resp.StatusCode == http.StatusNotModified {
			return nil, commit, nil
		}
		if resp.StatusCode != http.StatusOK {
			return nil, nil, fmt.Errorf("feed: http %d", resp.StatusCode)
		}
		raw, err = io.ReadAll(io.LimitReader(resp.Body, 16<<20))
		if err != nil {
			return nil, nil, err
		}
		etag, mod := resp.Header.Get("ETag"), resp.Header.Get("Last-Modified")
		commit = func() {
			_ = w.Store.SetMeta("feed_etag:"+w.Cfg.Feed, etag)
			_ = w.Store.SetMeta("feed_modified:"+w.Cfg.Feed, mod)
		}
	} else {
		st, err := os.Stat(src)
		if err != nil {
			return nil, nil, err
		}
		stamp := st.ModTime().UTC().Format(time.RFC3339Nano) + fmt.Sprintf("/%d", st.Size())
		if v, _ := w.Store.Meta("feed_modified:" + w.Cfg.Feed); v == stamp {
			return nil, commit, nil
		}
		raw, err = os.ReadFile(src)
		if err != nil {
			return nil, nil, err
		}
		commit = func() { _ = w.Store.SetMeta("feed_modified:"+w.Cfg.Feed, stamp) }
	}
	f, err = parseFeed(raw)
	if err != nil {
		return nil, nil, err
	}
	return f, commit, nil
}

// PollOnce reads the feed and queues messages for events not seen before. The first read of a feed
// (a new install, or PUSH_FEED pointed somewhere else) only remembers what is in it, so the history
// is not sent.
func (w *Worker) PollOnce(ctx context.Context) error {
	f, commit, err := w.readFeed(ctx)
	w.feedMu.Lock()
	w.feedAt = w.now()
	w.feedErr = ""
	if err != nil {
		w.feedErr = err.Error()
	}
	w.feedMu.Unlock()
	if err != nil || f == nil {
		return err
	}
	if err := w.handleFeed(f); err != nil {
		return err
	}
	commit()
	return nil
}

func (w *Worker) handleFeed(f *Feed) error {
	now := w.now()
	var ids []string
	byID := map[string]Event{}
	for _, e := range f.Events {
		if !e.valid() {
			continue
		}
		if _, dup := byID[e.ID]; dup {
			continue
		}
		byID[e.ID] = e
		ids = append(ids, e.ID)
	}
	fresh, err := w.Store.MarkSeen(ids, now)
	if err != nil {
		return err
	}
	if boot, _ := w.Store.Meta("bootstrapped:" + w.Cfg.Feed); boot == "" {
		log.Printf("feed: first run, %d events remembered, none sent", len(ids))
		return w.Store.SetMeta("bootstrapped:"+w.Cfg.Feed, now.UTC().Format(time.RFC3339))
	}
	var events []Event
	for id := range fresh {
		e := byID[id]
		if e.Type == TypeLive {
			// Sent when it starts: one announced weeks ahead waits in the queue; one long over is not news.
			if now.Sub(e.Time) > 3*time.Hour || e.Time.Sub(now) > 60*24*time.Hour {
				continue
			}
		} else if now.Sub(e.Time) > w.Cfg.MaxAge || e.Time.Sub(now) > 24*time.Hour {
			continue // old news, or a date far in the future
		}
		events = append(events, e)
	}
	if len(events) == 0 {
		return nil
	}
	sort.Slice(events, func(i, j int) bool {
		if !events[i].Time.Equal(events[j].Time) {
			return events[i].Time.Before(events[j].Time)
		}
		return events[i].ID < events[j].ID
	})
	return w.fanOut(events, now)
}

const (
	changesQuiet   = 5 * time.Minute  // a changes message goes out this long after the last change…
	changesMaxWait = 30 * time.Minute // …or this long after the first, whichever comes first
	outageQuiet    = 30 * time.Minute // no second outage message about one vendor within this
)

func (w *Worker) changesURL(lang string) string {
	u := w.Cfg.ChangesURL
	if lang == "zh" {
		u += "zh/"
	}
	return u + "#recent"
}

// fanOut hands new events to each subscriber that wants them:
//   - catalog changes wait in pending and go out merged (FlushPending);
//   - an outage goes out at once, unless the subscriber got one about the same vendor in the last
//     30 minutes; its recovery goes out only to subscribers that got the outage message, and not when
//     both arrive in the same read (the outage message already says it is over);
//   - livestreams go out at once;
//   - past 10 such messages from one read, the rest become one summary.
func (w *Worker) fanOut(events []Event, now time.Time) error {
	subs, err := w.Store.ActiveSubs()
	if err != nil {
		return err
	}
	openedHere := map[string]bool{}
	for _, e := range events {
		if e.Type == TypeOutage && !e.resolved() {
			openedHere[e.alertKey()] = true
		}
	}
	queued, held := 0, 0
	for _, sub := range subs {
		var changes []Event
		type alert struct {
			kind   string
			e      Event
			opened time.Time
		}
		var alerts []alert
		vendorDone := map[string]bool{}
		for _, e := range events {
			if !sub.wants(e) {
				continue
			}
			switch {
			case e.catalog():
				changes = append(changes, e)
			case e.Type == TypeLive:
				alerts = append(alerts, alert{MsgLive, e, time.Time{}})
			case e.resolved():
				if openedHere[e.alertKey()] {
					continue
				}
				at, ok, err := w.Store.OutageSent(sub.ID, e.alertKey())
				if err != nil {
					return err
				}
				if ok {
					alerts = append(alerts, alert{MsgResolved, e, at})
				}
			case e.Type == TypeOutage:
				if vendorDone[e.Vendor] {
					continue
				}
				recent, err := w.Store.RecentOutage(sub.ID, e.Vendor, now.Add(-outageQuiet))
				if err != nil {
					return err
				}
				vendorDone[e.Vendor] = true
				if !recent {
					alerts = append(alerts, alert{MsgOutage, e, time.Time{}})
				}
			}
		}
		if len(changes) > 0 {
			if err := w.Store.AddPending(sub.ID, changes, now); err != nil {
				return err
			}
			held += len(changes)
		}
		var rest []Event
		for i, a := range alerts {
			if i >= maxAlertsBatch {
				rest = append(rest, a.e)
				continue
			}
			at := now
			if a.kind == MsgLive && a.e.Time.After(now) {
				at = a.e.Time
			}
			if err := w.Store.Enqueue(sub.ID, a.kind, []Event{a.e}, at, a.opened); err != nil {
				return err
			}
			queued++
		}
		if len(rest) > 0 {
			if err := w.Store.Enqueue(sub.ID, MsgSummary, rest, now, time.Time{}); err != nil {
				return err
			}
			queued++
		}
	}
	log.Printf("feed: %d new events, %d messages queued, %d changes waiting to be merged", len(events), queued, held)
	w.Wake()
	return nil
}

func (w *Worker) RunFeed(ctx context.Context) {
	t := time.NewTicker(w.Cfg.FeedInterval)
	defer t.Stop()
	for {
		if err := w.PollOnce(ctx); err != nil && !errors.Is(err, context.Canceled) {
			log.Printf("feed: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// Sending.

func (w *Worker) RunDispatch(ctx context.Context) {
	t := time.NewTicker(time.Second)
	defer t.Stop()
	for {
		w.DispatchOnce(ctx)
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		case <-w.wake:
		}
	}
}

// DispatchOnce starts sends for due messages: at most one in flight per subscription, spaced by the
// platform's limit, and at most 8 at a time overall.
func (w *Worker) DispatchOnce(ctx context.Context) {
	now := w.now()
	if _, err := w.Store.FlushPending(now, changesQuiet, changesMaxWait); err != nil {
		log.Printf("pending: %v", err)
	}
	jobs, err := w.Store.DueJobs(now, 200)
	if err != nil {
		log.Printf("queue: %v", err)
		return
	}
	for _, j := range jobs {
		w.mu.Lock()
		busy := w.inflight[j.SubID]
		next := w.nextOK[j.SubID]
		if !busy && next.After(now) {
			w.mu.Unlock()
			_ = w.Store.Reschedule(j.ID, next, j.Attempts, j.Limited)
			continue
		}
		if busy {
			w.mu.Unlock()
			continue
		}
		w.inflight[j.SubID] = true
		w.mu.Unlock()
		select {
		case w.sem <- struct{}{}:
		case <-ctx.Done():
			return
		}
		go func(j Job) {
			defer func() { <-w.sem }()
			w.process(ctx, j)
		}(j)
	}
}

// waitIdle blocks until no send is in flight (tests and shutdown).
func (w *Worker) waitIdle() {
	for i := 0; i < cap(w.sem); i++ {
		w.sem <- struct{}{}
	}
	for i := 0; i < cap(w.sem); i++ {
		<-w.sem
	}
}

func (w *Worker) process(ctx context.Context, j Job) {
	defer func() {
		w.mu.Lock()
		delete(w.inflight, j.SubID)
		w.mu.Unlock()
	}()
	sub, err := w.Store.GetSub(j.SubID)
	if err != nil || !sub.Active {
		_ = w.Store.DeleteJob(j.ID)
		return
	}
	unsub := w.unsubURL(sub)
	var m Message
	switch {
	case j.Kind == MsgOutage && len(j.Events) == 1:
		m = outageMessage(j.Events[0], sub.Lang, unsub)
	case j.Kind == MsgResolved && len(j.Events) == 1:
		m = resolvedMessage(j.Events[0], j.OpenedAt, sub.Lang, unsub)
	case j.Kind == MsgLive && len(j.Events) == 1:
		m = liveMessage(j.Events[0], sub.Lang, unsub)
	case j.Kind == MsgSummary:
		m = summaryMessage(j.Events, sub.Lang, unsub, w.changesURL(sub.Lang))
	default:
		m = changesMessage(j.Events, sub.Lang, unsub, w.changesURL(sub.Lang), w.now())
	}
	m.Key = fmt.Sprintf("%s:%d:%d", m.Kind, sub.ID, j.ID)
	sctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	res := w.Sender.Send(sctx, sub.Target, m)
	cancel()
	now := w.now()
	w.mu.Lock()
	w.nextOK[j.SubID] = now.Add(minGap[sub.Target.Kind])
	if res.RetryAfter > 0 {
		w.nextOK[j.SubID] = now.Add(res.RetryAfter)
	}
	w.mu.Unlock()

	switch {
	case res.OK:
		_ = w.Store.DeleteJob(j.ID)
		_ = w.Store.RecordOK(sub.ID, now)
		if len(j.Events) == 1 {
			e := j.Events[0]
			if j.Kind == MsgOutage {
				_ = w.Store.RecordOutage(sub.ID, e.alertKey(), e.Vendor, e.Time, now)
			}
		}
	case res.RetryAfter > 0 && j.Limited < maxLimited:
		_ = w.Store.Reschedule(j.ID, now.Add(res.RetryAfter), j.Attempts, j.Limited+1)
		log.Printf("send: sub %d rate limited, retry in %s", sub.ID, res.RetryAfter.Round(time.Second))
	case res.Retry && j.Attempts < len(backoff):
		wait := backoff[j.Attempts]
		wait += time.Duration(rand.Int64N(int64(wait / 5)))
		_ = w.Store.Reschedule(j.ID, now.Add(wait), j.Attempts+1, j.Limited)
		log.Printf("send: sub %d %s, retry %d in %s", sub.ID, res.Code, j.Attempts+1, wait.Round(time.Second))
	default:
		_ = w.Store.DeleteJob(j.ID)
		stopped, err := w.Store.RecordFailure(sub.ID, res.Code, res.Gone, maxStreak)
		if err != nil {
			log.Printf("store: %v", err)
		}
		if stopped {
			log.Printf("send: sub %d %s, subscription stopped", sub.ID, res.Code)
		} else {
			log.Printf("send: sub %d %s, message dropped", sub.ID, res.Code)
		}
	}
}

func (w *Worker) FeedState() (string, string) {
	w.feedMu.Lock()
	defer w.feedMu.Unlock()
	at := ""
	if !w.feedAt.IsZero() {
		at = w.feedAt.UTC().Format(time.RFC3339)
	}
	return at, w.feedErr
}
