# AI Almanac

Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime, as open data and one site.

**Site:** https://lynshen-team.github.io/ai-almanac/ · **中文:** [README.zh-CN.md](README.zh-CN.md)

| section | what it answers | page | data |
|---|---|---|---|
| [API prices](prices/) | What does each model cost per token? | [/prices/](https://lynshen-team.github.io/ai-almanac/prices/) | `prices/v1/models.json`, `models.csv` |
| [AI plans](plans/) | What do ChatGPT Plus, Claude Pro, Cursor, Kimi… give for the money? | [/plans/](https://lynshen-team.github.io/ai-almanac/plans/) | `plans/v1/plans.json`, `plans.csv` |
| [API status](status/) | Is OpenAI (or Claude, DeepSeek…) down? Which API was most reliable? | [/status/](https://lynshen-team.github.io/ai-almanac/status/) | `status/v1/incidents.json`, `incidents.csv`, `daily.csv`, `monthly.csv` |

Every number comes from the provider's own pricing page, plan page or status page, with a link to it. Nothing is
measured or guessed. Data URLs live under `https://lynshen-team.github.io/ai-almanac/<section>/v1/` and will not change
shape in a breaking way; each section's README documents its fields and JSON Schema.

```sh
# Price of one model
curl -s https://lynshen-team.github.io/ai-almanac/prices/v1/models.json | jq '.models[] | select(.id == "deepseek-flash") | .prices[0]'

# Plans around 20 USD a month
curl -s https://lynshen-team.github.io/ai-almanac/plans/v1/plans.json | jq '.plans[] | select(.monthly_usd_equiv >= 15 and .monthly_usd_equiv <= 25) | .key'

# API incidents open right now
curl -s https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json | jq '.incidents[] | select(.ongoing and .api)'
```

## How it stays current

| job | when | what it does |
|---|---|---|
| `status-update.yml` | every 30 min | reads official status pages, commits new incidents, rebuilds the site |
| `prices-watch.yml` | daily | snapshots official pricing pages; a change opens an issue for a person to review |
| `plans-watch.yml` | daily | the same for plan pages |
| `prices-sync.yml` | every 6 h | refreshes reference prices from platforms with an official price API |
| `pages.yml` | on push, daily | rebuilds and deploys the site |

Prices and plans change only after a person checks the official page. A page that cannot be read opens an issue
labelled `<section>-fetch-failure`; nothing is skipped silently.

## Layout

```
prices/   API prices: data/providers/*.yaml, data/platforms/*.yaml, schema/, scripts/, site/
plans/    AI plans:   data/vendors/*.yaml, schema/, scripts/, site/
status/   API status: data/sources.yaml, data/incidents/*.json, schema/, scripts/
scripts/  site-wide build: home page, top bar, validate and build all sections
```

```sh
npm ci
npm run validate       # every section's data against its schema
npm run build          # all sections + home page → dist/
npm run fetch-status   # read the official status pages now
```

This repository combines three earlier projects, with their history: `llm-pricebook`, `ai-plans` and `llm-uptime`
(now archived).

## FAQ

**Is OpenAI / Claude / Gemini / DeepSeek down right now?**
The home page and the [status section](https://lynshen-team.github.io/ai-almanac/status/) show every incident providers
posted in the last 24 hours, at most about 30 minutes behind their status pages.

**Which LLM API is cheapest?**
The [prices section](https://lynshen-team.github.io/ai-almanac/prices/) sorts flagship models by price and lets you
compare any models, in USD or CNY, with the official source for each price.

**Is ChatGPT Plus or Claude Pro better value?**
The [plans section](https://lynshen-team.github.io/ai-almanac/plans/) puts plans of the same price side by side: models,
usage limits and what is included, each with its official source.

**Can I use the data commercially?**
Yes. Data is CC BY 4.0, code is MIT.

## Licence

- Data: [CC BY 4.0](DATA_LICENSE.md). Code: [MIT](LICENSE).
- Provider icons in `prices/site/icons/` keep their own licence (see the file there).

Made by LynShen-Team
