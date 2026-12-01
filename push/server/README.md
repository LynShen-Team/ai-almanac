# almanac-push

The service behind https://loop.firmiana.si/push/. It reads the change feed, sends each event to the groups and
channels that asked for it, and serves the small API the subscribe page calls.

One Go binary, SQLite in a local file, no other services.

## Run your own

```sh
cd push/server
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o almanac-push .
./almanac-push keygen > key.txt          # keep this; without it the stored addresses can't be read
PUSH_KEY_FILE=key.txt PUSH_DB=push.db ./almanac-push
```

It listens on `127.0.0.1:8796`. Put it behind your web server under `/push/api/`, for example with Caddy:

```
handle /push/api/* {
	request_body { max_size 16KB }
	reverse_proxy 127.0.0.1:8796 {
		header_up X-Real-IP {client_ip}
	}
}
```

The first read of a feed only remembers what is in it, so a new install, or a switch to another feed, doesn't send old events.

With an API change list, only items marked `confirmed` (or with no status) are sent, and their types map onto the five push types: `new-model` → new, `price-change` / `upcoming-price` / `plan-change` → price, `removed` → retire, `incident-opened` → outage, `event` → live. Other types are skipped.

## Settings

All from the environment.

| variable | default | |
|---|---|---|
| `PUSH_KEY` or `PUSH_KEY_FILE` | (required) | 32+ random bytes, hex or base64. Encrypts the stored addresses and secrets |
| `PUSH_DB` | `push.db` | SQLite file |
| `PUSH_LISTEN` | `127.0.0.1:8796` | |
| `PUSH_FEED` | `https://loop.firmiana.si/push/v1/events.json` | URL or local file: `push/v1/events.json`, or an API change list such as `api/v1/changes.json` |
| `PUSH_FEED_INTERVAL` | `5m` | |
| `PUSH_MAX_AGE` | `72h` | events older than this are not sent |
| `PUSH_BASE_URL` | `https://loop.firmiana.si` | where the page and unsubscribe links live |
| `PUSH_MAX_SUBS` | `5000` | |
| `PUSH_IP_HOURLY` | `5` | subscribe attempts per client address per hour |
| `PUSH_GLOBAL_HOURLY` | `300` | subscribe attempts per hour in total |
| `PUSH_TELEGRAM_TOKEN` | | a bot for subscribers who give only a chat ID |
| `PUSH_TELEGRAM_BOT` | | its @name, shown by `/push/api/options` |
| `PUSH_PUBLIC_TELEGRAM_CHAT` | | a channel that gets every event (needs the token; the bot must be its admin) |
| `PUSH_PUBLIC_LANG` | `zh` | language of the public channel |

A systemd unit with resource limits is in [`deploy/server/almanac-push.service`](../../deploy/server/almanac-push.service).

## API

`POST /push/api/subscribe` with JSON:

```json
{ "kind": "feishu", "url": "https://open.feishu.cn/open-apis/bot/v2/hook/…", "secret": "", "types": ["new", "price", "retire", "outage", "live"], "vendors": [], "lang": "zh" }
```

- `kind`: `feishu`, `dingtalk`, `wecom`, `telegram`, `discord`, `webhook`
- Telegram uses `bot_token` and `chat_id` instead of `url`
- `vendors`: ids from the feed's `vendors` list; empty means all

It sends a test message, and only if that arrives stores the subscription. Answer:
`{ "ok": true, "unsubscribe_url": "…", "secret": "…" }` (`secret` only for a webhook that didn't give one).
Errors: `{ "ok": false, "error": "exists" }`, `bad_url`, `too_many`, `test_failed` with the platform's code in
`detail` (e.g. `dingtalk_310000`), and so on.

`GET /push/api/unsubscribe?t=…` shows a page with a button; the button posts back and removes the subscription.
A link preview opening the URL doesn't unsubscribe anyone.

`GET /push/api/health` gives counts only: active and stopped subscriptions per channel, queue length, last feed read.

## What it keeps

Per subscription: the channel, the destination (address, bot token, signing secret) sealed with AES-GCM, the chosen
event types and vendors, the language, and delivery state. No names, emails or IP addresses. Rate limiting holds
salted hashes of client addresses in memory for an hour. Logs carry subscription numbers and error codes, never
addresses.

## Sending

What goes out when is described in [the section README](../README.md#messages). In short: catalog changes wait
5 quiet minutes (30 at most) and go out as one message; an outage goes out at once, once per vendor per 30 minutes,
and its recovery only where the outage message went; past 10 alerts in one read, the rest become a summary.

- Each destination gets at most one message at a time, spaced under the platform's published limit (DingTalk and
  WeCom 20 a minute, Telegram about 20 a minute per group, Feishu 5 a second, Discord 5 per 2 seconds).
- When a platform says "too many requests", the message waits as long as it asks.
- Network errors and 5xx are retried after 30 s, 2 min, 10 min, 30 min and 2 h, then dropped.
- Three messages in a row that fail, or one answer that says the bot or webhook is gone, stop the subscription.
  Subscribing the same address again starts it afresh.
- The generic webhook only reaches public addresses; the check happens when connecting, after DNS. No redirects.

## Tests

Not yet tried against the real platforms; the tests use simulated receivers.


```sh
go test ./...
```
