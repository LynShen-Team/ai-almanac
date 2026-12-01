# Push

Changes to the almanac, as a feed and as messages in your own group or channel.

Page: https://loop.firmiana.si/push/ · [中文](README.zh-CN.md)

## The feed

`https://loop.firmiana.si/push/v1/events.json` (schema: `v1/events.schema.json`, Atom copy: `v1/events.xml`).
Last 30 days, newest first.

```json
{
  "id": "price:google/gemini-3.8-flash:3f0a9c1e2b",
  "type": "price",
  "time": "2026-12-01T00:10:00Z",
  "vendor": "google",
  "vendor_name": { "en": "Google", "zh": "谷歌" },
  "title": { "en": "Gemini 3.8 Flash price cut", "zh": "Gemini 3.8 Flash 降价" },
  "summary": { "en": "input $1.5 → $0.75 per 1M tokens", "zh": "输入 $1.5 → $0.75 / 百万 token" },
  "url": "https://ai.google.dev/gemini-api/docs/pricing",
  "page": "https://loop.firmiana.si/prices/#google%2Fgemini-3.8-flash"
}
```

`id` is stable: the same change always has the same id, so a reader can remember which ids it has seen.

| type | when |
|---|---|
| `new` | a model shows up in the price data (released in the last 30 days), or a plan from a vendor already covered |
| `price` | the main price of a model or plan changes, or a future price is announced |
| `retire` | a new official deprecation notice (from the deprecations section; a source's first read is history, not news), or a model marked deprecated |
| `outage` | the provider's status page marks an incident critical, or major and touching the API; its end is a second event with `phase: "resolved"` |
| `live` | a vendor's official livestream starts (written by other sections, see below) |

Prices and plans are compared with the copy that is live on the site, every time the site builds. Outages and
deprecation notices carry their own dates.

Another section can add events by writing `<section>/dist/v1/push-events.json` as `{ "events": [ … ] }` with the
same fields. It is read when this section builds, so `push` stays after the other sections in `SECTIONS`.

## Messages

The page sends a test message first and stores the subscription only if it arrives. Supported:

- Feishu / Lark custom bot, with or without signature check
- DingTalk custom bot, with "additional signature" or the keyword `Loop` (it is in every message)
- WeCom group bot
- Telegram: your bot token and a chat ID (`@channel` or `-100…`)
- Discord webhook
- Any https webhook: a JSON POST, signed

Generic webhook body:

```json
{ "type": "ai-almanac.push", "test": false, "lang": "zh", "title": "…", "text": "…", "events": [ … ], "unsubscribe_url": "…" }
```

Check it with the secret you gave (or the one shown once after subscribing):

```
X-Almanac-Timestamp: 1764633600
X-Almanac-Signature: sha256=<hex of HMAC-SHA256(secret, timestamp + "." + raw body)>
```

When messages go out:

- New models, new plans, price changes and retirements are merged: one message 5 minutes after the last change,
  and never more than 30 minutes after the first. One line per change, new models first, then new items, price
  cuts, price rises, other price changes, retirements: `降价｜DeepSeek · DeepSeek V4.1 Flash　输入 ¥2 → ¥1（每百万 tokens）`.
  At most 20 lines; the rest are counted with a link.
- A major outage goes out at once, but at most once per vendor in 30 minutes. Its recovery goes only to groups
  that got the outage message, with how long it lasted. An outage that is already over when first seen is one
  message that says so.
- Livestreams go out at once.
- More than 10 outages or livestreams in one read: the first 10 one by one, the rest as one summary.

Messages are plain text with a title line such as `【Loop 故障】`, Beijing time for Chinese subscribers and UTC
for English ones, and an unsubscribe link at the end.

**Not yet tried against the real platforms.** The formats and signatures follow each platform's published webhook
docs and are checked against simulated receivers in tests. If a message looks wrong or is refused, open an issue or a
pull request.

## Service

[`server/`](server) is the service behind the page: a single Go binary with SQLite. Its README covers running your own.

## Update frequency

| what | how often |
|---|---|
| feed | every site build: on each push, every 30 minutes with the status update, and daily |
| messages | the service reads the feed every 5 minutes |
