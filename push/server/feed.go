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

// apiChange gives the catalog line label for an API item type.
var apiChange = map[string]string{
	"new-model": "new-model", "new-plan": "new", "price-change": "change", "upcoming-price": "change",
	"plan-change": "change", "removed": "removed", "deprecated": "removed",
}

// apiTypes maps item types of the API change list to push types.
var apiTypes = map[string]string{
	"new-model":         TypeNew,
	"new-plan":          TypeNew,
	"price-change":      TypePrice,
	"upcoming-price":    TypePrice,
	"plan-change":       TypePrice,
	"removed":           TypeRetire,
	"deprecated":        TypeRetire,
	"incident-opened":   TypeOutage,
	"incident-resolved": TypeOutage,
	"event":             TypeLive,
	"livestream":        TypeLive,
	"livestream-start":  TypeLive,
}

type apiItem struct {
	ID           string          `json:"id"`
	Type         string          `json:"type"`
	Title        Text            `json:"title"`
	Summary      Text            `json:"summary"`
	Provider     string          `json:"provider"`
	ProviderName Text            `json:"provider_name"`
	PublishedAt  time.Time       `json:"published_at"`
	SourceURL    string          `json:"source_url"`
	Links        json.RawMessage `json:"links"`
	Status       string          `json:"status"`
}

// pageLink finds the almanac page among an item's links: {"page": url} or [{"rel": "page", "href": url}].
func pageLink(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var m map[string]any
	if json.Unmarshal(raw, &m) == nil {
		for _, k := range []string{"page", "site", "almanac", "self"} {
			if s, ok := m[k].(string); ok && strings.HasPrefix(s, "https://") {
				return s
			}
		}
		return ""
	}
	var list []map[string]any
	if json.Unmarshal(raw, &list) == nil {
		for _, l := range list {
			href, _ := l["href"].(string)
			if href == "" {
				href, _ = l["url"].(string)
			}
			rel, _ := l["rel"].(string)
			if (rel == "page" || rel == "site" || rel == "self") && strings.HasPrefix(href, "https://") {
				return href
			}
		}
	}
	return ""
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
		typ, ok := apiTypes[it.Type]
		if !ok || (it.Status != "" && it.Status != "confirmed") {
			continue
		}
		name := it.ProviderName
		if name.En == "" && name.Zh == "" {
			name = Text{En: it.Provider, Zh: it.Provider}
		}
		e := Event{
			ID: it.ID, Type: typ, Time: it.PublishedAt, Vendor: it.Provider, VendorName: name,
			Title: it.Title, Summary: it.Summary, URL: it.SourceURL, Page: pageLink(it.Links),
			Change: apiChange[it.Type],
		}
		if typ == TypeOutage {
			// Opened and resolved items of one incident share its status page link.
			e.Phase, e.Ref = "opened", "url:"+it.SourceURL
			if it.Type == "incident-resolved" {
				e.Phase = "resolved"
			}
		}
		f.Events = append(f.Events, e)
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
