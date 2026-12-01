package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"html/template"
	"log"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

// limiter counts attempts per key in a sliding window. Keys are salted hashes of the client address
// and live only in memory.
type limiter struct {
	mu   sync.Mutex
	max  int
	win  time.Duration
	hits map[string][]time.Time
	salt []byte
}

func newLimiter(max int, win time.Duration) *limiter {
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)
	return &limiter{max: max, win: win, hits: map[string][]time.Time{}, salt: salt}
}

func (l *limiter) allow(key string, now time.Time) bool {
	h := sha256.Sum256(append(append([]byte{}, l.salt...), key...))
	k := string(h[:12])
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.hits) > 50000 { // keep memory bounded
		for kk, ts := range l.hits {
			if len(ts) == 0 || now.Sub(ts[len(ts)-1]) > l.win {
				delete(l.hits, kk)
			}
		}
	}
	kept := l.hits[k][:0]
	for _, t := range l.hits[k] {
		if now.Sub(t) < l.win {
			kept = append(kept, t)
		}
	}
	if len(kept) >= l.max {
		l.hits[k] = kept
		return false
	}
	l.hits[k] = append(kept, now)
	return true
}

type API struct {
	Store    *Store
	Sender   *Sender
	Worker   *Worker
	Cfg      Config
	perIP    *limiter
	global   *limiter
	perDest  *limiter
	unsubLim *limiter
	now      func() time.Time
	resolve  func(context.Context, string) error
}

func NewAPI(st *Store, sender *Sender, w *Worker, cfg Config) *API {
	return &API{
		Store: st, Sender: sender, Worker: w, Cfg: cfg,
		perIP:    newLimiter(cfg.PerIPHourly, time.Hour),
		global:   newLimiter(cfg.GlobalHourly, time.Hour),
		perDest:  newLimiter(3, time.Hour),
		unsubLim: newLimiter(60, time.Hour),
		now:      time.Now,
		resolve:  resolvesPublic,
	}
}

func (a *API) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /push/api/subscribe", a.subscribe)
	mux.HandleFunc("GET /push/api/unsubscribe", a.unsubscribePage)
	mux.HandleFunc("POST /push/api/unsubscribe", a.unsubscribe)
	mux.HandleFunc("GET /push/api/options", a.options)
	mux.HandleFunc("GET /push/api/health", a.health)
	return secure(mux)
}

func secure(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		h.ServeHTTP(w, r)
	})
}

// clientIP is the peer address or, when the peer is the local reverse proxy, the X-Real-IP it sets (else the last
// X-Forwarded-For hop).
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil && ip.IsLoopback() {
		if real := strings.TrimSpace(r.Header.Get("X-Real-IP")); real != "" {
			return real
		}
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			parts := strings.Split(xff, ",")
			return strings.TrimSpace(parts[len(parts)-1])
		}
	}
	return host
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, status int, code, detail string) {
	body := map[string]any{"ok": false, "error": code}
	if detail != "" {
		body["detail"] = detail
	}
	writeJSON(w, status, body)
}

type subscribeReq struct {
	Kind     string   `json:"kind"`
	URL      string   `json:"url"`
	Secret   string   `json:"secret"`
	BotToken string   `json:"bot_token"`
	ChatID   string   `json:"chat_id"`
	Types    []string `json:"types"`
	Vendors  []string `json:"vendors"`
	Lang     string   `json:"lang"`
	Website  string   `json:"website"` // left empty by people; filled by some bots
}

var reVendor = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,40}$`)

func randToken(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return base64.RawURLEncoding.EncodeToString(b)
}

func (a *API) subscribe(w http.ResponseWriter, r *http.Request) {
	if o := r.Header.Get("Origin"); o != "" && !a.sameOrigin(o) {
		fail(w, http.StatusForbidden, "origin", "")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 8<<10)
	var in subscribeReq
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, "bad_request", "")
		return
	}
	if in.Website != "" {
		fail(w, http.StatusBadRequest, "bad_request", "")
		return
	}
	// Event types and vendors.
	types := []string{}
	for _, t := range AllTypes {
		if contains(in.Types, t) {
			types = append(types, t)
		}
	}
	if len(types) == 0 || len(types) != len(in.Types) {
		fail(w, http.StatusBadRequest, "bad_types", "")
		return
	}
	vendors := []string{}
	for _, v := range in.Vendors {
		if !reVendor.MatchString(v) || len(vendors) >= 80 {
			fail(w, http.StatusBadRequest, "bad_vendors", "")
			return
		}
		if !contains(vendors, v) {
			vendors = append(vendors, v)
		}
	}
	lang := in.Lang
	if lang != "zh" {
		lang = "en"
	}
	t := Target{Kind: in.Kind, URL: in.URL, Secret: in.Secret, BotToken: in.BotToken, ChatID: in.ChatID}
	key, err := t.normalize()
	if err != nil {
		fail(w, http.StatusBadRequest, inputCode(err), "")
		return
	}
	if t.Kind == KindTelegram && t.BotToken == "" && a.Sender.TelegramToken == "" {
		fail(w, http.StatusBadRequest, "bad_bot_token", "")
		return
	}
	now := a.now()
	ip := clientIP(r)
	if !a.perIP.allow(ip, now) {
		fail(w, http.StatusTooManyRequests, "too_many", "")
		return
	}
	if !a.perDest.allow(key, now) || !a.global.allow("all", now) {
		fail(w, http.StatusTooManyRequests, "too_many", "")
		return
	}
	state, err := a.Store.TargetState(key)
	if err != nil {
		log.Printf("subscribe: store: %v", err)
		fail(w, http.StatusInternalServerError, "server", "")
		return
	}
	if state == "active" {
		fail(w, http.StatusConflict, "exists", "")
		return
	}
	if n, err := a.Store.CountActive(); err != nil || n >= a.Cfg.MaxSubs {
		fail(w, http.StatusServiceUnavailable, "full", "")
		return
	}
	if t.Kind == KindWebhook {
		u, _ := url.Parse(t.URL)
		if err := a.resolve(r.Context(), u.Hostname()); err != nil {
			fail(w, http.StatusBadRequest, "bad_url", "")
			return
		}
	}
	newSecret := ""
	if t.Kind == KindWebhook && t.Secret == "" {
		b := make([]byte, 24)
		_, _ = rand.Read(b)
		t.Secret = hex.EncodeToString(b)
		newSecret = t.Secret
	}
	token := randToken(24)
	sub := Sub{Target: t, Types: types, Vendors: vendors, Lang: lang}
	unsub := a.Cfg.BaseURL + "/push/api/unsubscribe?t=" + token
	if lang == "zh" {
		unsub += "&l=zh"
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	res := a.Sender.Send(ctx, t, testMessage(lang, unsub, types, vendors))
	cancel()
	if !res.OK {
		code := "test_failed"
		switch {
		case res.RetryAfter > 0:
			code = "test_rate_limited"
		case res.Code == "network":
			code = "unreachable"
		}
		log.Printf("subscribe: %s test failed: %s", t.Kind, res.Code)
		fail(w, http.StatusUnprocessableEntity, code, res.Code)
		return
	}
	id, err := a.Store.Upsert(key, sub, token, now)
	if errors.Is(err, ErrExists) {
		fail(w, http.StatusConflict, "exists", "")
		return
	}
	if err != nil {
		log.Printf("subscribe: store: %v", err)
		fail(w, http.StatusInternalServerError, "server", "")
		return
	}
	log.Printf("subscribe: sub %d created (%s, %d types, %d vendors)", id, t.Kind, len(types), len(vendors))
	out := map[string]any{"ok": true, "unsubscribe_url": unsub}
	if newSecret != "" {
		out["secret"] = newSecret
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) sameOrigin(o string) bool {
	u, err := url.Parse(o)
	if err != nil {
		return false
	}
	b, _ := url.Parse(a.Cfg.BaseURL)
	return u.Scheme == b.Scheme && strings.EqualFold(u.Host, b.Host)
}

func (a *API) options(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"kinds":            AllKinds,
		"types":            AllTypes,
		"telegram_bot":     a.Cfg.TelegramBotName,
		"telegram_channel": a.Cfg.PublicChannelLink,
	})
}

func (a *API) health(w http.ResponseWriter, r *http.Request) {
	st, err := a.Store.Stats()
	if err != nil {
		fail(w, http.StatusInternalServerError, "server", "")
		return
	}
	st.FeedAt, st.FeedErr = a.Worker.FeedState()
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "stats": st})
}

// Unsubscribe pages. The link in messages opens a page with a button, so a link preview or a
// security scanner opening the link does not unsubscribe anyone.

var reUnsubToken = regexp.MustCompile(`^[A-Za-z0-9_-]{32}$`)

var pageTmpl = template.Must(template.New("p").Parse(`<!doctype html>
<html lang="{{.HTMLLang}}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>{{.Title}}</title>
<style>
:root{--paper:#f4f1ea;--ink:#24201b;--mute:#736b61;--line:#e3ddd1;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--paper:#211f1c;--ink:#ede6da;--mute:#9d9486;--line:#3a3631}}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.7 "Source Serif 4","Songti SC","Noto Serif CJK SC",Georgia,serif}
main{max-width:30rem;margin:0 auto;padding:18vh 24px 48px}
h1{font-size:1.6rem;font-weight:600;margin:0 0 .4rem;letter-spacing:.01em}
p{margin:0 0 1.6rem;color:var(--mute)}
button{font:inherit;color:var(--paper);background:var(--ink);border:0;border-radius:999px;padding:.6rem 1.5rem;cursor:pointer;font-weight:600}
a{color:inherit}
.brand{display:block;margin-top:3rem;font-size:.85rem;color:var(--mute);text-decoration:none;border-top:1px solid var(--line);padding-top:1rem}
</style></head><body><main>
<h1>{{.Title}}</h1><p>{{.Body}}</p>
{{if .Token}}<form method="post" action="unsubscribe"><input type="hidden" name="t" value="{{.Token}}"><input type="hidden" name="l" value="{{.Lang}}"><button type="submit">{{.Button}}</button></form>{{end}}
<a class="brand" href="{{.Home}}">{{.Brand}}</a>
</main></body></html>`))

type pageData struct {
	HTMLLang, Lang, Title, Body, Button, Token, Home, Brand string
}

func (a *API) page(w http.ResponseWriter, status int, lang string, d pageData) {
	d.Lang = lang
	if lang == "zh" {
		d.HTMLLang, d.Brand, d.Home = "zh-CN", "AI 年鉴", a.Cfg.BaseURL+"/zh/"
	} else {
		d.HTMLLang, d.Brand, d.Home = "en", "AI Almanac", a.Cfg.BaseURL+"/"
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
	w.WriteHeader(status)
	_ = pageTmpl.Execute(w, d)
}

func pageLang(r *http.Request) string {
	if r.FormValue("l") == "zh" {
		return "zh"
	}
	return "en"
}

func (a *API) unsubscribePage(w http.ResponseWriter, r *http.Request) {
	lang := pageLang(r)
	tok := r.URL.Query().Get("t")
	if !reUnsubToken.MatchString(tok) {
		a.invalidLink(w, lang)
		return
	}
	if lang == "zh" {
		a.page(w, 200, lang, pageData{Title: "退订推送", Body: "这个群或频道将不再收到 AI 年鉴的推送。", Button: "确认退订", Token: tok})
	} else {
		a.page(w, 200, lang, pageData{Title: "Unsubscribe", Body: "This group or channel will stop receiving AI Almanac messages.", Button: "Unsubscribe", Token: tok})
	}
}

func (a *API) invalidLink(w http.ResponseWriter, lang string) {
	if lang == "zh" {
		a.page(w, 404, lang, pageData{Title: "链接无效", Body: "这个退订链接无效，或已经退订过了。"})
	} else {
		a.page(w, 404, lang, pageData{Title: "Link not valid", Body: "This unsubscribe link is not valid, or it was already used."})
	}
}

func (a *API) unsubscribe(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<10)
	if err := r.ParseForm(); err != nil {
		fail(w, http.StatusBadRequest, "bad_request", "")
		return
	}
	lang := pageLang(r)
	if !a.unsubLim.allow(clientIP(r), a.now()) {
		w.WriteHeader(http.StatusTooManyRequests)
		return
	}
	tok := r.PostFormValue("t")
	if !reUnsubToken.MatchString(tok) {
		a.invalidLink(w, lang)
		return
	}
	ok, err := a.Store.Unsubscribe(tok)
	if err != nil {
		log.Printf("unsubscribe: store: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	if !ok {
		a.invalidLink(w, lang)
		return
	}
	log.Printf("unsubscribe: one subscription removed")
	if lang == "zh" {
		a.page(w, 200, lang, pageData{Title: "已退订", Body: "不会再有推送发到这里。想重新订阅，回到网站再填一次就行。"})
	} else {
		a.page(w, 200, lang, pageData{Title: "Unsubscribed", Body: "No more messages will be sent there. To subscribe again, fill in the form on the site."})
	}
}
