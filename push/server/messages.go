package main

import (
	"fmt"
	"strings"
)

// maxSingle is how many events go out as separate messages; more than this become one digest.
const (
	maxSingle     = 3
	maxDigestRows = 10
)

func eventLine(e Event, lang string) string {
	return "[" + typeName(e.Type, lang) + "] " + e.VendorName.In(lang) + sep(lang) + e.Title.In(lang)
}

func sep(lang string) string {
	if lang == "zh" {
		return "："
	}
	return ": "
}

// eventMessage is one event in one message.
func eventMessage(e Event, lang, unsub string) Message {
	m := Message{Lang: lang, Title: eventLine(e, lang), Unsub: unsub, Events: []Event{e}}
	if s := e.Summary.In(lang); s != "" {
		m.Lines = append(m.Lines, Line{Text: s})
	}
	src, page := "Official source", "On AI Almanac"
	if lang == "zh" {
		src, page = "官方来源", "在 AI 年鉴查看"
	}
	if e.URL != "" {
		m.Lines = append(m.Lines, Line{Text: src, URL: e.URL})
	}
	if e.Page != "" {
		m.Lines = append(m.Lines, Line{Text: page, URL: e.Page})
	}
	return m
}

// digestMessage is several events in one message, so a busy day does not flood a group.
func digestMessage(events []Event, lang, unsub, changesURL string) Message {
	title := fmt.Sprintf("AI Almanac · %d updates", len(events))
	if lang == "zh" {
		title = fmt.Sprintf("AI 年鉴 · %d 条更新", len(events))
	}
	m := Message{Lang: lang, Title: title, Unsub: unsub, Events: events}
	for i, e := range events {
		if i == maxDigestRows {
			rest := len(events) - maxDigestRows
			t := fmt.Sprintf("and %d more", rest)
			if lang == "zh" {
				t = fmt.Sprintf("还有 %d 条", rest)
			}
			m.Lines = append(m.Lines, Line{Text: t, URL: changesURL})
			break
		}
		m.Lines = append(m.Lines, Line{Text: eventLine(e, lang), URL: e.URL})
	}
	return m
}

// testMessage confirms a new subscription; it is sent before anything is stored.
func testMessage(lang, unsub string, types, vendors []string) Message {
	names := make([]string, 0, len(types))
	for _, t := range types {
		names = append(names, typeName(t, lang))
	}
	all := "all"
	join := ", "
	if lang == "zh" {
		all, join = "全部", "、"
	}
	v := all
	if len(vendors) > 0 {
		v = strings.Join(vendors, join)
	}
	if lang == "zh" {
		return Message{Lang: lang, Test: true, Unsub: unsub, Title: "AI 年鉴推送已连接", Lines: []Line{
			{Text: "事件：" + strings.Join(names, join)},
			{Text: "厂商：" + v},
			{Text: "有新事件时会发到这里。"},
		}}
	}
	return Message{Lang: lang, Test: true, Unsub: unsub, Title: "AI Almanac push is connected", Lines: []Line{
		{Text: "Events: " + strings.Join(names, join)},
		{Text: "Vendors: " + v},
		{Text: "New events will be posted here."},
	}}
}
