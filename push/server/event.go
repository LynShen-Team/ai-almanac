package main

import (
	"strings"
	"time"
)

// Event types, as written in the site's change feed.
const (
	TypeNew    = "new"    // a model, plan or product appears
	TypePrice  = "price"  // a price goes up or down
	TypeRetire = "retire" // a model or plan is retired or announced for retirement
	TypeOutage = "outage" // a major incident on an official status page
	TypeLive   = "live"   // a vendor's official livestream starts
)

var AllTypes = []string{TypeNew, TypePrice, TypeRetire, TypeOutage, TypeLive}

var typeNames = map[string][2]string{ // en, zh
	TypeNew:    {"New", "上新"},
	TypePrice:  {"Price change", "调价"},
	TypeRetire: {"Retirement", "下架"},
	TypeOutage: {"Major outage", "重大故障"},
	TypeLive:   {"Live now", "开播"},
}

func typeName(t, lang string) string {
	n, ok := typeNames[t]
	if !ok {
		return t
	}
	if lang == "zh" {
		return n[1]
	}
	return n[0]
}

// Text is a string in both site languages. Either side may be empty; the other is used instead.
type Text struct {
	En string `json:"en,omitempty"`
	Zh string `json:"zh,omitempty"`
}

func (t Text) In(lang string) string {
	if lang == "zh" && t.Zh != "" {
		return t.Zh
	}
	if t.En != "" {
		return t.En
	}
	return t.Zh
}

// Event is one entry of the change feed.
type Event struct {
	ID         string    `json:"id"`
	Type       string    `json:"type"`
	Time       time.Time `json:"time"`
	Vendor     string    `json:"vendor"`
	VendorName Text      `json:"vendor_name"`
	Title      Text      `json:"title"`
	Summary    Text      `json:"summary,omitempty"`
	URL        string    `json:"url,omitempty"`  // official source
	Page       string    `json:"page,omitempty"` // the AI Almanac page about it
}

// Feed is the change feed document.
type Feed struct {
	Version int     `json:"version"`
	Updated string  `json:"updated_at,omitempty"`
	Events  []Event `json:"events"`
}

func (e Event) valid() bool {
	if e.ID == "" || len(e.ID) > 200 || e.Time.IsZero() || e.Vendor == "" {
		return false
	}
	if _, ok := typeNames[e.Type]; !ok {
		return false
	}
	if e.Title.En == "" && e.Title.Zh == "" {
		return false
	}
	return (e.URL == "" || strings.HasPrefix(e.URL, "https://")) && (e.Page == "" || strings.HasPrefix(e.Page, "https://"))
}
