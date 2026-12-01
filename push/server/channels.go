package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Channel kinds.
const (
	KindFeishu   = "feishu"
	KindDingTalk = "dingtalk"
	KindWeCom    = "wecom"
	KindTelegram = "telegram"
	KindDiscord  = "discord"
	KindWebhook  = "webhook"
)

var AllKinds = []string{KindFeishu, KindDingTalk, KindWeCom, KindTelegram, KindDiscord, KindWebhook}

// minGap is the least time between two messages to the same destination. Each is a little under the
// platform's published limit (Feishu 5/s and 100/min, DingTalk and WeCom 20/min, Telegram about
// 20/min per group, Discord 5 per 2 s per webhook).
var minGap = map[string]time.Duration{
	KindFeishu:   1500 * time.Millisecond,
	KindDingTalk: 3500 * time.Millisecond,
	KindWeCom:    3500 * time.Millisecond,
	KindTelegram: 3500 * time.Millisecond,
	KindDiscord:  1000 * time.Millisecond,
	KindWebhook:  1000 * time.Millisecond,
}

// Target is where one subscription sends. It is stored encrypted and never logged.
type Target struct {
	Kind     string `json:"k"`
	URL      string `json:"u,omitempty"` // webhook URL (all kinds but telegram)
	Secret   string `json:"s,omitempty"` // signing secret: Feishu, DingTalk, generic webhook
	BotToken string `json:"t,omitempty"` // telegram
	ChatID   string `json:"c,omitempty"` // telegram
}

var (
	reFeishuPath  = regexp.MustCompile(`^/open-apis/bot/v2/hook/[A-Za-z0-9-]{8,80}$`)
	reDiscordPath = regexp.MustCompile(`^/api(/v\d+)?/webhooks/\d{5,25}/[A-Za-z0-9_-]{20,100}$`)
	reTGToken     = regexp.MustCompile(`^\d{5,15}:[A-Za-z0-9_-]{30,50}$`)
	reTGChat      = regexp.MustCompile(`^(-?\d{1,20}|@[A-Za-z][A-Za-z0-9_]{4,31})$`)
	reToken       = regexp.MustCompile(`^[A-Za-z0-9_-]{8,128}$`)
)

var errInput = errors.New("input")

func inputErr(code string) error { return fmt.Errorf("%w:%s", errInput, code) }

// inputCode returns the short error code given to the subscribe form, or "".
func inputCode(err error) string {
	if errors.Is(err, errInput) {
		return strings.TrimPrefix(err.Error(), "input:")
	}
	return ""
}

// normalize checks a target from the form and puts it in canonical form. It returns the dedupe key:
// the same group bot or chat always gives the same key, however the address was typed.
func (t *Target) normalize() (string, error) {
	t.URL = strings.TrimSpace(t.URL)
	t.Secret = strings.TrimSpace(t.Secret)
	t.BotToken = strings.TrimSpace(t.BotToken)
	t.ChatID = strings.TrimSpace(t.ChatID)
	if len(t.URL) > 2048 || len(t.Secret) > 256 {
		return "", inputErr("too_long")
	}
	if t.Kind == KindTelegram {
		if t.BotToken != "" && !reTGToken.MatchString(t.BotToken) {
			return "", inputErr("bad_bot_token")
		}
		if !reTGChat.MatchString(t.ChatID) {
			return "", inputErr("bad_chat_id")
		}
		t.URL, t.Secret = "", ""
		bot := "default"
		if t.BotToken != "" {
			bot = strings.SplitN(t.BotToken, ":", 2)[0]
		}
		return "telegram:" + bot + ":" + strings.ToLower(t.ChatID), nil
	}
	t.BotToken, t.ChatID = "", ""
	u, err := url.Parse(t.URL)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Host == "" || u.Fragment != "" {
		return "", inputErr("bad_url")
	}
	host := strings.ToLower(u.Hostname())
	switch t.Kind {
	case KindFeishu:
		if (host != "open.feishu.cn" && host != "open.larksuite.com") || u.Port() != "" || !reFeishuPath.MatchString(u.Path) {
			return "", inputErr("bad_url")
		}
		t.URL = "https://" + host + u.Path
	case KindDingTalk:
		tok := u.Query().Get("access_token")
		if host != "oapi.dingtalk.com" || u.Port() != "" || u.Path != "/robot/send" || !reToken.MatchString(tok) {
			return "", inputErr("bad_url")
		}
		t.URL = "https://oapi.dingtalk.com/robot/send?access_token=" + tok
	case KindWeCom:
		key := u.Query().Get("key")
		if host != "qyapi.weixin.qq.com" || u.Port() != "" || u.Path != "/cgi-bin/webhook/send" || !reToken.MatchString(key) {
			return "", inputErr("bad_url")
		}
		t.URL = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=" + key
		t.Secret = "" // WeCom group bots have no signing
	case KindDiscord:
		switch host {
		case "discord.com", "discordapp.com", "ptb.discord.com", "canary.discord.com":
		default:
			return "", inputErr("bad_url")
		}
		if u.Port() != "" || !reDiscordPath.MatchString(u.Path) {
			return "", inputErr("bad_url")
		}
		parts := strings.Split(u.Path, "/")
		t.URL = "https://discord.com/api/webhooks/" + parts[len(parts)-2] + "/" + parts[len(parts)-1]
		t.Secret = ""
	case KindWebhook:
		if strings.ContainsAny(u.Host, " \t") {
			return "", inputErr("bad_url")
		}
		u.Host = strings.ToLower(u.Host)
		t.URL = u.String()
	default:
		return "", inputErr("bad_kind")
	}
	return t.Kind + ":" + t.URL, nil
}

// Message is what gets sent, before it is put in a platform's format.
type Message struct {
	Lang   string
	Title  string
	Lines  []Line
	Unsub  string
	Test   bool
	Events []Event // for the generic webhook body
}

type Line struct {
	Text string
	URL  string
}

func (m Message) unsubWord() string {
	if m.Lang == "zh" {
		return "退订"
	}
	return "Unsubscribe"
}

func (m Message) brand() string {
	if m.Lang == "zh" {
		return "AI 年鉴"
	}
	return "AI Almanac"
}

// plain is the message as one block of text, for kinds without rich formatting.
func (m Message) plain() string {
	var b strings.Builder
	b.WriteString(m.Title)
	for _, l := range m.Lines {
		b.WriteString("\n")
		b.WriteString(l.Text)
		if l.URL != "" {
			b.WriteString(" " + l.URL)
		}
	}
	if m.Unsub != "" {
		b.WriteString("\n\n" + m.brand() + " · " + m.unsubWord() + ": " + m.Unsub)
	}
	return b.String()
}

func mdText(s string) string {
	r := strings.NewReplacer("[", "(", "]", ")", "\n", " ")
	return r.Replace(s)
}

func (m Message) markdown() string {
	var b strings.Builder
	b.WriteString("**" + mdText(m.Title) + "**\n")
	for _, l := range m.Lines {
		b.WriteString("\n")
		if l.URL != "" {
			b.WriteString("[" + mdText(l.Text) + "](" + l.URL + ")")
		} else {
			b.WriteString(mdText(l.Text))
		}
		b.WriteString("\n")
	}
	if m.Unsub != "" {
		b.WriteString("\n" + m.brand() + " · [" + m.unsubWord() + "](" + m.Unsub + ")")
	}
	return b.String()
}

// request builds the HTTP request for a target. now is passed in so signatures are testable.
func buildRequest(ctx context.Context, t Target, m Message, now time.Time, tgDefaultToken string) (*http.Request, error) {
	var (
		body any
		dest = t.URL
	)
	switch t.Kind {
	case KindFeishu:
		var rows [][]map[string]string
		for _, l := range m.Lines {
			if l.URL != "" {
				rows = append(rows, []map[string]string{{"tag": "a", "text": l.Text, "href": l.URL}})
			} else {
				rows = append(rows, []map[string]string{{"tag": "text", "text": l.Text}})
			}
		}
		if m.Unsub != "" {
			rows = append(rows, []map[string]string{{"tag": "text", "text": m.brand() + " · "}, {"tag": "a", "text": m.unsubWord(), "href": m.Unsub}})
		}
		lang := "en_us"
		if m.Lang == "zh" {
			lang = "zh_cn"
		}
		p := map[string]any{
			"msg_type": "post",
			"content":  map[string]any{"post": map[string]any{lang: map[string]any{"title": m.Title, "content": rows}}},
		}
		if t.Secret != "" {
			ts := strconv.FormatInt(now.Unix(), 10)
			mac := hmac.New(sha256.New, []byte(ts+"\n"+t.Secret))
			p["timestamp"] = ts
			p["sign"] = base64.StdEncoding.EncodeToString(mac.Sum(nil))
		}
		body = p
	case KindDingTalk:
		body = map[string]any{"msgtype": "markdown", "markdown": map[string]string{"title": m.Title, "text": m.markdown()}}
		if t.Secret != "" {
			ts := strconv.FormatInt(now.UnixMilli(), 10)
			mac := hmac.New(sha256.New, []byte(t.Secret))
			mac.Write([]byte(ts + "\n" + t.Secret))
			dest += "&timestamp=" + ts + "&sign=" + url.QueryEscape(base64.StdEncoding.EncodeToString(mac.Sum(nil)))
		}
	case KindWeCom:
		body = map[string]any{"msgtype": "markdown", "markdown": map[string]string{"content": m.markdown()}}
	case KindTelegram:
		tok := t.BotToken
		if tok == "" {
			tok = tgDefaultToken
		}
		if tok == "" {
			return nil, errors.New("no telegram bot token")
		}
		dest = "https://api.telegram.org/bot" + tok + "/sendMessage"
		var b strings.Builder
		b.WriteString("<b>" + html.EscapeString(m.Title) + "</b>")
		for _, l := range m.Lines {
			b.WriteString("\n")
			if l.URL != "" {
				b.WriteString(`<a href="` + html.EscapeString(l.URL) + `">` + html.EscapeString(l.Text) + "</a>")
			} else {
				b.WriteString(html.EscapeString(l.Text))
			}
		}
		if m.Unsub != "" {
			b.WriteString("\n\n" + html.EscapeString(m.brand()) + ` · <a href="` + html.EscapeString(m.Unsub) + `">` + m.unsubWord() + "</a>")
		}
		body = map[string]any{
			"chat_id":              t.ChatID,
			"text":                 b.String(),
			"parse_mode":           "HTML",
			"link_preview_options": map[string]bool{"is_disabled": true},
		}
	case KindDiscord:
		var b strings.Builder
		for i, l := range m.Lines {
			if i > 0 {
				b.WriteString("\n")
			}
			if l.URL != "" {
				b.WriteString("[" + mdText(l.Text) + "](" + l.URL + ")")
			} else {
				b.WriteString(l.Text)
			}
		}
		if m.Unsub != "" {
			b.WriteString("\n\n[" + m.unsubWord() + "](" + m.Unsub + ")")
		}
		desc := b.String()
		if len(desc) > 4000 {
			desc = desc[:4000]
		}
		title := m.Title
		if len(title) > 250 {
			title = title[:250]
		}
		body = map[string]any{
			"username":         m.brand(),
			"allowed_mentions": map[string]any{"parse": []string{}},
			"embeds":           []map[string]any{{"title": title, "description": desc, "color": 0x2b2b2b, "footer": map[string]string{"text": m.brand()}}},
		}
	case KindWebhook:
		events := m.Events
		if events == nil {
			events = []Event{}
		}
		body = map[string]any{"type": "ai-almanac.push", "test": m.Test, "lang": m.Lang, "title": m.Title, "text": m.plain(), "events": events, "unsubscribe_url": m.Unsub}
	default:
		return nil, fmt.Errorf("unknown kind")
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, dest, bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json; charset=utf-8")
	req.Header.Set("User-Agent", "AI-Almanac-Push/1.0 (+https://loop.firmiana.si/push/)")
	if t.Kind == KindWebhook && t.Secret != "" {
		ts := strconv.FormatInt(now.Unix(), 10)
		req.Header.Set("X-Almanac-Timestamp", ts)
		req.Header.Set("X-Almanac-Signature", "sha256="+webhookSignature(t.Secret, ts, raw))
	}
	return req, nil
}

// webhookSignature is HMAC-SHA256(secret, timestamp + "." + body), hex.
func webhookSignature(secret, ts string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + "."))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

// Result says what happened to one send, and what to do next.
type Result struct {
	OK         bool
	RetryAfter time.Duration // rate limited: try again after this, without counting a failure
	Retry      bool          // temporary failure: retry with backoff
	Gone       bool          // the destination no longer exists or refuses us: stop this subscription
	Code       string        // short reason, safe to store and log (never contains the address)
}

// Sender sends messages. It holds the HTTP client and the default Telegram bot token.
type Sender struct {
	Client          *http.Client
	TelegramToken   string
	TelegramBaseURL string // tests only
	Now             func() time.Time
}

func (s *Sender) Send(ctx context.Context, t Target, m Message) Result {
	now := time.Now
	if s.Now != nil {
		now = s.Now
	}
	req, err := buildRequest(ctx, t, m, now(), s.TelegramToken)
	if err != nil {
		return Result{Gone: true, Code: "build"}
	}
	if t.Kind == KindTelegram && s.TelegramBaseURL != "" {
		u, _ := url.Parse(s.TelegramBaseURL)
		req.URL.Scheme, req.URL.Host = u.Scheme, u.Host
	}
	resp, err := s.Client.Do(req)
	if err != nil {
		if errors.Is(err, errBlockedAddr) {
			return Result{Gone: true, Code: "blocked_address"}
		}
		return Result{Retry: true, Code: "network"}
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	return classify(t.Kind, resp, raw)
}

func retryAfterHeader(resp *http.Response) time.Duration {
	if v := resp.Header.Get("Retry-After"); v != "" {
		if n, err := strconv.ParseFloat(v, 64); err == nil && n >= 0 {
			return clampWait(time.Duration(n * float64(time.Second)))
		}
		if t, err := http.ParseTime(v); err == nil {
			return clampWait(time.Until(t))
		}
	}
	return time.Minute
}

func clampWait(d time.Duration) time.Duration {
	if d < time.Second {
		return time.Second
	}
	if d > time.Hour {
		return time.Hour
	}
	return d
}

func classify(kind string, resp *http.Response, raw []byte) Result {
	st := resp.StatusCode
	httpCode := "http_" + strconv.Itoa(st)
	if st == http.StatusTooManyRequests {
		wait := retryAfterHeader(resp)
		var j struct {
			RetryAfter float64 `json:"retry_after"`
			Parameters struct {
				RetryAfter float64 `json:"retry_after"`
			} `json:"parameters"`
		}
		if json.Unmarshal(raw, &j) == nil {
			if j.Parameters.RetryAfter > 0 {
				wait = clampWait(time.Duration(j.Parameters.RetryAfter * float64(time.Second)))
			} else if j.RetryAfter > 0 {
				wait = clampWait(time.Duration(j.RetryAfter * float64(time.Second)))
			}
		}
		return Result{RetryAfter: wait, Code: "rate_limited"}
	}
	if st >= 500 || st == http.StatusRequestTimeout {
		return Result{Retry: true, Code: httpCode}
	}
	switch kind {
	case KindFeishu:
		if st != 200 {
			return Result{Gone: st == 404, Code: httpCode}
		}
		var j struct {
			Code       *int `json:"code"`
			StatusCode *int `json:"StatusCode"`
		}
		_ = json.Unmarshal(raw, &j)
		c := 0
		if j.Code != nil {
			c = *j.Code
		} else if j.StatusCode != nil {
			c = *j.StatusCode
		}
		switch c {
		case 0:
			return Result{OK: true}
		case 11232: // frequency limited
			return Result{RetryAfter: time.Minute, Code: "feishu_11232"}
		case 19001: // webhook token invalid: the bot was removed
			return Result{Gone: true, Code: "feishu_19001"}
		}
		return Result{Code: "feishu_" + strconv.Itoa(c)}
	case KindDingTalk, KindWeCom:
		if st != 200 {
			return Result{Gone: st == 404, Code: httpCode}
		}
		var j struct {
			ErrCode int `json:"errcode"`
		}
		if err := json.Unmarshal(raw, &j); err != nil {
			return Result{Retry: true, Code: "bad_reply"}
		}
		c := j.ErrCode
		code := kind + "_" + strconv.Itoa(c)
		switch {
		case c == 0:
			return Result{OK: true}
		case kind == KindDingTalk && c == 130101, kind == KindWeCom && c == 45009:
			return Result{RetryAfter: time.Minute, Code: code}
		case kind == KindDingTalk && (c == 300001 || c == 400101 || c == 400102 || c == 300005):
			return Result{Gone: true, Code: code}
		case kind == KindWeCom && (c == 93000 || c == 40001 || c == 40014):
			return Result{Gone: true, Code: code}
		case c == -1: // system busy
			return Result{Retry: true, Code: code}
		}
		return Result{Code: code}
	case KindTelegram:
		if st == 200 {
			return Result{OK: true}
		}
		var j struct {
			Description string `json:"description"`
		}
		_ = json.Unmarshal(raw, &j)
		d := strings.ToLower(j.Description)
		if st == 401 || st == 403 || st == 404 || strings.Contains(d, "chat not found") || strings.Contains(d, "upgraded to a supergroup") {
			return Result{Gone: true, Code: httpCode}
		}
		return Result{Code: httpCode}
	default: // discord, webhook
		if st >= 200 && st < 300 {
			return Result{OK: true}
		}
		return Result{Gone: st == 404 || st == 410 || (kind == KindDiscord && st == 401), Code: httpCode}
	}
}
