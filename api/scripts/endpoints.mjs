// The one list of API endpoints: it drives api/v1/index.json, api/v1/openapi.json and the docs pages.
// path is relative to https://loop.firmiana.si/; {x} marks a path parameter (one static file per value).
export const GROUPS = [
  ['prices', 'Models and prices', '模型与价格'],
  ['status', 'Status and incidents', '服务状态与故障'],
  ['news', 'Changes and news', '变动与动态'],
  ['events', 'Livestreams and events', '直播与发布会'],
  ['plans', 'Subscription plans', '会员套餐'],
  ['rankings', 'Rankings', '排行'],
  ['feeds', 'Feeds', '订阅源'],
  ['meta', 'About the API', '关于接口'],
];

const U = {
  prices: ['Platform prices every 30 min; makers\' prices after a person checks the page; rebuilt daily', '平台价每 30 分钟；厂商价经人工核对后更新；每天重建'],
  status: ['Every 5 min (build), live file every 1–5 min', '每 5 分钟（构建），实时文件每 1–5 分钟'],
  news: ['Every 15 min', '每 15 分钟'],
  daily: ['Daily, and on data changes', '每天，以及数据变动时'],
  live: ['Every 30 s to 5 min, on the web server', '网页服务器每 30 秒至 5 分钟'],
};

export const ENDPOINTS = [
  {
    group: 'prices', path: 'api/v1/models.json', schema: 'models', updated: U.prices,
    en: 'All models of all makers, one compact record each: main price, capabilities, context, and a link to the full file.',
    zh: '全部厂商的全部模型，每个一条精简记录：主价格、能力、上下文，以及完整文件的链接。',
    fields: ['key', 'provider', 'id', 'name', 'status', 'release_date', 'context_window', 'capabilities', 'price.currency', 'price.input', 'price.output', 'price.usd', 'upcoming', 'url'],
    jq: `.models[] | select(.provider=="deepseek") | {id, price}`,
  },
  {
    group: 'prices', path: 'api/v1/models/{provider}/{id}.json', schema: 'model', updated: U.prices,
    example: 'api/v1/models/deepseek/deepseek-flash.json',
    en: 'One model: every price row (batch, long context, regions), announced future prices (upcoming), what clouds and routers charge for it (offers), and its recent changes. Characters other than A–Z a–z 0–9 . _ - in the id become _; use the url field of models.json.',
    zh: '单个模型：全部价格行（批量、长上下文、地区）、已公布的未来价格（upcoming）、云平台和路由商的价格（offers）以及近期变动。id 中 A–Z a–z 0–9 . _ - 以外的字符换成 _，建议直接用 models.json 里的 url。',
    fields: ['model.prices[]', 'model.upcoming[]', 'offers[].provider', 'offers[].prices[0]', 'changes[]'],
    jq: `{name: .model.name, main: .model.prices[0], offers: [.offers[] | {provider, input: .prices[0].input}]}`,
  },
  {
    group: 'prices', path: 'api/v1/models/by-capability/{capability}.json', schema: 'models', updated: U.prices,
    example: 'api/v1/models/by-capability/vision.json', values: ['vision', 'tools', 'reasoning', 'prompt_caching', 'structured_output'],
    en: 'Models with one capability set to true. Same shape as models.json.',
    zh: '具备某项能力的模型，格式同 models.json。',
    fields: ['filter.capability', 'count', 'models[]'], jq: `.models[].key`,
  },
  {
    group: 'prices', path: 'api/v1/models/by-region/{region}.json', schema: 'models', updated: U.prices,
    example: 'api/v1/models/by-region/cn.json', values: ['intl', 'cn'],
    en: 'Models from makers based in China (cn) or elsewhere (intl).',
    zh: '按厂商所在地区筛选：中国（cn）或海外（intl）。',
    fields: ['filter.region', 'count', 'models[]'], jq: `[.models[] | {key, price}] | .[:5]`,
  },
  {
    group: 'prices', path: 'api/v1/models/open-weights.json', schema: 'models', updated: U.prices,
    en: 'Models whose weights are published.', zh: '开放权重的模型。', fields: ['count', 'models[]'], jq: `.count`,
  },
  {
    group: 'prices', path: 'api/v1/providers.json', schema: 'providers', updated: U.prices,
    en: 'Model makers: region, official pricing pages, number of models, status page and current API state.',
    zh: '模型厂商：地区、官方价格页、模型数量、状态页和当前 API 状态。',
    fields: ['id', 'name', 'region', 'pricing_pages', 'model_count', 'status_page', 'status', 'url'], jq: `.providers[] | [.id, .model_count, .status] | @tsv`,
  },
  {
    group: 'prices', path: 'api/v1/providers/{provider}.json', schema: 'provider', updated: U.prices,
    example: 'api/v1/providers/anthropic.json',
    en: 'One maker with all its models, its status and uptime, and its recent changes.',
    zh: '单个厂商：全部模型、服务状态与可用率、近期变动。',
    fields: ['provider', 'models[]', 'status', 'changes[]'], jq: `{models: (.models | length), state: .status.state}`,
  },
  {
    group: 'status', path: 'api/v1/status.json', schema: 'status', updated: U.status,
    en: 'Current API state per provider (ok, degraded, outage), open incidents, and availability over 7, 30 and 90 days, from official status pages only.',
    zh: '各家 API 当前状态（ok、degraded、outage）、未结束的故障，以及近 7、30、90 天可用率，只取官方状态页。',
    fields: ['providers[].state', 'providers[].open_incidents[]', 'providers[].uptime[]', 'providers[].last_checked', 'live'],
    jq: `.providers[] | select(.state != "ok") | {id, state}`,
  },
  {
    group: 'status', path: 'api/v1/status/live.json', schema: 'live', updated: U.live, live: true,
    en: 'Fresher current state, read by the web server from each official status page every 1 to 5 minutes. Not part of the build; fall back to status.json when it is missing or older than 10 minutes.',
    zh: '更及时的当前状态，由网页服务器每 1 到 5 分钟读取官方状态页。不在构建产物里；缺失或超过 10 分钟未更新时请改用 status.json。',
    fields: ['generated_at', 'providers[].state', 'providers[].checked_at', 'providers[].incidents[]'], jq: `.providers[] | [.id, .state, .checked_at] | @tsv`,
  },
  {
    group: 'status', path: 'api/v1/status/{provider}.json', schema: 'status-provider', updated: U.status,
    example: 'api/v1/status/openai.json',
    en: 'One provider: state, daily and monthly availability for 90 days, and its incidents.',
    zh: '单个厂商：状态、近 90 天每日和每月可用率、故障记录。',
    fields: ['provider', 'daily[]', 'monthly[]', 'incidents[]'], jq: `.daily[-7:][] | [.date, .availability] | @tsv`,
  },
  {
    group: 'status', path: 'api/v1/incidents/recent.json', schema: 'incidents', updated: U.status,
    en: 'Every incident of the last 30 days, all providers, newest first.',
    zh: '近 30 天全部厂商的故障，按时间倒序。',
    fields: ['incidents[].provider', 'incidents[].title', 'incidents[].severity', 'incidents[].started_at', 'incidents[].resolved_at', 'incidents[].api', 'incidents[].url'],
    jq: `.incidents[] | select(.severity=="major" or .severity=="critical") | [.provider, .started_at, .title] | @tsv`,
  },
  {
    group: 'news', path: 'api/v1/changes.json', schema: 'news', updated: U.news,
    en: 'Change log, newest first: models added and removed, price changes with old and new values, announced prices, plan changes, major API incidents opened and resolved, and new models spotted (status confirmed or unconfirmed).',
    zh: '变动记录，按时间倒序：模型新增和下架、调价（含旧价和新价）、预告调价、套餐变动、重大 API 故障的开始和恢复，以及发现的新模型（status 为 confirmed 或 unconfirmed）。',
    fields: ['items[].id', 'items[].type', 'items[].title', 'items[].title_zh', 'items[].summary', 'items[].provider', 'items[].published_at', 'items[].source_url', 'items[].status', 'items[].metrics'],
    jq: `.items[] | select(.published_at > "2026-12-01") | [.published_at, .type, .title] | @tsv`,
  },
  {
    group: 'news', path: 'api/v1/changes/{month}.json', schema: 'news', updated: U.news,
    example: 'api/v1/changes/2026-12.json',
    en: 'The change log of one month (YYYY-MM, UTC), for incremental reading.', zh: '某个月（YYYY-MM，UTC）的变动，便于增量读取。',
    fields: ['items[]'], jq: `.items | length`,
  },
  {
    group: 'news', path: 'api/v1/changes/type/{type}.json', schema: 'news', updated: U.news,
    example: 'api/v1/changes/type/price-change.json',
    values: ['new-model', 'price-change', 'upcoming-price', 'removed', 'deprecation', 'platform-listing', 'plan-change', 'incident-opened', 'incident-resolved'],
    en: 'The change log of one type.', zh: '某一类变动。', fields: ['items[]'], jq: `.items[0]`,
  },
  {
    group: 'news', path: 'api/v1/news.json', schema: 'news', updated: U.news,
    en: 'Everything on the Latest page: the change log plus official release notes and blog posts, popular community posts (Hacker News, V2EX, Juejin, DEV Community), open-source releases, AI media and research blogs, and livestreams. Same item fields as changes.json.',
    zh: '“最新动态”页的全部内容：变动记录，加上官方发布说明和博客、社区热帖（Hacker News、V2EX、掘金、DEV 社区）、开源发布、AI 媒体和研究博客、直播与发布会。字段同 changes.json。',
    fields: ['items[].type', 'items[].status', 'items[].links[]'], jq: `.items[] | select(.type=="release-note") | [.provider, .title] | @tsv`,
  },
  {
    group: 'news', path: 'api/v1/news/type/{type}.json', schema: 'news', updated: U.news,
    example: 'api/v1/news/type/release-note.json', values: ['new-model', 'release-note', 'discussion', 'event', '…'],
    en: 'News items of one type.', zh: '某一类动态。', fields: ['items[]'], jq: `.items[:3]`,
  },
  {
    group: 'news', path: 'api/v1/news/live.json', schema: 'live', updated: U.live, live: true,
    en: 'New-model signals, posts and event checks found by the web server in the last 7 days, read every 5 to 30 minutes. Not part of the build; the GitHub copy in news.json follows within 15 minutes.',
    zh: '网页服务器近 7 天发现的新模型线索、官方文章和活动检查，每 5 到 30 分钟读取。不在构建产物里；news.json 会在 15 分钟内跟上。',
    fields: ['models[].name', 'models[].status', 'models[].sources[]', 'posts[]', 'events[]'], jq: `.models[] | [.status, .name] | @tsv`,
  },
  {
    group: 'events', path: 'api/v1/events.json', schema: 'events', updated: U.daily,
    en: 'Livestreams, keynotes and launch events from official event pages: start and end (UTC), the organiser\'s time zone, official watch page, replay, and an official embed id where one exists.',
    zh: '来自官方活动页的直播、主题演讲和发布会：开始和结束时间（UTC）、主办方时区、官方观看页、回放，以及官方嵌入播放器的视频 id（如有）。',
    fields: ['events[].title', 'events[].starts_at', 'events[].ends_at', 'events[].date_only', 'events[].state', 'events[].watch_url', 'events[].embed'],
    jq: `.events[] | select(.state != "ended") | [.starts_at, .title] | @tsv`,
  },
  {
    group: 'events', path: 'api/v1/events.ics', type: 'text/calendar', updated: U.daily,
    en: 'The same events as an iCalendar feed: subscribe in any calendar app.', zh: '同样的活动，iCalendar 格式，可在日历应用中订阅。', fields: [],
  },
  {
    group: 'plans', path: 'api/v1/plans.json', schema: 'plans', updated: U.daily,
    en: 'AI subscription plans, one compact record each: monthly and annual list price, currency and USD equivalent. Usage limits and models are in /plans/v1/plans.json.',
    zh: 'AI 会员套餐，每个一条精简记录：月付和年付标价、币种和美元折算。用量限制和可用模型见 /plans/v1/plans.json。',
    fields: ['key', 'vendor', 'product_name', 'plan_name', 'currency', 'monthly', 'annual', 'monthly_usd_equiv', 'source'],
    jq: `.plans[] | select(.monthly_usd_equiv >= 15 and .monthly_usd_equiv <= 25) | [.product_name, .plan_name, .monthly, .currency] | @tsv`,
  },
  {
    group: 'rankings', path: 'api/v1/rankings.json', schema: null, updated: U.daily, optional: true,
    en: 'Model rankings (strongest models, and capability against price), re-exported from the rankings data; its schema is linked here.',
    zh: '模型排行（最强模型、能力与价格对比），转自排行数据，字段见此处链接的 schema。',
    fields: [], jq: `keys`,
  },
  {
    group: 'meta', path: 'api/v1/index.json', schema: 'index', updated: U.daily,
    en: 'This list of endpoints, machine-readable.', zh: '本接口列表的机器可读版本。', fields: ['endpoints[].path', 'endpoints[].description', 'endpoints[].schema'], jq: `.endpoints[].path`,
  },
  {
    group: 'meta', path: 'api/v1/openapi.json', type: 'application/json', updated: U.daily,
    en: 'OpenAPI 3.1 description of every endpoint (all are GET requests for static files).', zh: '全部接口的 OpenAPI 3.1 描述（都是静态文件的 GET 请求）。', fields: [], jq: `.paths | keys | length`,
  },
  {
    group: 'meta', path: 'api/v1/sources.json', schema: 'sources', updated: U.daily,
    en: 'Every source read for status, new models and posts, how it is classed (official, catalogue, forum) and how often it is read.',
    zh: '读取的全部来源（状态页、新模型和文章），分类（官方、聚合站、论坛）以及读取频率。',
    fields: ['signals[].id', 'signals[].class', 'signals[].url', 'signals[].every', 'status[].status_page', 'status[].every'],
    jq: `.signals[] | [.class, .every, .url] | @tsv`,
  },
];

export const FEEDS = [
  ['all', 'Everything except unconfirmed signals', '全部（不含待确认线索）', (i) => i.status !== 'unconfirmed'],
  ['new-models', 'New models (confirmed)', '新模型（已确认）', (i) => i.type === 'new-model' && i.status === 'confirmed'],
  ['unconfirmed', 'New models seen only on catalogues or forums', '待确认的新模型线索', (i) => i.status === 'unconfirmed'],
  ['price-changes', 'Makers\' price changes, announced prices, removals', '厂商调价、预告调价、下架', (i) => ['price-change', 'upcoming-price', 'removed', 'deprecation'].includes(i.type) && i.metrics?.scope !== 'platform'],
  ['platforms', 'Cloud and router listings and prices', '云平台和路由商的上架与价格', (i) => i.metrics?.scope === 'platform'],
  ['incidents', 'Major API incidents opened and resolved', '重大 API 故障的开始与恢复', (i) => i.type === 'incident-opened' || i.type === 'incident-resolved'],
  ['plans', 'Subscription plan changes', '会员套餐变动', (i) => i.type === 'plan-change'],
  ['release-notes', 'Official release notes and blog posts', '官方发布说明与博客', (i) => i.type === 'release-note'],
  ['events', 'Livestreams and events', '直播与发布会', (i) => i.type === 'event'],
];
