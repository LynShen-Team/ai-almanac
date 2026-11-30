# LLM API Uptime

Incidents and uptime of LLM APIs (OpenAI, Anthropic, Google Gemini, xAI, Mistral, DeepSeek, Alibaba Cloud,
Volcengine, Kimi, MiniMax and more), collected from each provider's official status page into one open dataset.

**Site:** https://lynshen-team.github.io/ai-almanac/status/ · **中文:** [README.zh-CN.md](README.zh-CN.md)

- Only official status pages are read. Nothing is probed, measured or guessed.
- Every incident keeps its start and end time, duration, affected components or models, the provider's own
  severity label, and a link to the official page.
- A GitHub Actions job reads every page every 30 minutes and commits new or changed incidents. A page that cannot be
  read opens an issue; it is never skipped silently.

## Use the data

| file | stable URL |
|---|---|
| JSON (providers, daily and monthly figures, all incidents) | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json` |
| CSV, one row per incident | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.csv` |
| CSV, availability per provider per day (last 90 days, UTC) | `https://lynshen-team.github.io/ai-almanac/status/v1/daily.csv` |
| CSV, availability per provider per month | `https://lynshen-team.github.io/ai-almanac/status/v1/monthly.csv` |
| JSON Schema for `incidents.json` | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.schema.json` |
| JSON Schema for the per-provider files | `https://lynshen-team.github.io/ai-almanac/status/v1/provider.schema.json` |

The `v1` path will not change shape in a breaking way. A breaking change would ship under `v2` with `v1` kept.

```sh
# Open incidents right now
curl -s https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json | jq '.incidents[] | select(.ongoing)'

# 90-day API availability per provider
curl -s https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json \
  | jq -r '.providers[] | select(.status_page) | "\(.name)\t\(.window.availability)"'
```

### Shape of `incidents.json`

```jsonc
{
  "version": 1,
  "generated_at": "2026-11-30T08:07:00Z",
  "window_days": 90,
  "providers": [{
    "id": "deepseek",
    "name": "DeepSeek",
    "region": "cn",                          // intl | cn
    "status_page": "https://status.deepseek.com/",   // null = no official status page
    "note": null,                            // { "en": ..., "zh": ... } when something needs saying
    "api_pattern": "API",                    // which components count as API (regular expression)
    "last_checked": "2026-11-30T08:07:00Z",
    "fetch_ok": true,                        // last read of the page worked
    "last_24h": { "incidents": 0, "api_incidents": 0, "ongoing": 0 },
    "window":  { "availability": 0.9981, "incident_minutes": 245.3, "incidents": 9 },   // last 90 days
    "daily":   [{ "date": "2026-11-25", "availability": 0.993056, "incident_minutes": 10, "incidents": 1 }],
    "monthly": [{ "month": "2026-11", "availability": 0.9979, "incident_minutes": 87.6, "incidents": 5 }]
  }],
  "incidents": [{
    "provider": "deepseek",
    "id": "7297926596703",
    "title": "DeepSeek API 性能下降（DeepSeek API Degraded Performance）",
    "url": "https://status.deepseek.com/incidents/7297926596703",
    "started_at": "2026-11-25T01:10:00Z",
    "resolved_at": "2026-11-25T01:20:00Z",   // null while ongoing
    "duration_minutes": 10,
    "ongoing": false,
    "severity": "minor",                     // none | minor | major | critical | unknown
    "severity_raw": "degraded",              // the provider's own label
    "components": ["DeepSeek V4 Pro API服务(API Service)"],
    "api": true,
    "updated_at": null
  }]
}
```

(Abridged; check the live file for current values.)

Raw data lives in the repository, one file per provider: [`data/incidents/<provider>.json`](data/incidents). The
list of providers, their status pages and which components count as API is in [`data/sources.yaml`](data/sources.yaml).

## How the numbers are made

- **Source.** Only the provider's official status page or official status feed. Third-party monitors are not used.
  If a provider has no status page, the site says so and shows no numbers for it.
- **Incident time.** From the official start to the official end. Ongoing incidents run to the time of the build.
  When a page lists an end before its start (back-dated records), the start is set to the end.
- **API incidents.** Status pages also cover chat apps, consoles and coding tools. An incident counts as an API
  incident when one of its components matches the provider's `api_pattern` in `sources.yaml` (when no components are
  listed, the title is matched instead). Other incidents are still listed, marked "not API".
- **Availability** = 1 − (minutes with at least one open API incident) ÷ (minutes in the period). Overlapping
  incidents count once. Every official incident counts whatever its severity, except those marked "no impact".
  Days and months are UTC. This is the provider's own account of problems, not a measurement of your requests.
- **Severity.** Normalised to `minor` (degraded), `major` (partial outage) and `critical` (major or full outage) from
  each page's own label, which is kept in `severity_raw`. Sources that state no severity give `unknown`.
- **Maintenance** windows are left out.

### Sources

| provider | official source | read from |
|---|---|---|
| OpenAI | [status.openai.com](https://status.openai.com/) | incident.io component impacts (90 days) |
| Anthropic | [status.claude.com](https://status.claude.com/) | Statuspage API + history |
| Google Gemini | [status.cloud.google.com](https://status.cloud.google.com/) | `incidents.json`, Vertex AI and Gemini products only |
| xAI | [status.x.ai](https://status.x.ai/) | official RSS feed |
| Mistral | [status.mistral.ai](https://status.mistral.ai/) | Statuspage-compatible API |
| Cohere | [status.cohere.com](https://status.cohere.com/) | Statuspage-compatible API |
| Perplexity | [status.perplexity.com](https://status.perplexity.com/) | Statuspage-compatible API |
| DeepSeek | [status.deepseek.com](https://status.deepseek.com/) | data embedded in the official page |
| Alibaba Cloud | [status.aliyun.com](https://status.aliyun.com/) | health dashboard API (platform-wide events only) |
| Volcengine (Ark) | [status.volcengine.com](https://status.volcengine.com/) | official RSS feed for ModelArk, cn-beijing |
| Kimi (Moonshot) | [status.moonshot.cn](https://status.moonshot.cn/) | Statuspage API + history |
| MiniMax | [status.minimaxi.com](https://status.minimaxi.com/) | Statuspage API + history |
| Zhipu (GLM) | — | no official status page found |
| StepFun | — | no official status page found |

## FAQ

**Is OpenAI (or Claude, Gemini, DeepSeek…) down right now?**
Look at "Last 24 hours" at the top of the site, or `jq '.incidents[] | select(.ongoing)'` on the JSON. It shows what
the provider has posted; the data is at most about 30 minutes behind the official page. If the official page shows
nothing, your problem may be local, regional or not yet acknowledged.

**Which provider is the most reliable?**
The 90-day availability column is a fair start, but read it with care. Providers decide for themselves what to post
and how to label it: one posts every small error-rate bump, another only large outages. A provider that posts more
can look worse while being more open. Compare incident counts and durations too, and look at the incidents themselves.

**Why does a provider have no numbers?**
It has no official status page (Zhipu, StepFun). This project does not run its own probes, so it has nothing
official to show for them. If an official page appears, please open an issue.

**Why is availability higher than what I see?**
It only reflects incidents the provider posted. Rate limits, regional problems, problems with one model, or issues
that were never posted do not appear.

**How far back does the data go?**
The site shows 90 days. The per-provider files keep every incident collected, including older ones that the source
returned when the project started.

**A status page changed and the data stopped updating.**
The update job opens an issue labelled `fetch-failure` and closes it when the page is read again. Pull requests that
fix a reader in `scripts/adapters.mjs` are welcome.

**Can I use this commercially?**
Yes. The data is CC BY 4.0 and the code is MIT.

## Run locally

```sh
npm ci
npm run fetch-status   # read the status pages, update status/data/incidents/
npm run validate       # check every section's data against its schema
npm run build          # write dist/ (all sections and the site)
```

## Licence

- Data (`data/`, and the generated `incidents.json`, `incidents.csv`, `daily.csv`, `monthly.csv`): [CC BY 4.0](../DATA_LICENSE.md).
- Code (scripts, site, workflows): [MIT](../LICENSE).

Incident texts are the providers' own words and are linked to their source. Provider and product names belong to
their owners.

Part of [AI Almanac](../README.md).
