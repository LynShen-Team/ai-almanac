# API · Loop

LatestOfficialContext API: two new result statuses and a time budget for the whole request5 Dec 14:19 UTCIncidentxAI: API model outage4 Dec 21:52 UTCOfficialHow NVIDIA NIM Tuning Delivers 2x Throughput for Open Models4 Dec 17:49 UTCOfficialMeasure GPU Compute Efficiency at Scale with NVIDIA Tensor Flop Utilization4 Dec 16:00 UTCNew modelunconfirmedQwen4-35B (Alibaba (Qwen)) spotted4 Dec 02:12 UTCNew modelgemini-4-live-translate.md (Google) spotted3 Dec 17:34 UTCNew modelgemini-4-live.md (Google) spotted3 Dec 17:34 UTCNew modelMiniMax-M4 (MiniMax) spotted3 Dec 12:34 UTCNew modelQwen4-35B-A3B-FP8 (Alibaba (Qwen)) spotted3 Dec 02:46 UTCNew modelgemini-4-models (Google) spotted2 Dec 19:19 UTC
OfficialContext API: two new result statuses and a time budget for the whole request5 Dec 14:19 UTCIncidentxAI: API model outage4 Dec 21:52 UTCOfficialHow NVIDIA NIM Tuning Delivers 2x Throughput for Open Models4 Dec 17:49 UTCOfficialMeasure GPU Compute Efficiency at Scale with NVIDIA Tensor Flop Utilization4 Dec 16:00 UTCNew modelunconfirmedQwen4-35B (Alibaba (Qwen)) spotted4 Dec 02:12 UTCNew modelgemini-4-live-translate.md (Google) spotted3 Dec 17:34 UTCNew modelgemini-4-live.md (Google) spotted3 Dec 17:34 UTCNew modelMiniMax-M4 (MiniMax) spotted3 Dec 12:34 UTCNew modelQwen4-35B-A3B-FP8 (Alibaba (Qwen)) spotted3 Dec 02:46 UTCNew modelgemini-4-models (Google) spotted2 Dec 19:19 UTC

# Open API

Everything on this site as static JSON, feeds and a calendar. Free, no key, no sign-up.

Base URLhttps://loop.firmiana.si/api/v1/

- No keyplain HTTPS GET

- CORS openAccess-Control-Allow-Origin: *

- CC BY 4.0credit “Loop”

- Stable v1no breaking changes

## Quick start

Cheapest models with vision, per 1M input tokens (USD equivalent)
curl -s https://loop.firmiana.si/api/v1/models/by-capability/vision.json | jq '[.models[] | select(.price.input > 0) | {key, usd: (.price.usd.input // .price.input)}] | sort_by(.usd) | .[:5]'CopyCopied
Is any LLM API down right now?
curl -s https://loop.firmiana.si/api/v1/status/live.json | jq '.providers[] | select(.state != "ok") | {id, state, incidents}'CopyCopied
What changed since yesterday
curl -s https://loop.firmiana.si/api/v1/changes.json | jq '.items[] | select(.published_at > "2026-12-04T14:45:33Z") | [.published_at, .type, .title] | @tsv'CopyCopied

## Section datasets

The full data of each section: JSON, CSV, schemas, feeds and calendars, all under https://loop.firmiana.si/. Copy gives the full URL.

### API prices

- JSON/prices/v1/models.jsonCopyCopied

- CSV/prices/v1/models.csvCopyCopied

- Schema/prices/v1/models.schema.jsonCopyCopied

- JSON · cloud and router prices/prices/v1/offers.jsonCopyCopied

- CSV · offers/prices/v1/offers.csvCopyCopied

- Schema · offers/prices/v1/offers.schema.jsonCopyCopied

- JSON · models.dev format/prices/v1/models-dev.jsonCopyCopied

- JSON · price history/prices/v1/history.jsonCopyCopied

- CSV · price history/prices/v1/history.csvCopyCopied

- Schema · history/prices/v1/history.schema.jsonCopyCopied

- JSON · image, video, audio/prices/v1/media.jsonCopyCopied

- CSV · media/prices/v1/media.csvCopyCopied

- Schema · media/prices/v1/media.schema.jsonCopyCopied

- JSON · free tiers/prices/v1/free.jsonCopyCopied

- Schema · free/prices/v1/free.schema.jsonCopyCopied

- JSON · free APIs for one-key routing/prices/v1/free-router.jsonCopyCopied

- Schema · free router/prices/v1/free-router.schema.jsonCopyCopied

- JSON · rankings/prices/v1/rankings.jsonCopyCopied

- Schema · rankings/prices/v1/rankings.schema.jsonCopyCopied

### AI plans

- JSON/plans/v1/plans.jsonCopyCopied

- CSV/plans/v1/plans.csvCopyCopied

- Schema/plans/v1/plans.schema.jsonCopyCopied

### API status

- JSON/status/v1/incidents.jsonCopyCopied

- CSV/status/v1/incidents.csvCopyCopied

- CSV · daily/status/v1/daily.csvCopyCopied

- CSV · monthly/status/v1/monthly.csvCopyCopied

- Schema/status/v1/incidents.schema.jsonCopyCopied

### Papers

- JSON/papers/v1/papers.jsonCopyCopied

- CSV · Daily Papers/papers/v1/hf-daily.csvCopyCopied

- CSV · arXiv/papers/v1/arxiv.csvCopyCopied

- Schema/papers/v1/papers.schema.jsonCopyCopied

### Deprecations

- JSON/deprecations/v1/deprecations.jsonCopyCopied

- CSV/deprecations/v1/deprecations.csvCopyCopied

- iCalendar/deprecations/v1/deprecations.icsCopyCopied

- iCalendar · 中文/deprecations/v1/deprecations.zh.icsCopyCopied

- Atom/deprecations/v1/feed.xmlCopyCopied

- Atom · 中文/deprecations/v1/feed.zh.xmlCopyCopied

- Schema/deprecations/v1/deprecations.schema.jsonCopyCopied

### China filings

- JSON/filings/v1/filings.jsonCopyCopied

- CSV/filings/v1/filings.csvCopyCopied

- Schema/filings/v1/filings.schema.jsonCopyCopied

### AI policy

- JSON/policy/v1/policy.jsonCopyCopied

- CSV/policy/v1/policy.csvCopyCopied

- Schema/policy/v1/policy.schema.jsonCopyCopied

### Push

- JSON · changes/push/v1/events.jsonCopyCopied

- Atom/push/v1/events.xmlCopyCopied

- Schema/push/v1/events.schema.jsonCopyCopied

### Open source

- JSON/opensource/v1/opensource.jsonCopyCopied

- CSV · GitHub/opensource/v1/github-stars.csvCopyCopied

- Schema/opensource/v1/opensource.schema.jsonCopyCopied

### Capabilities

- JSON/capabilities/v1/capabilities.jsonCopyCopied

- CSV · models/capabilities/v1/models.csvCopyCopied

- CSV · rate limits/capabilities/v1/rate-limits.csvCopyCopied

- Schema/capabilities/v1/capabilities.schema.jsonCopyCopied

### Latest

- JSON/news/v1/news.jsonCopyCopied

- Schema/news/v1/news.schema.jsonCopyCopied

- JSON · changes/news/v1/changes.jsonCopyCopied

- JSON · dated events/news/v1/events.jsonCopyCopied

- Schema · events/news/v1/events.schema.jsonCopyCopied

- iCalendar/news/v1/events.icsCopyCopied

- JSON · sources read/news/v1/sources.jsonCopyCopied

- Schema · sources/news/v1/sources.schema.jsonCopyCopied

### API

- JSON · endpoints/api/v1/index.jsonCopyCopied

- OpenAPI/api/v1/openapi.jsonCopyCopied

- Atom/api/v1/feeds/all.atomCopyCopied

## Models and prices

### GET/api/v1/models.json

All models of all makers, one compact record each: main price, capabilities, context, and a link to the full file.
Fieldskeyprovideridnamestatusrelease_datecontext_windowcapabilitiesprice.currencyprice.inputprice.outputprice.usdupcomingurl
curl -s https://loop.firmiana.si/api/v1/models.json | jq '.models[] | select(.provider=="deepseek") | {id, price}'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/models/{provider}/{id}.json

One model: every price row (batch, long context, regions), announced future prices (upcoming), what clouds and routers charge for it (offers), and its recent changes. Characters other than A–Z a–z 0–9 . _ - in the id become _; use the url field of models.json.
Fieldsmodel.prices[]model.upcoming[]offers[].provideroffers[].prices[0]changes[]
curl -s https://loop.firmiana.si/api/v1/models/deepseek/deepseek-flash.json | jq '{name: .model.name, main: .model.prices[0], offers: [.offers[] | {provider, input: .prices[0].input}]}'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/models/by-capability/{capability}.json

Models with one capability set to true. Same shape as models.json.
Valuesvisiontoolsreasoningprompt_cachingstructured_output
Fieldsfilter.capabilitycountmodels[]
curl -s https://loop.firmiana.si/api/v1/models/by-capability/vision.json | jq '.models[].key'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/models/by-region/{region}.json

Models from makers based in China (cn) or elsewhere (intl).
Valuesintlcn
Fieldsfilter.regioncountmodels[]
curl -s https://loop.firmiana.si/api/v1/models/by-region/cn.json | jq '[.models[] | {key, price}] | .[:5]'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/models/open-weights.json

Models whose weights are published.
Fieldscountmodels[]
curl -s https://loop.firmiana.si/api/v1/models/open-weights.json | jq '.count'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/providers.json

Model makers: region, official pricing pages, number of models, status page and current API state.
Fieldsidnameregionpricing_pagesmodel_countstatus_pagestatusurl
curl -s https://loop.firmiana.si/api/v1/providers.json | jq '.providers[] | [.id, .model_count, .status] | @tsv'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

### GET/api/v1/providers/{provider}.json

One maker with all its models, its status and uptime, and its recent changes.
Fieldsprovidermodels[]statuschanges[]
curl -s https://loop.firmiana.si/api/v1/providers/anthropic.json | jq '{models: (.models | length), state: .status.state}'CopyCopied
Updated: Platform prices every 30 min; makers' prices after a person checks the page; rebuilt dailySchema

## Status and incidents

### GET/api/v1/status.json

Current API state per provider (ok, degraded, outage), open incidents, and availability over 7, 30 and 90 days, from official status pages only.
Fieldsproviders[].stateproviders[].open_incidents[]providers[].uptime[]providers[].last_checkedlive
curl -s https://loop.firmiana.si/api/v1/status.json | jq '.providers[] | select(.state != "ok") | {id, state}'CopyCopied
Updated: Every 5 min (build), live file every 1–5 minSchema

### GET/api/v1/status/live.json

Fresher current state, read by the web server from each official status page every 1 to 5 minutes. Not part of the build; fall back to status.json when it is missing or older than 10 minutes.
Fieldsgenerated_atproviders[].stateproviders[].checked_atproviders[].incidents[]
curl -s https://loop.firmiana.si/api/v1/status/live.json | jq '.providers[] | [.id, .state, .checked_at] | @tsv'CopyCopied
Updated: Every 30 s to 5 min, on the web serverweb serverSchema

### GET/api/v1/status/{provider}.json

One provider: state, daily and monthly availability for 90 days, and its incidents.
Fieldsproviderdaily[]monthly[]incidents[]
curl -s https://loop.firmiana.si/api/v1/status/openai.json | jq '.daily[-7:][] | [.date, .availability] | @tsv'CopyCopied
Updated: Every 5 min (build), live file every 1–5 minSchema

### GET/api/v1/incidents/recent.json

Every incident of the last 30 days, all providers, newest first.
Fieldsincidents[].providerincidents[].titleincidents[].severityincidents[].started_atincidents[].resolved_atincidents[].apiincidents[].url
curl -s https://loop.firmiana.si/api/v1/incidents/recent.json | jq '.incidents[] | select(.severity=="major" or .severity=="critical") | [.provider, .started_at, .title] | @tsv'CopyCopied
Updated: Every 5 min (build), live file every 1–5 minSchema

## Changes and news

### GET/api/v1/changes.json

Change log, newest first: models added and removed, price changes with old and new values, announced prices, plan changes, major API incidents opened and resolved, and new models spotted (status confirmed or unconfirmed).
Fieldsitems[].iditems[].typeitems[].titleitems[].title_zhitems[].summaryitems[].provideritems[].published_atitems[].source_urlitems[].statusitems[].metrics
curl -s https://loop.firmiana.si/api/v1/changes.json | jq '.items[] | select(.published_at > "2026-12-01") | [.published_at, .type, .title] | @tsv'CopyCopied
Updated: Every 15 minSchema

### GET/api/v1/changes/{month}.json

The change log of one month (YYYY-MM, UTC), for incremental reading.
Fieldsitems[]
curl -s https://loop.firmiana.si/api/v1/changes/2026-12.json | jq '.items | length'CopyCopied
Updated: Every 15 minSchema

### GET/api/v1/changes/type/{type}.json

The change log of one type.
Valuesnew-modelprice-changeupcoming-priceremoveddeprecationplatform-listingplan-changeincident-openedincident-resolved
Fieldsitems[]
curl -s https://loop.firmiana.si/api/v1/changes/type/price-change.json | jq '.items[0]'CopyCopied
Updated: Every 15 minSchema

### GET/api/v1/news.json

Everything on the Latest page: the change log plus official release notes and blog posts, popular community posts (Hacker News, V2EX, Juejin, DEV Community), open-source releases, AI media and research blogs, and livestreams. Same item fields as changes.json.
Fieldsitems[].typeitems[].statusitems[].links[]
curl -s https://loop.firmiana.si/api/v1/news.json | jq '.items[] | select(.type=="release-note") | [.provider, .title] | @tsv'CopyCopied
Updated: Every 15 minSchema

### GET/api/v1/news/type/{type}.json

News items of one type.
Valuesnew-modelrelease-notediscussionevent…
Fieldsitems[]
curl -s https://loop.firmiana.si/api/v1/news/type/release-note.json | jq '.items[:3]'CopyCopied
Updated: Every 15 minSchema

### GET/api/v1/news/live.json

New-model signals, posts and event checks found by the web server in the last 7 days, read every 5 to 30 minutes. Not part of the build; the GitHub copy in news.json follows within 15 minutes.
Fieldsmodels[].namemodels[].statusmodels[].sources[]posts[]events[]
curl -s https://loop.firmiana.si/api/v1/news/live.json | jq '.models[] | [.status, .name] | @tsv'CopyCopied
Updated: Every 30 s to 5 min, on the web serverweb serverSchema

## Livestreams and events

### GET/api/v1/events.json

Livestreams, keynotes and launch events from official event pages: start and end (UTC), the organiser's time zone, official watch page, replay, and an official embed id where one exists.
Fieldsevents[].titleevents[].starts_atevents[].ends_atevents[].date_onlyevents[].stateevents[].watch_urlevents[].embed
curl -s https://loop.firmiana.si/api/v1/events.json | jq '.events[] | select(.state != "ended") | [.starts_at, .title] | @tsv'CopyCopied
Updated: Daily, and on data changesSchema

### GET/api/v1/events.ics

The same events as an iCalendar feed: subscribe in any calendar app.
curl -s https://loop.firmiana.si/api/v1/events.icsCopyCopied
Updated: Daily, and on data changes

## Subscription plans

### GET/api/v1/plans.json

AI subscription plans, one compact record each: monthly and annual list price, currency and USD equivalent. Usage limits and models are in /plans/v1/plans.json.
Fieldskeyvendorproduct_nameplan_namecurrencymonthlyannualmonthly_usd_equivsource
curl -s https://loop.firmiana.si/api/v1/plans.json | jq '.plans[] | select(.monthly_usd_equiv >= 15 and .monthly_usd_equiv <= 25) | [.product_name, .plan_name, .monthly, .currency] | @tsv'CopyCopied
Updated: Daily, and on data changesSchema

## Rankings

### GET/api/v1/rankings.json

Model rankings (strongest models, and capability against price), re-exported from the rankings data; its schema is linked here.
curl -s https://loop.firmiana.si/api/v1/rankings.json | jq 'keys'CopyCopied
Updated: Daily, and on data changesSchema

## About the API

### GET/api/v1/index.json

This list of endpoints, machine-readable.
Fieldsendpoints[].pathendpoints[].descriptionendpoints[].schema
curl -s https://loop.firmiana.si/api/v1/index.json | jq '.endpoints[].path'CopyCopied
Updated: Daily, and on data changesSchema

### GET/api/v1/openapi.json

OpenAPI 3.1 description of every endpoint (all are GET requests for static files).
curl -s https://loop.firmiana.si/api/v1/openapi.json | jq '.paths | keys | length'CopyCopied
Updated: Daily, and on data changes

### GET/api/v1/sources.json

Every source read for status, new models and posts, how it is classed (official, catalogue, forum) and how often it is read.
Fieldssignals[].idsignals[].classsignals[].urlsignals[].everystatus[].status_pagestatus[].every
curl -s https://loop.firmiana.si/api/v1/sources.json | jq '.signals[] | [.class, .every, .url] | @tsv'CopyCopied
Updated: Daily, and on data changesSchema

## Feeds

Subscribe in any reader. English text at feeds/, Chinese at feeds/zh/. Unconfirmed new-model signals have their own feed and are left out of “all”.
all
Everything except unconfirmed signals | Atom · RSS · JSON Feed |
new-models
New models (confirmed) | Atom · RSS · JSON Feed |
unconfirmed
New models seen only on catalogues or forums | Atom · RSS · JSON Feed |
price-changes
Makers' price changes, announced prices, removals | Atom · RSS · JSON Feed |
platforms
Cloud and router listings and prices | Atom · RSS · JSON Feed |
incidents
Major API incidents opened and resolved | Atom · RSS · JSON Feed |
plans
Subscription plan changes | Atom · RSS · JSON Feed |
release-notes
Official release notes and blog posts | Atom · RSS · JSON Feed |
events
Livestreams and events | Atom · RSS · JSON Feed |

Per provider (Atom)
21stware ArcheOne-AI AutoLab BaaRai ByteDance Seed ByteDance-Seed Carnegie Mellon University Carnegie Mellon University School of Computer Science Chinese University of Hong Kong, Shenzhen DIYgod DeadInternetStudios Diffuspace Dodaios EL4CTEO FrigadeHQ Fundamental AI Lab at UTN Grid Robotics HKUSTGZ HorizonRobotics INK-Q Institute of Computing Technology Institute of Foundation Models Intern Large Models KAIST AI Kling-Keye KlingAI Research LongCat MMLab-CUHK MMLab@NTU MediaStorm Tech Microsoft Research Mind2Act-World MiniMaxAI MirroS Misraj Ai Moh4696 NAVER AI Lab NJU-LINK Lab NVIDIA Nanjing University Nanyang Technological University National University of Singapore Netease Youdao OpenDataLab OpenEnvision Peking University Pohang University of Science and Technology Qwen Robbyant SLAI-AITP Shanghai AI Laboratory Shanghai JiaoTong University ShanghaiTech University Show Lab Stable AI StepFun Tencent Tencent Games Central Tech The Chinese University of Hong Kong The Hong Kong Polytechnic University ThreatDefence Tokenwave.AI Touchstone AI Tsinghua University University at Buffalo University of Illinois at Urbana-Champaign University of Washington VoltAgent XinaTian XingChen-AGI ZGCAGI Zhejiang University agentes-chat alesha-pro alexeyw alibaba allenai amazon amazon-bedrock ant ant-international anthropic apple augment azure baidu black-forest-labs bytedance chanke17 clipy-recorder cognition cohere dabingfy-dot danielwh2 deepinfra deepseek elementalsouls erkamyaman ernie-research ersinkoc failsafe-security fengyiqicoder gary23w google google-vertex groq huggingface iamajmeena ibm-granite iflytek inception inclusionAI internlm janestreet jetbrains liquid mankidev meituan meituan-longcat meta microsoft minimax mistral mistralai moonshot morluto nexu-io nvidia openai openartifactsai openbmb openrouter opensetlabs perplexity pierridotite pingdotgg qianyiai sensetime simplexai-labs sol1560 sous-labs stabilityai stablyai stepfun sybil-solutions tencent thinkingmachines together trae upstage wrong-nebula xai xiaomi xikhar zed zhipu
Events calendar: /api/v1/events.ics

## Rules

VersioningURLs and fields under /v1/ never change incompatibly. New optional fields may appear. A breaking change would go to /v2/, with v1 kept.Reading incrementallyThere is no query string: to get “changes since T”, fetch changes.json (or this month’s changes/YYYY-MM.json) and keep items with published_at > T. Item ids are stable, so you can also skip ids you have seen.Confirmed and unconfirmedA new model seen on the maker’s own site, docs, SDK or feed is confirmed. Seen only on catalogues (OpenRouter, models.dev, Hugging Face) or forums (Hacker News, V2EX, Juejin, DEV Community) it is unconfirmed until an official source lists it. Prices change only after a person checks the official page.CORS and cachingEvery file under /v1/ is served with Access-Control-Allow-Origin: *, an ETag and Last-Modified, so conditional requests return 304. Please poll no more often than the update times below; the live files at most once a minute.LicenceData CC BY 4.0: use it for anything, including commercially, and credit “Loop” with a link. Each record carries the official source URL it came from.ErrorsUnknown paths return 404. Live files may be missing for a while; fall back to the build-time file named in the endpoint.

## How often sources are read

Source | Kind | Every |
status.openai.com | status page | 60 s |
status.claude.com | status page | 60 s |
status.cloud.google.com | status page | 2 min |
status.x.ai | status page | 2 min |
status.mistral.ai | status page | 60 s |
status.cohere.com | status page | 60 s |
status.perplexity.com | status page | 60 s |
status.deepseek.com | status page | 3 min |
status.aliyun.com | status page | 5 min |
status.volcengine.com | status page | 3 min |
status.moonshot.cn | status page | 60 s |
status.minimaxi.com | status page | 60 s |
status.ai21.com | status page | 60 s |
status.inceptionlabs.ai | status page | 60 s |
aistudio.google.com/llms.txt | official | 10 min |
aistudio.google.com/docs/changelog.md.txt | official | 10 min |
docs.x.ai/llms.txt | official | 10 min |
docs.x.ai/docs/models.md | official | 10 min |
docs.mistral.ai/llms.txt | official | 15 min |
api-docs.deepseek.com/updates.md | official | 10 min |
docs.bigmodel.cn/cn/update/new-releases.md | official | 10 min |
platform.minimaxi.com/docs/release-notes/models.md | official | 10 min |
platform.kimi.com/docs/llms.txt | official | 10 min |
help.aliyun.com/zh/model-studio/newly-released-models.md | official | 30 min |
github.com/openai/openai-python/releases.atom | official | 15 min |
github.com/anthropics/anthropic-sdk-python/releases.atom | official | 15 min |
github.com/googleapis/python-genai/releases.atom | official | 15 min |
github.com/mistralai/client-python/releases.atom | official | 15 min |
github.com/xai-org/xai-sdk-python/releases.atom | official | 15 min |
openai.com/news/rss.xml | official | 15 min |
blog.google/technology/ai/rss/ | official | 15 min |
developers.googleblog.com/feeds/posts/default | official | 15 min |
qwenlm.github.io/blog/index.xml | official | 15 min |
openrouter.ai/api/v1/models | catalogue | 10 min |
models.dev/api.json | catalogue | 30 min |
huggingface.co/api/models | catalogue | 10 min |
hn.algolia.com/api/v1/search | forum | 10 min |
www.v2ex.com/api/topics/ | forum | 15 min |
api.juejin.cn/recommend_api/v1/article/recommend_cate_feed | forum | 30 min |
dev.to/api/articles | forum | 30 min |
platform.claude.com/docs/en/release-notes/overview.md | official | 15 min |
docs.claude.com/llms.txt | official | 15 min |
developers.openai.com/llms.txt | official | 15 min |
cloud.google.com/feeds/vertex-ai-release-notes.xml | official | 30 min |
deepmind.google/blog/rss.xml | official | 30 min |
mistral.ai/rss.xml | official | 30 min |
docs.x.ai/docs/release-notes.md | official | 15 min |
docs.cohere.com/changelog.rss | official | 30 min |
engineering.fb.com/feed/ | official | 1 h |
docs.perplexity.ai/changelog/changelog.md | official | 30 min |
www.microsoft.com/releasecommunications/api/v2/azure/rss | official | 1 h |
aws.amazon.com/about-aws/whats-new/recent/feed/ | official | 1 h |
developer.nvidia.com/blog/feed | official | 1 h |
console.groq.com/docs/changelog.md | official | 30 min |
docs.together.ai/docs/changelog.md | official | 30 min |
docs.fireworks.ai/updates/changelog.md | official | 30 min |
inference-docs.cerebras.ai/support/deprecation.md | official | 1 h |
platform.stepfun.com/docs/llms.txt | official | 30 min |
docs.bigmodel.cn/llms.txt | official | 30 min |
platform.minimaxi.com/docs/llms.txt | official | 30 min |
github.com/openai/openai-node/releases.atom | official | 30 min |
github.com/anthropics/anthropic-sdk-typescript/releases.atom | official | 30 min |
github.com/openai/codex/releases.atom | official | 30 min |
github.com/google-gemini/gemini-cli/releases.atom | official | 30 min |
github.com/vercel/ai/releases.atom | official | 30 min |
github.com/langchain-ai/langchain/releases.atom | official | 30 min |
github.com/ggml-org/llama.cpp/releases.atom | official | 30 min |
github.com/vllm-project/vllm/releases.atom | official | 30 min |
github.com/ollama/ollama/releases.atom | official | 30 min |
github.com/huggingface/transformers/releases.atom | official | 30 min |
github.com/sgl-project/sglang/releases.atom | official | 30 min |
huggingface.co/blog/feed.xml | media | 30 min |
www.theverge.com/rss/ai-artificial-intelligence/index.xml | media | 30 min |
techcrunch.com/category/artificial-intelligence/feed/ | media | 30 min |
arstechnica.com/ai/feed/ | media | 30 min |
simonwillison.net/atom/everything/ | media | 30 min |
www.qbitai.com/feed | media | 30 min |
sspai.com/feed | media | 30 min |
research.google/blog/rss/ | media | 30 min |
www.microsoft.com/en-us/research/feed/ | media | 30 min |
bair.berkeley.edu/blog/feed.xml | media | 30 min |
blogs.nvidia.com/feed/ | media | 30 min |

Code MIT · Data CC BY 4.0[GitHub](https://github.com/LynShen-Team/loop)Made by LynShen-Team
