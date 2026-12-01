# AI Almanac

Official LLM API prices, consumer AI subscription plans, and LLM API incidents, as open data with a small site on top.

Site: https://loop.firmiana.si/ · [中文](README.zh-CN.md)

![Screenshot of the site](docs/screenshot.png)

## Using the data

Everything is static JSON. No key, no rate limit beyond your HTTP client.

| What | JSON | CSV |
|---|---|---|
| API prices | https://loop.firmiana.si/prices/v1/models.json | `prices/v1/models.csv` |
| Cloud and router reference prices | https://loop.firmiana.si/prices/v1/offers.json | `prices/v1/offers.csv` |
| Subscription plans | https://loop.firmiana.si/plans/v1/plans.json | `plans/v1/plans.csv` |
| Incidents | https://loop.firmiana.si/status/v1/incidents.json | `status/v1/incidents.csv`, `daily.csv`, `monthly.csv` |
| Changes (new, price, retired, major outage) | https://loop.firmiana.si/push/v1/events.json | Atom: `push/v1/events.xml` |

Price of one model:

```sh
curl -s https://loop.firmiana.si/prices/v1/models.json \
  | jq '.models[] | select(.id == "deepseek-flash") | .prices[0]'
```

```json
{ "tier": "standard", "currency": "CNY", "input": 2, "output": 8, "cache_read": 0.04, "source": "https://api-docs.deepseek.com/zh-cn/quick_start/pricing", ... }
```

Prices are per 1M tokens, in the currency the provider publishes (CNY stays CNY). `prices[0]` is the model's main
price; long-context bands, batch and regional prices follow. Each section's README and its `v1/*.schema.json`
describe the fields.

URLs and fields under `v1` won't change incompatibly. A breaking change would go to `v2`.

There is also an export in the [models.dev](https://models.dev) format, `prices/v1/models-dev.json`, for tools that
already read that.

## Where the numbers come from

- API prices: the provider's own pricing page or docs. Every price has its source URL and the date it was checked.
  Prices that clouds and routers charge for other companies' models are kept apart in `offers.json`, as reference.
- Plans: the vendor's pricing page and help centre.
- Incidents: the provider's official status page. Providers without one are marked as such.

A value we couldn't find on an official page is left empty and listed in `unverified`.

## Push to your group

https://loop.firmiana.si/push/ sends each change to a Feishu, DingTalk, WeCom, Telegram or Discord group bot, or to
any webhook (JSON, HMAC-signed). The service is in [`push/server`](push/server); run your own if you prefer.

## How often it updates

- Incidents: status pages are read every 30 minutes.
- Pricing and plan pages: fetched daily and compared with the last snapshot. A change opens an issue; a person checks
  the page before any number in the data changes.
- Platforms with an official price API (OpenRouter, DeepInfra): synced every 6 hours.
- The site rebuilds daily, so announced price changes take effect on their date.

## Fixing a number

Open an [issue](https://github.com/LynShen-Team/ai-almanac/issues) with the entry and the official link. To fix it
yourself, edit the YAML under `prices/data/` or `plans/data/` and run

```sh
npm ci && npm run build
```

The build validates every file against its schema. Only official sources are accepted.

## Old URLs

This repository merges `llm-pricebook`, `ai-plans` and `llm-uptime`, which are archived. Their
`lynshen-team.github.io/...` pages redirect here. The old data URLs (for example
`lynshen-team.github.io/llm-pricebook/v1/models.json`) keep working until 2027-03-31 and then go away; please switch to
the URLs above.

## Licence

Data [CC BY 4.0](DATA_LICENSE.md), code [MIT](LICENSE). Provider icons in `prices/site/icons/` keep their own licence.

Made by LynShen-Team
