package main

import (
	"fmt"
	"sort"
	"strings"
	"time"
)

// Message layout: plain text. A title line in 【】 (Chinese) or [] (English), then one line per change or
// one "name：value" fact per line, then the unsubscribe link. Times are Beijing time for Chinese
// subscribers and UTC for English ones.

const (
	maxChangeLines = 20   // lines in one changes message
	maxTextBytes   = 2000 // body of one message, without the title and the unsubscribe line
	maxAlertsBatch = 10   // outages and livestreams sent one by one from one read of the feed
)

// Message kinds.
const (
	MsgChanges  = "changes"
	MsgOutage   = "outage"
	MsgResolved = "resolved"
	MsgLive     = "live"
	MsgSummary  = "summary"
	MsgTest     = "test"
)

type Message struct {
	Lang   string
	Kind   string
	Title  string
	Lines  []string
	Unsub  string
	Test   bool
	Events []Event
	Key    string // dedupe key: the same message keeps it across retries
}

var beijing = time.FixedZone("UTC+8", 8*3600)

func when(t time.Time, lang string) string {
	if lang == "zh" {
		return t.In(beijing).Format("2006-01-02 15:04") + "（北京时间）"
	}
	return t.UTC().Format("2006-01-02 15:04") + " UTC"
}

func stamp(t time.Time, lang string) string {
	if lang == "zh" {
		b := t.In(beijing)
		return fmt.Sprintf("%d月%d日 %s", int(b.Month()), b.Day(), b.Format("15:04"))
	}
	return t.UTC().Format("2 Jan 15:04") + " UTC"
}

func duration(d time.Duration, lang string) string {
	m := int(d.Minutes())
	zh := lang == "zh"
	switch {
	case m < 1 && zh:
		return "不到 1 分钟"
	case m < 1:
		return "under 1 min"
	case m < 60 && zh:
		return fmt.Sprintf("%d 分钟", m)
	case m < 60:
		return fmt.Sprintf("%d min", m)
	case zh && m%60 == 0:
		return fmt.Sprintf("%d 小时", m/60)
	case zh:
		return fmt.Sprintf("%d 小时 %d 分钟", m/60, m%60)
	case m%60 == 0:
		return fmt.Sprintf("%d h", m/60)
	}
	return fmt.Sprintf("%d h %d min", m/60, m%60)
}

func brand(lang string) string {
	if lang == "zh" {
		return "Loop"
	}
	return "Loop"
}

func head(lang, word string) string {
	if lang == "zh" {
		return "【Loop " + word + "】"
	}
	return "[Loop · " + word + "] "
}

func fact(lang, zh, en, value string) string {
	if lang == "zh" {
		return zh + "：" + value
	}
	return en + ": " + value
}

// bareTitle drops the verb a change-list title carries ("新增 X", "X 调价", "X: price changed"), since the
// line's label already says it.
func bareTitle(t string) string {
	for _, p := range []string{"新增套餐 ", "移除套餐 ", "新增 ", "移除 "} {
		if strings.HasPrefix(t, p) {
			return strings.TrimPrefix(t, p)
		}
	}
	for _, x := range []string{" 调价", ": price changed", " price changed", " added", " removed"} {
		if strings.HasSuffix(t, x) {
			return strings.TrimSuffix(t, x)
		}
	}
	return t
}

// headline is "Vendor: title", or the title alone when it already names the vendor.
func headline(e Event, lang string) string {
	if e.TitleHasVendor {
		return e.Title.In(lang)
	}
	return vendorOf(e, lang) + sep(lang) + e.Title.In(lang)
}

func vendorOf(e Event, lang string) string {
	if v := e.VendorName.In(lang); v != "" {
		return v
	}
	return e.Vendor
}

// Text is the whole message as plain text.
func (m Message) Text() string {
	var b strings.Builder
	b.WriteString(m.Title)
	for _, l := range m.Lines {
		b.WriteString("\n" + l)
	}
	if m.Unsub != "" {
		b.WriteString("\n\n" + fact(m.Lang, "退订", "Unsubscribe", m.Unsub))
	}
	return b.String()
}

// Catalog changes.

var changeOrder = map[string]int{"new-model": 0, "new": 1, "cut": 2, "increase": 3, "change": 4, "removed": 5}

var changeLabel = map[string][2]string{ // en, zh
	"new-model": {"New model", "新模型"},
	"new":       {"New", "上新"},
	"cut":       {"Price cut", "降价"},
	"increase":  {"Price up", "涨价"},
	"change":    {"Price change", "调价"},
	"removed":   {"Retired", "下线"},
}

func changeOf(e Event) string {
	if _, ok := changeLabel[e.Change]; ok {
		return e.Change
	}
	switch e.Type {
	case TypeNew:
		return "new"
	case TypeRetire:
		return "removed"
	}
	return "change"
}

func changeLine(e Event, lang string) string {
	c := changeLabel[changeOf(e)]
	label := c[0]
	if lang == "zh" {
		label = c[1]
	}
	var s string
	if e.TitleHasVendor && e.Subject.In(lang) == "" {
		s = label + "｜" + bareTitle(e.Title.In(lang))
	} else if sub := e.Subject.In(lang); sub != "" {
		s = label + "｜" + vendorOf(e, lang) + " · " + sub
	} else {
		s = label + "｜" + headline(e, lang)
	}
	if d := e.Summary.In(lang); d != "" {
		s += "　" + d
	}
	return strings.ReplaceAll(s, "\n", " ")
}

func sep(lang string) string {
	if lang == "zh" {
		return "："
	}
	return ": "
}

// changesMessage is every catalog change a subscriber has waiting, as one message: new models first,
// then new items, price cuts, price rises, other price changes, retirements; by vendor within each.
func changesMessage(events []Event, lang, unsub, changesURL string, now time.Time) Message {
	ev := append([]Event(nil), events...)
	sort.SliceStable(ev, func(i, j int) bool {
		a, b := changeOrder[changeOf(ev[i])], changeOrder[changeOf(ev[j])]
		if a != b {
			return a < b
		}
		va, vb := vendorOf(ev[i], lang), vendorOf(ev[j], lang)
		if va != vb {
			return va < vb
		}
		return ev[i].Subject.In(lang)+ev[i].Title.In(lang) < ev[j].Subject.In(lang)+ev[j].Title.In(lang)
	})
	m := Message{Lang: lang, Kind: MsgChanges, Unsub: unsub, Events: ev}
	word := "Changes"
	if lang == "zh" {
		word = "动态"
	}
	m.Title = head(lang, word) + stamp(now, lang)
	size := 0
	for i, e := range ev {
		line := changeLine(e, lang)
		if i == maxChangeLines || size+len(line)+1 > maxTextBytes-120 {
			rest := len(ev) - i
			if lang == "zh" {
				m.Lines = append(m.Lines, fmt.Sprintf("另有 %d 项变化，见 %s", rest, changesURL))
			} else {
				m.Lines = append(m.Lines, fmt.Sprintf("%d more changes: %s", rest, changesURL))
			}
			return m
		}
		m.Lines = append(m.Lines, line)
		size += len(line) + 1
	}
	m.Lines = append(m.Lines, fact(lang, "详情", "Details", changesURL))
	return m
}

// Alerts: outages and livestreams, one event per message.

func outageMessage(e Event, lang, unsub string) Message {
	m := Message{Lang: lang, Kind: MsgOutage, Unsub: unsub, Events: []Event{e}}
	m.Title = head(lang, map[bool]string{true: "故障", false: "Outage"}[lang == "zh"]) + headline(e, lang)
	if s := e.Summary.In(lang); s != "" {
		m.Lines = append(m.Lines, s)
	}
	m.Lines = append(m.Lines, fact(lang, "开始", "Started", when(e.Time, lang)))
	if e.URL != "" {
		m.Lines = append(m.Lines, fact(lang, "官方状态页", "Status page", e.URL))
	}
	return m
}

// resolvedMessage follows an outage message the subscriber got; openedAt is that event's time.
func resolvedMessage(e Event, openedAt time.Time, lang, unsub string) Message {
	m := Message{Lang: lang, Kind: MsgResolved, Unsub: unsub, Events: []Event{e}}
	m.Title = head(lang, map[bool]string{true: "恢复", false: "Resolved"}[lang == "zh"]) + headline(e, lang)
	if !openedAt.IsZero() && e.Time.After(openedAt) {
		m.Lines = append(m.Lines, fact(lang, "持续", "Lasted", duration(e.Time.Sub(openedAt), lang)))
	}
	m.Lines = append(m.Lines, fact(lang, "恢复", "Resolved", when(e.Time, lang)))
	if e.URL != "" {
		m.Lines = append(m.Lines, fact(lang, "官方状态页", "Status page", e.URL))
	}
	return m
}

func liveMessage(e Event, lang, unsub string) Message {
	m := Message{Lang: lang, Kind: MsgLive, Unsub: unsub, Events: []Event{e}}
	m.Title = head(lang, map[bool]string{true: "直播", false: "Live"}[lang == "zh"]) + headline(e, lang)
	if s := e.Summary.In(lang); s != "" {
		m.Lines = append(m.Lines, s)
	}
	m.Lines = append(m.Lines, fact(lang, "开始", "Starts", when(e.Time, lang)))
	if e.URL != "" {
		m.Lines = append(m.Lines, fact(lang, "观看", "Watch", e.URL))
	}
	return m
}

// summaryMessage stands for the alerts of one read of the feed past the first maxAlertsBatch.
func summaryMessage(events []Event, lang, unsub, changesURL string) Message {
	m := Message{Lang: lang, Kind: MsgSummary, Unsub: unsub, Events: events}
	vendors := []string{}
	for _, e := range events {
		if v := vendorOf(e, lang); !contains(vendors, v) {
			vendors = append(vendors, v)
		}
	}
	if len(vendors) > 6 {
		vendors = append(vendors[:6], "…")
	}
	if lang == "zh" {
		m.Title = fmt.Sprintf("【Loop 故障】另有 %d 条故障或直播", len(events))
		m.Lines = []string{"厂商：" + strings.Join(vendors, "、"), fmt.Sprintf("未逐条推送：%d 条，见 %s", len(events), changesURL)}
	} else {
		m.Title = fmt.Sprintf("[Loop · Outage] %d more outages or livestreams", len(events))
		m.Lines = []string{"Vendors: " + strings.Join(vendors, ", "), fmt.Sprintf("Not sent one by one: %d, see %s", len(events), changesURL)}
	}
	return m
}

// testMessage confirms a new subscription; it is sent before anything is stored.
func testMessage(lang, unsub string, types, vendors []string, now time.Time) Message {
	names := make([]string, 0, len(types))
	for _, t := range types {
		names = append(names, typeName(t, lang))
	}
	all, join := "all", ", "
	if lang == "zh" {
		all, join = "全部", "、"
	}
	v := all
	if len(vendors) > 0 {
		v = strings.Join(vendors, join)
	}
	m := Message{Lang: lang, Kind: MsgTest, Test: true, Unsub: unsub}
	if lang == "zh" {
		m.Title = "【Loop 测试】推送已连接"
		m.Lines = []string{"事件：" + strings.Join(names, join), "厂商：" + v, "有变化时会发到这里。", "时间：" + when(now, lang)}
	} else {
		m.Title = "[Loop · Test] Push is connected"
		m.Lines = []string{"Events: " + strings.Join(names, join), "Vendors: " + v, "Changes will be posted here.", "Time: " + when(now, lang)}
	}
	return m
}
