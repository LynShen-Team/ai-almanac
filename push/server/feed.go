package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

// Two feed shapes are read:
//
//  1. push/v1/events.json: {"version": 1, "events": [Event…]}
//  2. the site's API change list (api/v1/changes.json, api/v1/news.json): a list of items
//     {id, type, title, summary, provider, published_at, source_url, links, status}, either at the top
//     level or under "items", "changes", "entries" or "news". Item types map onto the five push types;
//     the others (papers, release notes, …) are skipped, and so are items not marked confirmed.

// UnmarshalJSON lets a Text be a plain string too (the same text in both languages).
func (t *Text) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err == nil {
		t.En, t.Zh = s, s
		return nil
	}
	type plain Text
	var p plain
	if err := json.Unmarshal(b, &p); err != nil {
		return err
	}
	*t = Text(p)
	return nil
}

type apiLink struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

type apiMetrics struct {
	Severity   string          `json:"severity"`
	Components []string        `json:"components"`
	Change     string          `json:"change"`
	Old        json.RawMessage `json:"old"`
	New        json.RawMessage `json:"new"`
	StartsAt   string          `json:"starts_at"`
	DateOnly   bool            `json:"date_only"`
	State      string          `json:"state"`
}

// apiItem is one entry of the site's change list (news/v1/changes.json, api/v1/changes.json).
type apiItem struct {
	ID           string          `json:"id"`
	Type         string          `json:"type"`
	Title        Text            `json:"title"`
	TitleZh      *string         `json:"title_zh"`
	Summary      Text            `json:"summary"`
	SummaryZh    *string         `json:"summary_zh"`
	Provider     *string         `json:"provider"`
	ProviderName Text            `json:"provider_name"`
	PublishedAt  time.Time       `json:"published_at"`
	SourceURL    *string         `json:"source_url"`
	Links        json.RawMessage `json:"links"`
	Status       *string         `json:"status"`
	Metrics      *apiMetrics     `json:"metrics"`
}

func str(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

// links reads [{"label","url"}] (the site's shape) or {"name": url}.
func links(raw json.RawMessage) map[string]string {
	out := map[string]string{}
	var list []apiLink
	if json.Unmarshal(raw, &list) == nil {
		for _, l := range list {
			if strings.HasPrefix(l.URL, "https://") {
				out[strings.ToLower(l.Label)] = l.URL
			}
		}
		return out
	}
	var m map[string]any
	if json.Unmarshal(raw, &m) == nil {
		for k, v := range m {
			if s, ok := v.(string); ok && strings.HasPrefix(s, "https://") {
				out[strings.ToLower(k)] = s
			}
		}
	}
	return out
}

// priceSum adds what a reader pays per unit (input + output per token, or the monthly fee) to tell a cut
// from a rise.
func priceSum(raw json.RawMessage) (float64, bool) {
	var p struct {
		Input, Output, Monthly *float64
	}
	if json.Unmarshal(raw, &p) != nil {
		return 0, false
	}
	switch {
	case p.Input != nil || p.Output != nil:
		var s float64
		if p.Input != nil {
			s += *p.Input
		}
		if p.Output != nil {
			s += *p.Output
		}
		return s, true
	case p.Monthly != nil:
		return *p.Monthly, true
	}
	return 0, false
}

func direction(m *apiMetrics) string {
	if m == nil {
		return "change"
	}
	a, okA := priceSum(m.Old)
	b, okB := priceSum(m.New)
	switch {
	case !okA || !okB:
		return "change"
	case b < a:
		return "cut"
	case b > a:
		return "increase"
	}
	return "change"
}

// majorOutage: the provider marked it critical, or major with the API among the affected parts.
func majorOutage(m *apiMetrics) bool {
	if m == nil {
		return false
	}
	if m.Severity == "critical" {
		return true
	}
	if m.Severity != "major" {
		return false
	}
	for _, c := range m.Components {
		if strings.Contains(strings.ToLower(c), "api") {
			return true
		}
	}
	return false
}

// fromAPI turns a change-list item into a push event, or reports that it is not pushed.
func fromAPI(it apiItem) (Event, bool) {
	if st := str(it.Status); st != "" && st != "confirmed" {
		return Event{}, false
	}
	vendor := str(it.Provider)
	if vendor == "" || !strings.HasPrefix(str(it.SourceURL), "https://") {
		return Event{}, false
	}
	title := it.Title
	if z := str(it.TitleZh); z != "" {
		title.Zh = z
	}
	summary := it.Summary
	if z := str(it.SummaryZh); z != "" {
		summary.Zh = z
		if summary.En == "" {
			summary.En = z
		}
	}
	name := it.ProviderName
	if name.En == "" && name.Zh == "" {
		name = Text{En: vendor, Zh: vendor}
	}
	e := Event{ID: it.ID, Time: it.PublishedAt, Vendor: vendor, VendorName: name, Title: title, Summary: summary,
		URL: str(it.SourceURL), TitleHasVendor: true}
	lk := links(it.Links)
	e.Page = lk["page"]
	switch it.Type {
	case "new-model":
		e.Type, e.Change = TypeNew, "new-model"
	case "platform-listing":
		e.Type, e.Change = TypeNew, "new"
	case "price-change", "upcoming-price":
		e.Type, e.Change = TypePrice, direction(it.Metrics)
	case "deprecation", "removed":
		e.Type, e.Change = TypeRetire, "removed"
	case "plan-change":
		switch {
		case it.Metrics != nil && it.Metrics.Change == "added":
			e.Type, e.Change = TypeNew, "new"
		case it.Metrics != nil && it.Metrics.Change == "removed":
			e.Type, e.Change = TypeRetire, "removed"
		default:
			e.Type, e.Change = TypePrice, direction(it.Metrics)
		}
	case "incident-opened", "incident-resolved":
		e.Type, e.Phase = TypeOutage, "opened"
		if it.Type == "incident-resolved" {
			e.Phase = "resolved"
		} else if !majorOutage(it.Metrics) {
			return Event{}, false
		}
		// Both items of one incident name it the same way after the type.
		e.Ref = strings.Replace(strings.Replace(it.ID, "incident-resolved", "incident", 1), "incident-opened", "incident", 1)
	case "event":
		// A livestream is pushed when it starts, not when it is announced.
		m := it.Metrics
		if m == nil || m.StartsAt == "" || m.State == "ended" {
			return Event{}, false
		}
		at, err := time.Parse(time.RFC3339, m.StartsAt)
		if err != nil {
			return Event{}, false
		}
		if m.DateOnly {
			at = time.Date(at.Year(), at.Month(), at.Day(), 1, 0, 0, 0, time.UTC) // 09:00 Beijing time that day
		}
		e.Type, e.Time = TypeLive, at
		if w := lk["watch"]; w != "" {
			e.URL = w
		}
	default:
		return Event{}, false
	}
	return e, true
}

func parseFeed(raw []byte) (*Feed, error) {
	var head struct {
		Version int             `json:"version"`
		Events  json.RawMessage `json:"events"`
	}
	if raw = []byte(strings.TrimSpace(string(raw))); len(raw) == 0 {
		return nil, errors.New("feed: empty")
	}
	if raw[0] == '{' {
		if err := json.Unmarshal(raw, &head); err != nil {
			return nil, fmt.Errorf("feed: %w", err)
		}
		if head.Version == 1 && len(head.Events) > 0 {
			f := &Feed{Version: 1}
			if err := json.Unmarshal(head.Events, &f.Events); err != nil {
				return nil, fmt.Errorf("feed: %w", err)
			}
			return f, nil
		}
	}
	items, err := apiItems(raw)
	if err != nil {
		return nil, err
	}
	f := &Feed{Version: 1}
	for _, it := range items {
		if e, ok := fromAPI(it); ok {
			f.Events = append(f.Events, e)
		}
	}
	return f, nil
}

func apiItems(raw []byte) ([]apiItem, error) {
	var items []apiItem
	if raw[0] == '[' {
		if err := json.Unmarshal(raw, &items); err != nil {
			return nil, fmt.Errorf("feed: %w", err)
		}
		return items, nil
	}
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(raw, &obj); err != nil {
		return nil, fmt.Errorf("feed: %w", err)
	}
	for _, k := range []string{"items", "changes", "entries", "news", "events"} {
		if v, ok := obj[k]; ok {
			if err := json.Unmarshal(v, &items); err != nil {
				return nil, fmt.Errorf("feed: %s: %w", k, err)
			}
			return items, nil
		}
	}
	return nil, errors.New("feed: no list of events found")
}
