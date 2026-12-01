package main

import (
	"testing"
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

func TestParseAPIChanges(t *testing.T) {
	raw := `{"version":1,"items":[
	 {"id":"c1","type":"price-change","title":"GPT-6 price cut","summary":{"en":"in $5 → $4","zh":"输入 $5 → $4"},"provider":"openai","published_at":"2026-12-01T08:00:00Z","source_url":"https://openai.com/pricing","links":{"page":"https://loop.firmiana.si/prices/"},"status":"confirmed"},
	 {"id":"c2","type":"incident-opened","title":"Elevated errors","provider":"anthropic","published_at":"2026-12-01T09:00:00Z","source_url":"https://status.claude.com/x","links":[{"rel":"page","href":"https://loop.firmiana.si/status/"}],"status":"confirmed"},
	 {"id":"c3","type":"incident-resolved","title":"Resolved","provider":"anthropic","published_at":"2026-12-01T10:00:00Z","source_url":"https://status.claude.com/x","status":"confirmed"},
	 {"id":"c4","type":"new-model","title":"New model","provider":"google","published_at":"2026-12-01T11:00:00Z","source_url":"https://ai.google.dev","status":"unconfirmed"},
	 {"id":"c5","type":"paper","title":"A paper","provider":"arxiv","published_at":"2026-12-01T12:00:00Z","source_url":"https://arxiv.org/abs/1","status":"confirmed"},
	 {"id":"c6","type":"removed","title":"Old model shut down","provider":"openai","published_at":"2026-12-01T13:00:00Z","source_url":"https://platform.openai.com/docs/deprecations"}
	]}`
	f, err := parseFeed([]byte(raw))
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]Event{}
	for _, e := range f.Events {
		got[e.ID] = e
	}
	if len(got) != 4 || !got["c3"].resolved() || got["c3"].alertKey() != got["c2"].alertKey() || got["c1"].Type != TypePrice || got["c2"].Type != TypeOutage || got["c6"].Type != TypeRetire {
		t.Fatalf("events: %+v", f.Events)
	}
	if got["c1"].Title.Zh != "GPT-6 price cut" || got["c1"].Summary.Zh != "输入 $5 → $4" || got["c1"].Page != "https://loop.firmiana.si/prices/" {
		t.Fatalf("c1: %+v", got["c1"])
	}
	if got["c2"].Page != "https://loop.firmiana.si/status/" || got["c2"].VendorName.En != "anthropic" {
		t.Fatalf("c2: %+v", got["c2"])
	}
	for _, e := range f.Events {
		if !e.valid() {
			t.Fatalf("invalid: %+v", e)
		}
	}
	// A bare list works too.
	f, err = parseFeed([]byte(`[{"id":"x","type":"event","title":"Launch stream","provider":"openai","published_at":"2026-12-01T08:00:00Z","source_url":"https://openai.com/live"}]`))
	if err != nil || len(f.Events) != 1 || f.Events[0].Type != TypeLive {
		t.Fatal(f, err)
	}
}
