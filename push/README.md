# Push

Changes to the almanac, as a feed and as messages in your own group or channel.

Page: https://loop.firmiana.si/push/ · [中文](README.zh-CN.md)

## The feed

Push events are the site's change list, [`news/v1/changes.json`](https://loop.firmiana.si/news/v1/changes.json)
(also at `api/v1/changes.json`), with the rules below. The push service reads that list; this section writes the
same events to `https://loop.firmiana.si/push/v1/events.json` (schema `v1/events.schema.json`, Atom
`v1/events.xml`) for the page and for anyone who wants them in this shape. Last 30 days, newest first; `id` is the
change list's id.

| type | from the change list |
|---|---|
| `new` | `new-model`, `platform-listing`, `plan-change` added |
| `price` | `price-change`, `upcoming-price`, `plan-change` price (`change`: `cut`, `increase` or `change`, from the old and new price) |
| `retire` | `removed`, `deprecation`, `plan-change` removed |
| `outage` | `incident-opened` that the provider marked critical, or major with an API among the affected parts; `incident-resolved` as `phase: "resolved"` |
| `live` | `event` (a livestream), dated by when it starts |

Only items marked `confirmed` count. To add events of a new kind, add them to the change list (see `news/`).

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
