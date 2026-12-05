# 开放接口 · Loop

最新官方Context API: two new result statuses and a time budget for the whole request12/5 22:19故障xAI：API model outage12/5 05:52官方How NVIDIA NIM Tuning Delivers 2x Throughput for Open Models12/5 01:49官方Measure GPU Compute Efficiency at Scale with NVIDIA Tensor Flop Utilization12/5 00:00新模型待确认发现新模型 Qwen4-35B（Alibaba (Qwen)）12/4 10:12新模型发现新模型 gemini-4-live-translate.md（Google）12/4 01:34新模型发现新模型 gemini-4-live.md（Google）12/4 01:34新模型发现新模型 MiniMax-M4（MiniMax）12/3 20:34新模型发现新模型 Qwen4-35B-A3B-FP8（Alibaba (Qwen)）12/3 10:46新模型发现新模型 gemini-4-models（Google）12/3 03:19
官方Context API: two new result statuses and a time budget for the whole request12/5 22:19故障xAI：API model outage12/5 05:52官方How NVIDIA NIM Tuning Delivers 2x Throughput for Open Models12/5 01:49官方Measure GPU Compute Efficiency at Scale with NVIDIA Tensor Flop Utilization12/5 00:00新模型待确认发现新模型 Qwen4-35B（Alibaba (Qwen)）12/4 10:12新模型发现新模型 gemini-4-live-translate.md（Google）12/4 01:34新模型发现新模型 gemini-4-live.md（Google）12/4 01:34新模型发现新模型 MiniMax-M4（MiniMax）12/3 20:34新模型发现新模型 Qwen4-35B-A3B-FP8（Alibaba (Qwen)）12/3 10:46新模型发现新模型 gemini-4-models（Google）12/3 03:19

# 开放接口

本站全部内容都以静态 JSON、订阅源和日历提供。免费，无需密钥，无需注册。

根地址https://loop.firmiana.si/api/v1/

- 无需密钥直接 HTTPS GET

- 允许跨域Access-Control-Allow-Origin: *

- CC BY 4.0署名“Loop”

- v1 稳定不做破坏性改动

## 快速上手

支持图片输入的模型里最便宜的几个（输入价，折合美元）
curl -s https://loop.firmiana.si/api/v1/models/by-capability/vision.json | jq '[.models[] | select(.price.input > 0) | {key, usd: (.price.usd.input // .price.input)}] | sort_by(.usd) | .[:5]'复制已复制
现在有没有哪家大模型 API 出故障？
curl -s https://loop.firmiana.si/api/v1/status/live.json | jq '.providers[] | select(.state != "ok") | {id, state, incidents}'复制已复制
昨天以来有什么变动
curl -s https://loop.firmiana.si/api/v1/changes.json | jq '.items[] | select(.published_at > "2026-12-04T14:45:33Z") | [.published_at, .type, .title] | @tsv'复制已复制

## 各栏目数据文件

每个栏目的完整数据：JSON、CSV、Schema、订阅源和日历，地址都以 https://loop.firmiana.si/ 开头。复制得到完整地址。

### API 价格

- JSON/prices/v1/models.json复制已复制

- CSV/prices/v1/models.csv复制已复制

- Schema/prices/v1/models.schema.json复制已复制

- JSON · cloud and router prices/prices/v1/offers.json复制已复制

- CSV · offers/prices/v1/offers.csv复制已复制

- Schema · offers/prices/v1/offers.schema.json复制已复制

- JSON · models.dev format/prices/v1/models-dev.json复制已复制

- JSON · price history/prices/v1/history.json复制已复制

- CSV · price history/prices/v1/history.csv复制已复制

- Schema · history/prices/v1/history.schema.json复制已复制

- JSON · image, video, audio/prices/v1/media.json复制已复制

- CSV · media/prices/v1/media.csv复制已复制

- Schema · media/prices/v1/media.schema.json复制已复制

- JSON · free tiers/prices/v1/free.json复制已复制

- Schema · free/prices/v1/free.schema.json复制已复制

- JSON · free APIs for one-key routing/prices/v1/free-router.json复制已复制

- Schema · free router/prices/v1/free-router.schema.json复制已复制

- JSON · rankings/prices/v1/rankings.json复制已复制

- Schema · rankings/prices/v1/rankings.schema.json复制已复制

### 会员套餐

- JSON/plans/v1/plans.json复制已复制

- CSV/plans/v1/plans.csv复制已复制

- Schema/plans/v1/plans.schema.json复制已复制

### 服务状态

- JSON/status/v1/incidents.json复制已复制

- CSV/status/v1/incidents.csv复制已复制

- CSV · daily/status/v1/daily.csv复制已复制

- CSV · monthly/status/v1/monthly.csv复制已复制

- Schema/status/v1/incidents.schema.json复制已复制

### 论文

- JSON/papers/v1/papers.json复制已复制

- CSV · Daily Papers/papers/v1/hf-daily.csv复制已复制

- CSV · arXiv/papers/v1/arxiv.csv复制已复制

- Schema/papers/v1/papers.schema.json复制已复制

### 停用日历

- JSON/deprecations/v1/deprecations.json复制已复制

- CSV/deprecations/v1/deprecations.csv复制已复制

- iCalendar/deprecations/v1/deprecations.ics复制已复制

- iCalendar · 中文/deprecations/v1/deprecations.zh.ics复制已复制

- Atom/deprecations/v1/feed.xml复制已复制

- Atom · 中文/deprecations/v1/feed.zh.xml复制已复制

- Schema/deprecations/v1/deprecations.schema.json复制已复制

### 备案清单

- JSON/filings/v1/filings.json复制已复制

- CSV/filings/v1/filings.csv复制已复制

- Schema/filings/v1/filings.schema.json复制已复制

### 政策法规

- JSON/policy/v1/policy.json复制已复制

- CSV/policy/v1/policy.csv复制已复制

- Schema/policy/v1/policy.schema.json复制已复制

### 订阅推送

- JSON · changes/push/v1/events.json复制已复制

- Atom/push/v1/events.xml复制已复制

- Schema/push/v1/events.schema.json复制已复制

### 开源动态

- JSON/opensource/v1/opensource.json复制已复制

- CSV · GitHub/opensource/v1/github-stars.csv复制已复制

- Schema/opensource/v1/opensource.schema.json复制已复制

### 能力与限制

- JSON/capabilities/v1/capabilities.json复制已复制

- CSV · models/capabilities/v1/models.csv复制已复制

- CSV · rate limits/capabilities/v1/rate-limits.csv复制已复制

- Schema/capabilities/v1/capabilities.schema.json复制已复制

### 最新动态

- JSON/news/v1/news.json复制已复制

- Schema/news/v1/news.schema.json复制已复制

- JSON · changes/news/v1/changes.json复制已复制

- JSON · dated events/news/v1/events.json复制已复制

- Schema · events/news/v1/events.schema.json复制已复制

- iCalendar/news/v1/events.ics复制已复制

- JSON · sources read/news/v1/sources.json复制已复制

- Schema · sources/news/v1/sources.schema.json复制已复制

### 开放接口

- JSON · endpoints/api/v1/index.json复制已复制

- OpenAPI/api/v1/openapi.json复制已复制

- Atom/api/v1/feeds/all.atom复制已复制

## 模型与价格

### GET/api/v1/models.json

全部厂商的全部模型，每个一条精简记录：主价格、能力、上下文，以及完整文件的链接。
字段keyprovideridnamestatusrelease_datecontext_windowcapabilitiesprice.currencyprice.inputprice.outputprice.usdupcomingurl
curl -s https://loop.firmiana.si/api/v1/models.json | jq '.models[] | select(.provider=="deepseek") | {id, price}'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/models/{provider}/{id}.json

单个模型：全部价格行（批量、长上下文、地区）、已公布的未来价格（upcoming）、云平台和路由商的价格（offers）以及近期变动。id 中 A–Z a–z 0–9 . _ - 以外的字符换成 _，建议直接用 models.json 里的 url。
字段model.prices[]model.upcoming[]offers[].provideroffers[].prices[0]changes[]
curl -s https://loop.firmiana.si/api/v1/models/deepseek/deepseek-flash.json | jq '{name: .model.name, main: .model.prices[0], offers: [.offers[] | {provider, input: .prices[0].input}]}'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/models/by-capability/{capability}.json

具备某项能力的模型，格式同 models.json。
可选值visiontoolsreasoningprompt_cachingstructured_output
字段filter.capabilitycountmodels[]
curl -s https://loop.firmiana.si/api/v1/models/by-capability/vision.json | jq '.models[].key'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/models/by-region/{region}.json

按厂商所在地区筛选：中国（cn）或海外（intl）。
可选值intlcn
字段filter.regioncountmodels[]
curl -s https://loop.firmiana.si/api/v1/models/by-region/cn.json | jq '[.models[] | {key, price}] | .[:5]'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/models/open-weights.json

开放权重的模型。
字段countmodels[]
curl -s https://loop.firmiana.si/api/v1/models/open-weights.json | jq '.count'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/providers.json

模型厂商：地区、官方价格页、模型数量、状态页和当前 API 状态。
字段idnameregionpricing_pagesmodel_countstatus_pagestatusurl
curl -s https://loop.firmiana.si/api/v1/providers.json | jq '.providers[] | [.id, .model_count, .status] | @tsv'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

### GET/api/v1/providers/{provider}.json

单个厂商：全部模型、服务状态与可用率、近期变动。
字段providermodels[]statuschanges[]
curl -s https://loop.firmiana.si/api/v1/providers/anthropic.json | jq '{models: (.models | length), state: .status.state}'复制已复制
更新: 平台价每 30 分钟；厂商价经人工核对后更新；每天重建Schema

## 服务状态与故障

### GET/api/v1/status.json

各家 API 当前状态（ok、degraded、outage）、未结束的故障，以及近 7、30、90 天可用率，只取官方状态页。
字段providers[].stateproviders[].open_incidents[]providers[].uptime[]providers[].last_checkedlive
curl -s https://loop.firmiana.si/api/v1/status.json | jq '.providers[] | select(.state != "ok") | {id, state}'复制已复制
更新: 每 5 分钟（构建），实时文件每 1–5 分钟Schema

### GET/api/v1/status/live.json

更及时的当前状态，由网页服务器每 1 到 5 分钟读取官方状态页。不在构建产物里；缺失或超过 10 分钟未更新时请改用 status.json。
字段generated_atproviders[].stateproviders[].checked_atproviders[].incidents[]
curl -s https://loop.firmiana.si/api/v1/status/live.json | jq '.providers[] | [.id, .state, .checked_at] | @tsv'复制已复制
更新: 网页服务器每 30 秒至 5 分钟网页服务器Schema

### GET/api/v1/status/{provider}.json

单个厂商：状态、近 90 天每日和每月可用率、故障记录。
字段providerdaily[]monthly[]incidents[]
curl -s https://loop.firmiana.si/api/v1/status/openai.json | jq '.daily[-7:][] | [.date, .availability] | @tsv'复制已复制
更新: 每 5 分钟（构建），实时文件每 1–5 分钟Schema

### GET/api/v1/incidents/recent.json

近 30 天全部厂商的故障，按时间倒序。
字段incidents[].providerincidents[].titleincidents[].severityincidents[].started_atincidents[].resolved_atincidents[].apiincidents[].url
curl -s https://loop.firmiana.si/api/v1/incidents/recent.json | jq '.incidents[] | select(.severity=="major" or .severity=="critical") | [.provider, .started_at, .title] | @tsv'复制已复制
更新: 每 5 分钟（构建），实时文件每 1–5 分钟Schema

## 变动与动态

### GET/api/v1/changes.json

变动记录，按时间倒序：模型新增和下架、调价（含旧价和新价）、预告调价、套餐变动、重大 API 故障的开始和恢复，以及发现的新模型（status 为 confirmed 或 unconfirmed）。
字段items[].iditems[].typeitems[].titleitems[].title_zhitems[].summaryitems[].provideritems[].published_atitems[].source_urlitems[].statusitems[].metrics
curl -s https://loop.firmiana.si/api/v1/changes.json | jq '.items[] | select(.published_at > "2026-12-01") | [.published_at, .type, .title] | @tsv'复制已复制
更新: 每 15 分钟Schema

### GET/api/v1/changes/{month}.json

某个月（YYYY-MM，UTC）的变动，便于增量读取。
字段items[]
curl -s https://loop.firmiana.si/api/v1/changes/2026-12.json | jq '.items | length'复制已复制
更新: 每 15 分钟Schema

### GET/api/v1/changes/type/{type}.json

某一类变动。
可选值new-modelprice-changeupcoming-priceremoveddeprecationplatform-listingplan-changeincident-openedincident-resolved
字段items[]
curl -s https://loop.firmiana.si/api/v1/changes/type/price-change.json | jq '.items[0]'复制已复制
更新: 每 15 分钟Schema

### GET/api/v1/news.json

“最新动态”页的全部内容：变动记录，加上官方发布说明和博客、社区热帖（Hacker News、V2EX、掘金、DEV 社区）、开源发布、AI 媒体和研究博客、直播与发布会。字段同 changes.json。
字段items[].typeitems[].statusitems[].links[]
curl -s https://loop.firmiana.si/api/v1/news.json | jq '.items[] | select(.type=="release-note") | [.provider, .title] | @tsv'复制已复制
更新: 每 15 分钟Schema

### GET/api/v1/news/type/{type}.json

某一类动态。
可选值new-modelrelease-notediscussionevent…
字段items[]
curl -s https://loop.firmiana.si/api/v1/news/type/release-note.json | jq '.items[:3]'复制已复制
更新: 每 15 分钟Schema

### GET/api/v1/news/live.json

网页服务器近 7 天发现的新模型线索、官方文章和活动检查，每 5 到 30 分钟读取。不在构建产物里；news.json 会在 15 分钟内跟上。
字段models[].namemodels[].statusmodels[].sources[]posts[]events[]
curl -s https://loop.firmiana.si/api/v1/news/live.json | jq '.models[] | [.status, .name] | @tsv'复制已复制
更新: 网页服务器每 30 秒至 5 分钟网页服务器Schema

## 直播与发布会

### GET/api/v1/events.json

来自官方活动页的直播、主题演讲和发布会：开始和结束时间（UTC）、主办方时区、官方观看页、回放，以及官方嵌入播放器的视频 id（如有）。
字段events[].titleevents[].starts_atevents[].ends_atevents[].date_onlyevents[].stateevents[].watch_urlevents[].embed
curl -s https://loop.firmiana.si/api/v1/events.json | jq '.events[] | select(.state != "ended") | [.starts_at, .title] | @tsv'复制已复制
更新: 每天，以及数据变动时Schema

### GET/api/v1/events.ics

同样的活动，iCalendar 格式，可在日历应用中订阅。
curl -s https://loop.firmiana.si/api/v1/events.ics复制已复制
更新: 每天，以及数据变动时

## 会员套餐

### GET/api/v1/plans.json

AI 会员套餐，每个一条精简记录：月付和年付标价、币种和美元折算。用量限制和可用模型见 /plans/v1/plans.json。
字段keyvendorproduct_nameplan_namecurrencymonthlyannualmonthly_usd_equivsource
curl -s https://loop.firmiana.si/api/v1/plans.json | jq '.plans[] | select(.monthly_usd_equiv >= 15 and .monthly_usd_equiv <= 25) | [.product_name, .plan_name, .monthly, .currency] | @tsv'复制已复制
更新: 每天，以及数据变动时Schema

## 排行

### GET/api/v1/rankings.json

模型排行（最强模型、能力与价格对比），转自排行数据，字段见此处链接的 schema。
curl -s https://loop.firmiana.si/api/v1/rankings.json | jq 'keys'复制已复制
更新: 每天，以及数据变动时Schema

## 关于接口

### GET/api/v1/index.json

本接口列表的机器可读版本。
字段endpoints[].pathendpoints[].descriptionendpoints[].schema
curl -s https://loop.firmiana.si/api/v1/index.json | jq '.endpoints[].path'复制已复制
更新: 每天，以及数据变动时Schema

### GET/api/v1/openapi.json

全部接口的 OpenAPI 3.1 描述（都是静态文件的 GET 请求）。
curl -s https://loop.firmiana.si/api/v1/openapi.json | jq '.paths | keys | length'复制已复制
更新: 每天，以及数据变动时

### GET/api/v1/sources.json

读取的全部来源（状态页、新模型和文章），分类（官方、聚合站、论坛）以及读取频率。
字段signals[].idsignals[].classsignals[].urlsignals[].everystatus[].status_pagestatus[].every
curl -s https://loop.firmiana.si/api/v1/sources.json | jq '.signals[] | [.class, .every, .url] | @tsv'复制已复制
更新: 每天，以及数据变动时Schema

## 订阅源

可在任意阅读器订阅。英文在 feeds/，中文在 feeds/zh/。待确认的新模型线索单独一个订阅源，不在“全部”里。
all
全部（不含待确认线索） | Atom · RSS · JSON Feed |
new-models
新模型（已确认） | Atom · RSS · JSON Feed |
unconfirmed
待确认的新模型线索 | Atom · RSS · JSON Feed |
price-changes
厂商调价、预告调价、下架 | Atom · RSS · JSON Feed |
platforms
云平台和路由商的上架与价格 | Atom · RSS · JSON Feed |
incidents
重大 API 故障的开始与恢复 | Atom · RSS · JSON Feed |
plans
会员套餐变动 | Atom · RSS · JSON Feed |
release-notes
官方发布说明与博客 | Atom · RSS · JSON Feed |
events
直播与发布会 | Atom · RSS · JSON Feed |

按厂商订阅（Atom）
21stware ArcheOne-AI AutoLab BaaRai ByteDance Seed ByteDance-Seed Carnegie Mellon University Carnegie Mellon University School of Computer Science Chinese University of Hong Kong, Shenzhen DIYgod DeadInternetStudios Diffuspace Dodaios EL4CTEO FrigadeHQ Fundamental AI Lab at UTN Grid Robotics HKUSTGZ HorizonRobotics INK-Q Institute of Computing Technology Institute of Foundation Models Intern Large Models KAIST AI Kling-Keye KlingAI Research LongCat MMLab-CUHK MMLab@NTU MediaStorm Tech Microsoft Research Mind2Act-World MiniMaxAI MirroS Misraj Ai Moh4696 NAVER AI Lab NJU-LINK Lab NVIDIA Nanjing University Nanyang Technological University National University of Singapore Netease Youdao OpenDataLab OpenEnvision Peking University Pohang University of Science and Technology Qwen Robbyant SLAI-AITP Shanghai AI Laboratory Shanghai JiaoTong University ShanghaiTech University Show Lab Stable AI StepFun Tencent Tencent Games Central Tech The Chinese University of Hong Kong The Hong Kong Polytechnic University ThreatDefence Tokenwave.AI Touchstone AI Tsinghua University University at Buffalo University of Illinois at Urbana-Champaign University of Washington VoltAgent XinaTian XingChen-AGI ZGCAGI Zhejiang University agentes-chat alesha-pro alexeyw alibaba allenai amazon amazon-bedrock ant ant-international anthropic apple augment azure baidu black-forest-labs bytedance chanke17 clipy-recorder cognition cohere dabingfy-dot danielwh2 deepinfra deepseek elementalsouls erkamyaman ernie-research ersinkoc failsafe-security fengyiqicoder gary23w google google-vertex groq huggingface iamajmeena ibm-granite iflytek inception inclusionAI internlm janestreet jetbrains liquid mankidev meituan meituan-longcat meta microsoft minimax mistral mistralai moonshot morluto nexu-io nvidia openai openartifactsai openbmb openrouter opensetlabs perplexity pierridotite pingdotgg qianyiai sensetime simplexai-labs sol1560 sous-labs stabilityai stablyai stepfun sybil-solutions tencent thinkingmachines together trae upstage wrong-nebula xai xiaomi xikhar zed zhipu
活动日历: /api/v1/events.ics

## 约定

版本/v1/ 下的地址和字段不会做不兼容的改动，可能新增可选字段。破坏性改动会放到 /v2/，v1 保留。增量读取没有查询参数。要取“某时刻之后的变动”，请读取 changes.json（或本月的 changes/YYYY-MM.json），保留 published_at 大于该时刻的条目。条目 id 稳定，也可以跳过已见过的 id。已确认与待确认出现在厂商官网、文档、SDK 或官方订阅源的新模型为 confirmed；只出现在聚合站（OpenRouter、models.dev、Hugging Face）或论坛（Hacker News、V2EX、掘金、DEV 社区）的为 unconfirmed，等官方列出后转为已确认。价格只在人工核对官方页面后才改。跨域与缓存/v1/ 下所有文件都带 Access-Control-Allow-Origin: *、ETag 和 Last-Modified，条件请求会返回 304。请不要比下面的更新频率更频繁地请求；实时文件最多每分钟一次。许可数据采用 CC BY 4.0：可用于任何用途（包括商用），请署名“Loop”并附链接。每条记录都带官方来源地址。错误不存在的路径返回 404。实时文件可能暂时缺失，请改用接口说明里的构建版文件。

## 各来源的读取频率

来源 | 类别 | 间隔 |
status.openai.com | 状态页 | 60 秒 |
status.claude.com | 状态页 | 60 秒 |
status.cloud.google.com | 状态页 | 2 分钟 |
status.x.ai | 状态页 | 2 分钟 |
status.mistral.ai | 状态页 | 60 秒 |
status.cohere.com | 状态页 | 60 秒 |
status.perplexity.com | 状态页 | 60 秒 |
status.deepseek.com | 状态页 | 3 分钟 |
status.aliyun.com | 状态页 | 5 分钟 |
status.volcengine.com | 状态页 | 3 分钟 |
status.moonshot.cn | 状态页 | 60 秒 |
status.minimaxi.com | 状态页 | 60 秒 |
status.ai21.com | 状态页 | 60 秒 |
status.inceptionlabs.ai | 状态页 | 60 秒 |
aistudio.google.com/llms.txt | 官方 | 10 分钟 |
aistudio.google.com/docs/changelog.md.txt | 官方 | 10 分钟 |
docs.x.ai/llms.txt | 官方 | 10 分钟 |
docs.x.ai/docs/models.md | 官方 | 10 分钟 |
docs.mistral.ai/llms.txt | 官方 | 15 分钟 |
api-docs.deepseek.com/updates.md | 官方 | 10 分钟 |
docs.bigmodel.cn/cn/update/new-releases.md | 官方 | 10 分钟 |
platform.minimaxi.com/docs/release-notes/models.md | 官方 | 10 分钟 |
platform.kimi.com/docs/llms.txt | 官方 | 10 分钟 |
help.aliyun.com/zh/model-studio/newly-released-models.md | 官方 | 30 分钟 |
github.com/openai/openai-python/releases.atom | 官方 | 15 分钟 |
github.com/anthropics/anthropic-sdk-python/releases.atom | 官方 | 15 分钟 |
github.com/googleapis/python-genai/releases.atom | 官方 | 15 分钟 |
github.com/mistralai/client-python/releases.atom | 官方 | 15 分钟 |
github.com/xai-org/xai-sdk-python/releases.atom | 官方 | 15 分钟 |
openai.com/news/rss.xml | 官方 | 15 分钟 |
blog.google/technology/ai/rss/ | 官方 | 15 分钟 |
developers.googleblog.com/feeds/posts/default | 官方 | 15 分钟 |
qwenlm.github.io/blog/index.xml | 官方 | 15 分钟 |
openrouter.ai/api/v1/models | 聚合站 | 10 分钟 |
models.dev/api.json | 聚合站 | 30 分钟 |
huggingface.co/api/models | 聚合站 | 10 分钟 |
hn.algolia.com/api/v1/search | 论坛 | 10 分钟 |
www.v2ex.com/api/topics/ | 论坛 | 15 分钟 |
api.juejin.cn/recommend_api/v1/article/recommend_cate_feed | 论坛 | 30 分钟 |
dev.to/api/articles | 论坛 | 30 分钟 |
platform.claude.com/docs/en/release-notes/overview.md | 官方 | 15 分钟 |
docs.claude.com/llms.txt | 官方 | 15 分钟 |
developers.openai.com/llms.txt | 官方 | 15 分钟 |
cloud.google.com/feeds/vertex-ai-release-notes.xml | 官方 | 30 分钟 |
deepmind.google/blog/rss.xml | 官方 | 30 分钟 |
mistral.ai/rss.xml | 官方 | 30 分钟 |
docs.x.ai/docs/release-notes.md | 官方 | 15 分钟 |
docs.cohere.com/changelog.rss | 官方 | 30 分钟 |
engineering.fb.com/feed/ | 官方 | 1 小时 |
docs.perplexity.ai/changelog/changelog.md | 官方 | 30 分钟 |
www.microsoft.com/releasecommunications/api/v2/azure/rss | 官方 | 1 小时 |
aws.amazon.com/about-aws/whats-new/recent/feed/ | 官方 | 1 小时 |
developer.nvidia.com/blog/feed | 官方 | 1 小时 |
console.groq.com/docs/changelog.md | 官方 | 30 分钟 |
docs.together.ai/docs/changelog.md | 官方 | 30 分钟 |
docs.fireworks.ai/updates/changelog.md | 官方 | 30 分钟 |
inference-docs.cerebras.ai/support/deprecation.md | 官方 | 1 小时 |
platform.stepfun.com/docs/llms.txt | 官方 | 30 分钟 |
docs.bigmodel.cn/llms.txt | 官方 | 30 分钟 |
platform.minimaxi.com/docs/llms.txt | 官方 | 30 分钟 |
github.com/openai/openai-node/releases.atom | 官方 | 30 分钟 |
github.com/anthropics/anthropic-sdk-typescript/releases.atom | 官方 | 30 分钟 |
github.com/openai/codex/releases.atom | 官方 | 30 分钟 |
github.com/google-gemini/gemini-cli/releases.atom | 官方 | 30 分钟 |
github.com/vercel/ai/releases.atom | 官方 | 30 分钟 |
github.com/langchain-ai/langchain/releases.atom | 官方 | 30 分钟 |
github.com/ggml-org/llama.cpp/releases.atom | 官方 | 30 分钟 |
github.com/vllm-project/vllm/releases.atom | 官方 | 30 分钟 |
github.com/ollama/ollama/releases.atom | 官方 | 30 分钟 |
github.com/huggingface/transformers/releases.atom | 官方 | 30 分钟 |
github.com/sgl-project/sglang/releases.atom | 官方 | 30 分钟 |
huggingface.co/blog/feed.xml | media | 30 分钟 |
www.theverge.com/rss/ai-artificial-intelligence/index.xml | media | 30 分钟 |
techcrunch.com/category/artificial-intelligence/feed/ | media | 30 分钟 |
arstechnica.com/ai/feed/ | media | 30 分钟 |
simonwillison.net/atom/everything/ | media | 30 分钟 |
www.qbitai.com/feed | media | 30 分钟 |
sspai.com/feed | media | 30 分钟 |
research.google/blog/rss/ | media | 30 分钟 |
www.microsoft.com/en-us/research/feed/ | media | 30 分钟 |
bair.berkeley.edu/blog/feed.xml | media | 30 分钟 |
blogs.nvidia.com/feed/ | media | 30 分钟 |

代码 MIT · 数据 CC BY 4.0[GitHub](https://github.com/LynShen-Team/loop)Made by LynShen-Team
