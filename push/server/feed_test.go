package main

import (
	"context"
	"testing"
	"time"
)

func TestParseOwnFeed(t *testing.T) {
	f, err := parseFeed([]byte(`{"schema":"x","version":1,"events":[{"id":"a","type":"price","time":"2026-12-01T00:00:00Z","vendor":"acme","vendor_name":{"en":"Acme","zh":"艾克米"},"title":{"en":"t","zh":"标题"},"summary":null,"url":"https://acme.example","page":null}]}`))
	if err != nil || len(f.Events) != 1 {
		t.Fatal(f, err)
	}
	e := f.Events[0]
	if !e.valid() || e.VendorName.Zh != "艾克米" || e.Summary.In("zh") != "" {
		t.Fatalf("%+v", e)
	}
}

func TestParseSiteChanges(t *testing.T) {
	raw := `{"schema":"https://loop.firmiana.si/news/v1/news.schema.json","version":1,"generated_at":"2026-12-01T20:14:22Z","license":"CC-BY-4.0","items":[
	 {"id":"prices:price-change:deepseek/deepseek-flash:2026-12-01T08:00:00Z","type":"price-change","title":"DeepSeek V4.1 Flash price changed","title_zh":"DeepSeek V4.1 Flash 调价","summary":"Input ¥2 → ¥1 (per 1M tokens).","summary_zh":"输入 ¥2 → ¥1（每百万 token）。","provider":"deepseek","published_at":"2026-12-01T08:00:00Z","source_url":"https://api-docs.deepseek.com/zh-cn/quick_start/pricing","links":[{"label":"API","url":"https://loop.firmiana.si/api/v1/models/deepseek/deepseek-flash.json"}],"status":"confirmed","metrics":{"scope":"maker","model":"deepseek/deepseek-flash","old":{"currency":"CNY","input":2,"output":8},"new":{"currency":"CNY","input":1,"output":8}}},
	 {"id":"status:incident-opened:anthropic/x1","type":"incident-opened","title":"Anthropic: Elevated errors","title_zh":"Anthropic：Elevated errors","summary":null,"summary_zh":"官方状态页报告重大故障。","provider":"anthropic","published_at":"2026-12-01T09:00:00Z","source_url":"https://status.claude.com/incidents/x1","links":[],"status":"confirmed","metrics":{"severity":"major","components":["claude.ai","Claude API (api.anthropic.com)"],"ongoing":true}},
	 {"id":"status:incident-resolved:anthropic/x1","type":"incident-resolved","title":"Anthropic: resolved — Elevated errors","title_zh":"Anthropic：已恢复 — Elevated errors","summary":null,"summary_zh":"持续 1 小时后恢复。","provider":"anthropic","published_at":"2026-12-01T10:00:00Z","source_url":"https://status.claude.com/incidents/x1","links":[],"status":"confirmed","metrics":{"severity":"major","duration_minutes":60}},
	 {"id":"status:incident-opened:openai/y2","type":"incident-opened","title":"OpenAI: ChatGPT errors","title_zh":null,"summary":null,"summary_zh":null,"provider":"openai","published_at":"2026-12-01T09:30:00Z","source_url":"https://status.openai.com/incidents/y2","links":[],"status":"confirmed","metrics":{"severity":"major","components":["ChatGPT · Conversations"],"ongoing":true}},
	 {"id":"status:incident-opened:xai/z3","type":"incident-opened","title":"xAI: Outage","title_zh":null,"summary":null,"summary_zh":null,"provider":"xai","published_at":"2026-12-01T09:40:00Z","source_url":"https://status.x.ai/z3","links":[],"status":"confirmed","metrics":{"severity":"critical","components":["Chat"],"ongoing":true}},
	 {"id":"plans:plan-change:openai/chatgpt/go:added","type":"plan-change","title":"ChatGPT Go added","title_zh":"新增套餐 ChatGPT Go","summary":null,"summary_zh":null,"provider":"openai","published_at":"2026-12-01T11:00:00Z","source_url":"https://chatgpt.com/pricing","links":[],"status":"confirmed","metrics":{"change":"added","plan":"openai/chatgpt/go","new":{"monthly":5}}},
	 {"id":"plans:plan-change:openai/chatgpt/plus:2026-12-01T11:00:00Z","type":"plan-change","title":"ChatGPT Plus: price changed","title_zh":"ChatGPT Plus 调价","summary":null,"summary_zh":null,"provider":"openai","published_at":"2026-12-01T11:00:00Z","source_url":"https://chatgpt.com/pricing","links":[],"status":"confirmed","metrics":{"change":"price","old":{"monthly":20},"new":{"monthly":25}}},
	 {"id":"prices:removed:openai/gpt-4:2026-12-01","type":"removed","title":"GPT-4 (OpenAI) removed","title_zh":"移除 GPT-4（OpenAI）","summary":null,"summary_zh":null,"provider":"openai","published_at":"2026-12-01T12:00:00Z","source_url":"https://openai.com/api/pricing","links":[],"status":"confirmed","metrics":{"scope":"maker","model":"openai/gpt-4"}},
	 {"id":"signals:new-model:google/x","type":"new-model","title":"Gemini X seen","title_zh":null,"summary":null,"summary_zh":null,"provider":"google","published_at":"2026-12-01T12:00:00Z","source_url":"https://example.com","links":[],"status":"unconfirmed","metrics":null},
	 {"id":"news:event:openai-devday","type":"event","title":"DevDay","title_zh":"OpenAI 开发者大会","summary":null,"summary_zh":null,"provider":"openai","published_at":"2026-11-20T00:00:00Z","source_url":"https://openai.com/devday","links":[{"label":"watch","url":"https://www.youtube.com/watch?v=abc"}],"status":"confirmed","metrics":{"state":"upcoming","starts_at":"2026-12-03T17:00:00Z","ends_at":null,"date_only":false,"embed":null}},
	 {"id":"news:event:old","type":"event","title":"Old","provider":"openai","published_at":"2026-11-01T00:00:00Z","source_url":"https://openai.com/x","links":[],"status":"confirmed","metrics":{"state":"ended","starts_at":"2026-11-02T17:00:00Z"}},
	 {"id":"papers:paper:1","type":"paper","title":"A paper","provider":null,"published_at":"2026-12-01T12:00:00Z","source_url":"https://arxiv.org/abs/1","links":[],"status":"confirmed"}
	]}`
	f, err := parseFeed([]byte(raw))
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]Event{}
	for _, e := range f.Events {
		if !e.valid() {
			t.Fatalf("invalid: %+v", e)
		}
		got[e.ID] = e
	}
	want := map[string]string{
		"prices:price-change:deepseek/deepseek-flash:2026-12-01T08:00:00Z": "price/cut",
		"status:incident-opened:anthropic/x1":                              "outage/",
		"status:incident-resolved:anthropic/x1":                            "outage/",
		"status:incident-opened:xai/z3":                                    "outage/",
		"plans:plan-change:openai/chatgpt/go:added":                        "new/new",
		"plans:plan-change:openai/chatgpt/plus:2026-12-01T11:00:00Z":       "price/increase",
		"prices:removed:openai/gpt-4:2026-12-01":                           "retire/removed",
		"news:event:openai-devday":                                         "live/",
	}
	if len(got) != len(want) {
		t.Fatalf("got %d events, want %d: %v", len(got), len(want), got)
	}
	for id, w := range want {
		e, ok := got[id]
		if !ok || e.Type+"/"+e.Change != w {
			t.Errorf("%s: %+v, want %s", id, e, w)
		}
	}
	op, re := got["status:incident-opened:anthropic/x1"], got["status:incident-resolved:anthropic/x1"]
	if op.resolved() || !re.resolved() || op.alertKey() != re.alertKey() {
		t.Fatalf("incident pair: %q %q", op.alertKey(), re.alertKey())
	}
	p := got["prices:price-change:deepseek/deepseek-flash:2026-12-01T08:00:00Z"]
	if p.Title.Zh != "DeepSeek V4.1 Flash 调价" || p.Title.En != "DeepSeek V4.1 Flash price changed" || p.Summary.Zh != "输入 ¥2 → ¥1（每百万 token）。" {
		t.Fatalf("texts: %+v", p)
	}
	if line := changeLine(p, "zh"); line != "降价｜DeepSeek V4.1 Flash　输入 ¥2 → ¥1（每百万 token）。" {
		t.Fatalf("line: %q", line)
	}
	if m := outageMessage(op, "zh", ""); m.Title != "【Loop 故障】Anthropic：Elevated errors" {
		t.Fatalf("outage title: %q", m.Title)
	}
	live := got["news:event:openai-devday"]
	if !live.Time.Equal(time.Date(2026, 12, 3, 17, 0, 0, 0, time.UTC)) || live.URL != "https://www.youtube.com/watch?v=abc" || live.Title.Zh != "OpenAI 开发者大会" {
		t.Fatalf("live: %+v", live)
	}
}

func TestLiveWaitsForItsStart(t *testing.T) {
	e := newEnv(t)
	h := newHook(t)
	if st, out := e.subscribe(map[string]any{"kind": "webhook", "url": h.srv.URL, "types": AllTypes}); st != 200 {
		t.Fatal(out)
	}
	ctx := context.Background()
	e.writeFeed()
	_ = e.w.PollOnce(ctx)
	live := ev("l1", TypeLive, "acme", e.now.Add(2*time.Hour))
	e.writeFeed(live)
	_ = e.w.PollOnce(ctx)
	e.w.DispatchOnce(ctx)
	e.w.waitIdle()
	if h.count() != 1 {
		t.Fatalf("live sent before it starts: %v", h.kinds())
	}
	e.now = e.now.Add(2*time.Hour + time.Second)
	e.w.DispatchOnce(ctx)
	e.w.waitIdle()
	if got := h.kinds(); len(got) != 2 || got[1] != MsgLive {
		t.Fatalf("live at start: %v", got)
	}
}
