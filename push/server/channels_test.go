package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestNormalize(t *testing.T) {
	cases := []struct {
		kind, url, want, err string
	}{
		{KindFeishu, "https://open.feishu.cn/open-apis/bot/v2/hook/0b1c2d3e-aaaa-bbbb-cccc-1234567890ab", "feishu:https://open.feishu.cn/open-apis/bot/v2/hook/0b1c2d3e-aaaa-bbbb-cccc-1234567890ab", ""},
		{KindFeishu, "https://OPEN.larksuite.com/open-apis/bot/v2/hook/abcdef12", "feishu:https://open.larksuite.com/open-apis/bot/v2/hook/abcdef12", ""},
		{KindFeishu, "https://evil.example/open-apis/bot/v2/hook/abcdef12", "", "bad_url"},
		{KindFeishu, "http://open.feishu.cn/open-apis/bot/v2/hook/abcdef12", "", "bad_url"},
		{KindDingTalk, "https://oapi.dingtalk.com/robot/send?access_token=abcdef0123456789&x=1", "dingtalk:https://oapi.dingtalk.com/robot/send?access_token=abcdef0123456789", ""},
		{KindDingTalk, "https://oapi.dingtalk.com/robot/send", "", "bad_url"},
		{KindWeCom, "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=693a91f6-7xxx-4bc4-97a0-0ec2sifa5aaa", "wecom:https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=693a91f6-7xxx-4bc4-97a0-0ec2sifa5aaa", ""},
		{KindDiscord, "https://discordapp.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_-0123", "discord:https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_-0123", ""},
		{KindDiscord, "https://discord.com/api/v10/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_-0123", "discord:https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_-0123", ""},
		{KindDiscord, "https://discord.com/channels/1/2", "", "bad_url"},
		{KindWebhook, "https://Hooks.Example.com/x?y=1", "webhook:https://hooks.example.com/x?y=1", ""},
		{KindWebhook, "https://user:pw@hooks.example.com/x", "", "bad_url"},
		{KindWebhook, "ftp://hooks.example.com/x", "", "bad_url"},
		{"sms", "https://x.example", "", "bad_kind"},
	}
	for _, c := range cases {
		tg := Target{Kind: c.kind, URL: c.url}
		got, err := tg.normalize()
		if inputCode(err) != c.err {
			t.Errorf("%s %s: err %v, want %q", c.kind, c.url, err, c.err)
			continue
		}
		if got != c.want {
			t.Errorf("%s %s: key %q, want %q", c.kind, c.url, got, c.want)
		}
	}
	tg := Target{Kind: KindTelegram, BotToken: "123456789:AAH-abcdefghijklmnopqrstuvwxyz012345", ChatID: "@MyChannel"}
	if key, err := tg.normalize(); err != nil || key != "telegram:123456789:@mychannel" {
		t.Errorf("telegram: %q %v", key, err)
	}
	tg = Target{Kind: KindTelegram, BotToken: "nope", ChatID: "-100123"}
	if _, err := tg.normalize(); inputCode(err) != "bad_bot_token" {
		t.Errorf("telegram bad token: %v", err)
	}
}

func readBody(t *testing.T, r *http.Request) map[string]any {
	t.Helper()
	raw, _ := io.ReadAll(r.Body)
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	return m
}

var testNow = time.Unix(1764633600, 0)

func sampleMessage() Message {
	return changesMessage([]Event{{ID: "e1", Type: TypePrice, Change: "cut", Subject: Text{En: "V4 Flash"}, Time: testNow, Vendor: "deepseek",
		VendorName: Text{En: "DeepSeek", Zh: "深度求索"}, Title: Text{En: "V4 Flash price cut", Zh: "V4 Flash 降价"},
		Summary: Text{En: "input $0.3 → $0.15 per 1M tokens", Zh: "输入 $0.3 → $0.15 / 百万 token"},
		URL:     "https://api-docs.deepseek.com/quick_start/pricing"}}, "zh", "https://loop.firmiana.si/push/api/unsubscribe?t=x&l=zh", "https://loop.firmiana.si/push/zh/#recent", testNow)
}

func TestFeishuSign(t *testing.T) {
	tg := Target{Kind: KindFeishu, URL: "https://open.feishu.cn/open-apis/bot/v2/hook/abcdef12", Secret: "sec"}
	req, err := buildRequest(context.Background(), tg, sampleMessage(), testNow, "")
	if err != nil {
		t.Fatal(err)
	}
	m := readBody(t, req)
	ts := "1764633600"
	mac := hmac.New(sha256.New, []byte(ts+"\nsec"))
	if m["timestamp"] != ts || m["sign"] != base64.StdEncoding.EncodeToString(mac.Sum(nil)) {
		t.Fatalf("feishu sign: %v %v", m["timestamp"], m["sign"])
	}
	text := m["content"].(map[string]any)["text"].(string)
	if m["msg_type"] != "text" || !strings.HasPrefix(text, "【Loop 动态】12月2日 08:00\n降价｜深度求索 · V4 Flash　输入 $0.3 → $0.15 / 百万 token\n") || !strings.HasSuffix(text, "\n\n退订：https://loop.firmiana.si/push/api/unsubscribe?t=x&l=zh") {
		t.Fatalf("feishu text: %q", text)
	}
}

func TestDingTalkSign(t *testing.T) {
	tg := Target{Kind: KindDingTalk, URL: "https://oapi.dingtalk.com/robot/send?access_token=abcdef0123456789", Secret: "SECxyz"}
	req, err := buildRequest(context.Background(), tg, sampleMessage(), testNow, "")
	if err != nil {
		t.Fatal(err)
	}
	q := req.URL.Query()
	ts := "1764633600000"
	mac := hmac.New(sha256.New, []byte("SECxyz"))
	mac.Write([]byte(ts + "\nSECxyz"))
	if q.Get("timestamp") != ts || q.Get("sign") != base64.StdEncoding.EncodeToString(mac.Sum(nil)) || q.Get("access_token") != "abcdef0123456789" {
		t.Fatalf("dingtalk sign: %v", q)
	}
	m := readBody(t, req)
	text := m["text"].(map[string]any)["content"].(string)
	if m["msgtype"] != "text" || !strings.Contains(text, "退订：https://loop.firmiana.si/push/api/unsubscribe?t=x&l=zh") || !strings.Contains(text, "降价｜") || !strings.Contains(text, "Loop") {
		t.Fatalf("dingtalk text: %s", text)
	}
}

func TestWebhookSignature(t *testing.T) {
	tg := Target{Kind: KindWebhook, URL: "https://hooks.example.com/in", Secret: "s3"}
	req, err := buildRequest(context.Background(), tg, sampleMessage(), testNow, "")
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := io.ReadAll(req.Body)
	mac := hmac.New(sha256.New, []byte("s3"))
	mac.Write([]byte("1764633600." + string(raw)))
	want := "sha256=" + strings.ToLower(hexOf(mac.Sum(nil)))
	if req.Header.Get("X-Almanac-Signature") != want || req.Header.Get("X-Almanac-Timestamp") != "1764633600" {
		t.Fatalf("webhook signature %q, want %q", req.Header.Get("X-Almanac-Signature"), want)
	}
	var body struct {
		Type   string  `json:"type"`
		Events []Event `json:"events"`
		Unsub  string  `json:"unsubscribe_url"`
	}
	_ = json.Unmarshal(raw, &body)
	if body.Type != "ai-almanac.push" || len(body.Events) != 1 || body.Unsub == "" {
		t.Fatalf("webhook body: %s", raw)
	}
}

func TestTelegramPlainText(t *testing.T) {
	m := sampleMessage()
	req, err := buildRequest(context.Background(), Target{Kind: KindTelegram, ChatID: "-1001"}, m, testNow, "1:tok")
	if err != nil {
		t.Fatal(err)
	}
	if req.URL.Path != "/bot1:tok/sendMessage" {
		t.Fatalf("path %s", req.URL.Path)
	}
	body := readBody(t, req)
	if body["text"] != m.Text() || body["parse_mode"] != nil {
		t.Fatalf("telegram body %v", body)
	}
	if _, err := buildRequest(context.Background(), Target{Kind: KindTelegram, ChatID: "-1001"}, m, testNow, ""); err == nil {
		t.Fatal("telegram without any token should fail")
	}
}

func TestDiscordEscapesButKeepsLinks(t *testing.T) {
	m := outageMessage(Event{ID: "o", Type: TypeOutage, Time: testNow, Vendor: "x", VendorName: Text{En: "x_AI"}, Title: Text{En: "*Elevated* errors @everyone"},
		URL: "https://status.example.com/incidents/a_b*c"}, "en", "")
	req, err := buildRequest(context.Background(), Target{Kind: KindDiscord, URL: "https://discord.com/api/webhooks/1/x"}, m, testNow, "")
	if err != nil {
		t.Fatal(err)
	}
	c := readBody(t, req)["content"].(string)
	if !strings.Contains(c, `x\_AI: \*Elevated\* errors @everyone`) || !strings.Contains(c, "https://status.example.com/incidents/a_b*c") {
		t.Fatalf("discord content %q", c)
	}
}

func TestChangesMessageOrderAndCap(t *testing.T) {
	var evs []Event
	for i := 0; i < 25; i++ {
		evs = append(evs, Event{ID: fmt.Sprintf("n%02d", i), Type: TypeNew, Change: "new", Subject: Text{En: fmt.Sprintf("m%02d", i)}, Vendor: "b", VendorName: Text{En: "B", Zh: "B"}, Time: testNow})
	}
	evs = append(evs,
		Event{ID: "r", Type: TypeRetire, Change: "removed", Subject: Text{En: "old"}, Vendor: "a", VendorName: Text{En: "A", Zh: "A"}, Time: testNow},
		Event{ID: "nm", Type: TypeNew, Change: "new-model", Subject: Text{En: "fresh"}, Vendor: "z", VendorName: Text{En: "Z", Zh: "Z"}, Time: testNow},
	)
	m := changesMessage(evs, "zh", "", "https://loop.example/push/zh/#recent", testNow)
	if len(m.Lines) != maxChangeLines+1 || m.Lines[0] != "新模型｜Z · fresh" || m.Lines[1] != "上新｜B · m00" {
		t.Fatalf("lines: %q", m.Lines)
	}
	if m.Lines[maxChangeLines] != "另有 7 项变化，见 https://loop.example/push/zh/#recent" {
		t.Fatalf("last line: %q", m.Lines[maxChangeLines])
	}
	if len(m.Text()) > maxTextBytes+200 {
		t.Fatalf("text too long: %d", len(m.Text()))
	}
}

func TestDuration(t *testing.T) {
	for d, want := range map[time.Duration]string{30 * time.Second: "不到 1 分钟", 25 * time.Minute: "25 分钟", 65 * time.Minute: "1 小时 5 分钟", 2 * time.Hour: "2 小时"} {
		if got := duration(d, "zh"); got != want {
			t.Errorf("%s: %q", d, got)
		}
	}
}

func resp(status int, hdr map[string]string) *http.Response {
	r := &http.Response{StatusCode: status, Header: http.Header{}}
	for k, v := range hdr {
		r.Header.Set(k, v)
	}
	return r
}

func TestClassify(t *testing.T) {
	cases := []struct {
		kind   string
		status int
		hdr    map[string]string
		body   string
		check  func(Result) bool
	}{
		{KindFeishu, 200, nil, `{"code":0,"msg":"success"}`, func(r Result) bool { return r.OK }},
		{KindFeishu, 200, nil, `{"StatusCode":0}`, func(r Result) bool { return r.OK }},
		{KindFeishu, 200, nil, `{"code":19021,"msg":"sign match fail"}`, func(r Result) bool { return !r.OK && !r.Retry && !r.Gone && r.Code == "feishu_19021" }},
		{KindFeishu, 200, nil, `{"code":11232}`, func(r Result) bool { return r.RetryAfter == time.Minute }},
		{KindFeishu, 200, nil, `{"code":19001}`, func(r Result) bool { return r.Gone }},
		{KindDingTalk, 200, nil, `{"errcode":0,"errmsg":"ok"}`, func(r Result) bool { return r.OK }},
		{KindDingTalk, 200, nil, `{"errcode":310000,"errmsg":"keywords not in content"}`, func(r Result) bool { return !r.OK && !r.Gone && r.Code == "dingtalk_310000" }},
		{KindDingTalk, 200, nil, `{"errcode":300001}`, func(r Result) bool { return r.Gone }},
		{KindDingTalk, 200, nil, `{"errcode":130101}`, func(r Result) bool { return r.RetryAfter > 0 }},
		{KindWeCom, 200, nil, `{"errcode":93000}`, func(r Result) bool { return r.Gone }},
		{KindWeCom, 200, nil, `{"errcode":45009}`, func(r Result) bool { return r.RetryAfter > 0 }},
		{KindTelegram, 429, nil, `{"ok":false,"parameters":{"retry_after":7}}`, func(r Result) bool { return r.RetryAfter == 7*time.Second }},
		{KindTelegram, 403, nil, `{"ok":false,"description":"Forbidden: bot was kicked"}`, func(r Result) bool { return r.Gone }},
		{KindTelegram, 400, nil, `{"ok":false,"description":"Bad Request: chat not found"}`, func(r Result) bool { return r.Gone }},
		{KindDiscord, 204, nil, ``, func(r Result) bool { return r.OK }},
		{KindDiscord, 429, map[string]string{"Retry-After": "2"}, `{"retry_after":1.5}`, func(r Result) bool { return r.RetryAfter == 1500*time.Millisecond }},
		{KindDiscord, 404, nil, `{"code":10015}`, func(r Result) bool { return r.Gone }},
		{KindWebhook, 503, nil, ``, func(r Result) bool { return r.Retry }},
		{KindWebhook, 410, nil, ``, func(r Result) bool { return r.Gone }},
		{KindWebhook, 400, nil, ``, func(r Result) bool { return !r.OK && !r.Retry && !r.Gone }},
		{KindWebhook, 429, map[string]string{"Retry-After": "120"}, ``, func(r Result) bool { return r.RetryAfter == 2*time.Minute }},
	}
	for i, c := range cases {
		r := classify(c.kind, resp(c.status, c.hdr), []byte(c.body))
		if !c.check(r) {
			t.Errorf("case %d (%s %d %s): %+v", i, c.kind, c.status, c.body, r)
		}
	}
}

func TestPublicAddr(t *testing.T) {
	for _, s := range []string{"127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "0.0.0.0"} {
		if publicAddr(netip.MustParseAddr(s)) {
			t.Errorf("%s should not be public", s)
		}
	}
	for _, s := range []string{"1.1.1.1", "51.81.166.24", "2606:4700:4700::1111"} {
		if !publicAddr(netip.MustParseAddr(s)) {
			t.Errorf("%s should be public", s)
		}
	}
}

func TestGuardedClientRefusesLoopback(t *testing.T) {
	c := newHTTPClient(false)
	s := &Sender{Client: c}
	u, _ := url.Parse("https://127.0.0.1:1/x")
	r := s.Send(context.Background(), Target{Kind: KindWebhook, URL: u.String()}, sampleMessage())
	if !r.Gone || r.Code != "blocked_address" {
		t.Fatalf("loopback send: %+v", r)
	}
}

func mustJSON(v any) string { b, _ := json.Marshal(v); return string(b) }

func hexOf(b []byte) string {
	const h = "0123456789abcdef"
	out := make([]byte, len(b)*2)
	for i, c := range b {
		out[i*2], out[i*2+1] = h[c>>4], h[c&15]
	}
	return string(out)
}
