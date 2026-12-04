// Home page, the site-wide theme and the one navigation bar shared by every page of the site.
// Links between pages are relative, so the site works at any base path or domain.
import { flagships, priceOf, money } from '../prices/site/src/lib/metrics.js';
import { paletteCss } from './ui.mjs';

export const BASE_URL = (process.env.BASE_URL || 'https://loop.firmiana.si/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/loop';

export const SECTIONS = [
  {
    id: 'prices',
    liveFx: true,
    en: { name: 'API prices', line: 'Official per-token prices of LLM APIs, with a source link for every price.' },
    zh: { name: 'API 价格', line: '各家大模型 API 的官方价格，每个价格都附官网来源。' },
    data: [['v1/models.json', 'JSON'], ['v1/models.csv', 'CSV'], ['v1/models.schema.json', 'Schema'], ['v1/offers.json', 'JSON · cloud and router prices'], ['v1/offers.csv', 'CSV · offers'], ['v1/offers.schema.json', 'Schema · offers'], ['v1/models-dev.json', 'JSON · models.dev format'], ['v1/history.json', 'JSON · price history'], ['v1/history.csv', 'CSV · price history'], ['v1/history.schema.json', 'Schema · history'], ['v1/media.json', 'JSON · image, video, audio'], ['v1/media.csv', 'CSV · media'], ['v1/media.schema.json', 'Schema · media'], ['v1/free.json', 'JSON · free tiers'], ['v1/free.schema.json', 'Schema · free'], ['v1/free-router.json', 'JSON · free APIs for one-key routing'], ['v1/free-router.schema.json', 'Schema · free router'], ['v1/rankings.json', 'JSON · rankings'], ['v1/rankings.schema.json', 'Schema · rankings']],
  },
  {
    id: 'plans',
    liveFx: true,
    en: { name: 'AI plans', line: 'Prices, models and usage limits of consumer AI subscriptions.' },
    zh: { name: '会员套餐', line: '各家 AI 会员套餐的价格、可用模型和用量限制。' },
    data: [['v1/plans.json', 'JSON'], ['v1/plans.csv', 'CSV'], ['v1/plans.schema.json', 'Schema']],
  },
  {
    id: 'status',
    liveFx: false,
    en: { name: 'API status', line: 'Incidents and uptime of LLM APIs, from official status pages only.' },
    zh: { name: '服务状态', line: '各家大模型 API 的事故和可用率，只取官方状态页。' },
    data: [['v1/incidents.json', 'JSON'], ['v1/incidents.csv', 'CSV'], ['v1/daily.csv', 'CSV · daily'], ['v1/monthly.csv', 'CSV · monthly'], ['v1/incidents.schema.json', 'Schema']],
  },
  {
    id: 'papers',
    more: true,
    liveFx: false,
    en: { name: 'Papers', line: 'Top papers of the day on Hugging Face, and new arXiv papers in AI.' },
    zh: { name: '论文', line: 'Hugging Face 每日热门论文，和 arXiv 上 AI 方向的新论文。' },
    data: [['v1/papers.json', 'JSON'], ['v1/hf-daily.csv', 'CSV · Daily Papers'], ['v1/arxiv.csv', 'CSV · arXiv'], ['v1/papers.schema.json', 'Schema']],
  },
  {
    id: 'deprecations',
    more: true,
    liveFx: false,
    en: { name: 'Deprecations', line: 'When each LLM API model shuts down and what to move to, from official deprecation pages.' },
    zh: { name: '停用日历', line: '各家大模型 API 的下线日期和替代模型，只取官方停用公告。' },
    data: [['v1/deprecations.json', 'JSON'], ['v1/deprecations.csv', 'CSV'], ['v1/deprecations.ics', 'iCalendar'], ['v1/deprecations.zh.ics', 'iCalendar · 中文'], ['v1/feed.xml', 'Atom'], ['v1/feed.zh.xml', 'Atom · 中文'], ['v1/deprecations.schema.json', 'Schema']],
  },
  {
    id: 'filings',
    more: true,
    liveFx: false,
    en: { name: 'China filings', line: 'Generative AI services filed or registered with the Cyberspace Administration of China.' },
    zh: { name: '备案清单', line: '国家网信办公布的生成式人工智能服务备案和登记信息。' },
    data: [['v1/filings.json', 'JSON'], ['v1/filings.csv', 'CSV'], ['v1/filings.schema.json', 'Schema']],
  },
  {
    id: 'policy',
    more: true,
    liveFx: false,
    en: { name: 'AI policy', line: 'AI laws, rules and official actions in China, the EU and the US, from official sources.' },
    zh: { name: '政策法规', line: '中国、欧盟、美国的人工智能法规和监管动态，只收官方来源。' },
    data: [['v1/policy.json', 'JSON'], ['v1/policy.csv', 'CSV'], ['v1/policy.schema.json', 'Schema']],
  },
  {
    // Builds its events from news/v1/changes.json, so it runs after news (late 1) and before api (late 2).
    id: 'push',
    late: 1.5,
    more: true,
    liveFx: false,
    en: { name: 'Push', line: 'New models, price changes, retirements and major outages, sent to your group or channel.' },
    zh: { name: '订阅推送', line: '上新、调价、下架和重大故障，推到你的群和频道。' },
    data: [['v1/events.json', 'JSON · changes'], ['v1/events.xml', 'Atom'], ['v1/events.schema.json', 'Schema']],
  },
  {
    id: 'opensource',
    more: true,
    liveFx: false,
    en: { name: 'Open source', line: 'AI repositories gaining the most GitHub stars, and new models on Hugging Face and Ollama.' },
    zh: { name: '开源动态', line: 'GitHub 涨星最快的 AI 仓库，Hugging Face 和 Ollama 的新模型。' },
    data: [['v1/opensource.json', 'JSON'], ['v1/github-stars.csv', 'CSV · GitHub'], ['v1/opensource.schema.json', 'Schema']],
  },
  {
    id: 'capabilities',
    more: true,
    liveFx: false,
    en: { name: 'Capabilities', line: 'What each LLM API supports, how it treats your data, and its rate limits. Official docs only.' },
    zh: { name: '能力与限制', line: '各家模型和 API 支持什么、怎么对待数据、速率限制多少。只收官方文档。' },
    data: [['v1/capabilities.json', 'JSON'], ['v1/models.csv', 'CSV · models'], ['v1/rate-limits.csv', 'CSV · rate limits'], ['v1/capabilities.schema.json', 'Schema']],
  },
  {
    // The Latest page: change log, new models, official posts, livestreams. No home card (the home page has its own
    // latest block). Built after the data sections because it reads their output.
    id: 'news',
    liveFx: false,
    card: false,
    late: 1,
    en: { name: 'Latest', short: 'Latest', line: 'New models, price changes, major incidents, official release notes and livestreams.' },
    zh: { name: '最新动态', short: '动态', line: '新模型、调价、重大故障、官方发布和直播。' },
    data: [['v1/news.json', 'JSON'], ['v1/news.schema.json', 'Schema'], ['v1/changes.json', 'JSON · changes'], ['v1/events.json', 'JSON · dated events'], ['v1/events.schema.json', 'Schema · events'], ['v1/events.ics', 'iCalendar'], ['v1/sources.json', 'JSON · sources read'], ['v1/sources.schema.json', 'Schema · sources']],
  },
  {
    // API documentation and the re-exported static API under /api/v1/. Built last.
    id: 'api',
    liveFx: false,
    card: false,
    late: 2,
    en: { name: 'API', short: 'API', line: 'The open API: every dataset as static JSON, feeds and a calendar. No key.' },
    zh: { name: '开放接口', short: '接口', line: '开放接口：全部数据的静态 JSON、订阅源和日历，无需密钥。' },
    data: [['v1/index.json', 'JSON · endpoints'], ['v1/openapi.json', 'OpenAPI'], ['v1/feeds/all.atom', 'Atom']],
  },
];
SECTIONS[0].en.short = 'Prices';
SECTIONS[0].zh.short = '价格';
SECTIONS[1].en.short = 'Plans';
SECTIONS[1].zh.short = '套餐';
SECTIONS[2].en.short = 'Status';
SECTIONS[2].zh.short = '状态';

const T = {
  en: {
    lang: 'en',
    title: 'Home · Loop',
    brand: 'Loop',
    h1: 'Loop',
    lede: 'Official LLM API prices, consumer AI plans, and API incidents and uptime. Official sources only, all open data.',
    other: '中文',
    otherShort: '中',
    theme: 'Switch light or dark theme',
    now: 'Last 24 hours',
    calm: 'No provider reported an incident.',
    hot: (n) => (n === 1 ? '1 provider reported incidents' : `${n} providers reported incidents`),
    ongoing: 'ongoing',
    cheapest: 'Cheapest main models, blended per 1M tokens',
    tier: (n) => `${n} plans around $20 a month`,
    topPapers: (d) => `Most upvoted papers · ${d}`,
    risingToday: 'Most stars gained today',
    newRepos: 'New AI repositories this month, by stars',
    dataPolicy: 'API data policy, from official terms',
    zdrLabel: 'Zero data retention available',
    trainLabel: 'Trains on API data by default',
    open: 'Open',
    stats: {
      prices: (d) => `${d.providers.length} providers · ${d.models.length} models`,
      plans: (d) => `${d.vendors.length} vendors · ${d.plans.length} plans`,
      status: (d) => `${d.providers.filter((p) => p.status_page).length} status pages · every 5 min`,
      papers: (d) => `${d.hf_daily[0]?.papers.length ?? 0} on Daily Papers · ${d.arxiv.papers.length} new on arXiv`,
      deprecations: (d) => `${d.records.filter((r) => r.status === 'upcoming' && r.kind === 'model').length} upcoming · ${d.vendors.length} vendors`,
      push: (d) => `${d.events.filter((e) => e.phase !== 'resolved').length} events in 30 days · Feishu, DingTalk, WeCom, Telegram, Discord, webhook`,
      opensource: (d) => `${d.github.repos.length} repositories · ${d.huggingface.new.length} new HF models`,
      capabilities: (d) => `${d.providers.length} providers · ${d.providers.reduce((n, p) => n + p.models.length, 0)} models`,
      filings: (d) => `${d.totals.filing} filed · ${d.totals.registration} registered`,
      policy: (d) => `${d.items.length} items · China, EU, US`,
    },
    soon: 'Next shutdowns',
    moreH: 'More data',
    uptimeH: 'Lowest availability, last 90 days',
    bigPrices: (d) => (d ? `models from ${d.providers.length} providers, official prices` : ''),
    bigStatus: (n) => (n ? (n === 1 ? 'provider reported incidents in 24 h' : 'providers reported incidents in 24 h') : 'providers with incidents in 24 h'),
    bigPlans: (n) => `a month: ${n} plans around this price`,
    inDays: (n) => (n === 0 ? 'today' : `${n} d`),
    data: 'Data URLs: JSON and CSV',
    updated: 'Updated',
    license: 'Code MIT · Data CC BY 4.0',
    desc: 'Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Free JSON and CSV.',
    say: 'Stay in the loop.',
    plate: 'Plate I',
    plateCap: 'The observatory. One turn of the dome, and it is morning.',
    plateAlt: 'Copperplate engraving of a domed observatory on a hill at dawn',
  },
  zh: {
    lang: 'zh-CN',
    title: '首页 · Loop',
    brand: 'Loop',
    h1: 'Loop',
    lede: '大模型 API 官方价格、AI 会员套餐、API 故障与可用率。只收官方来源，数据全部开放。',
    other: 'English',
    otherShort: 'EN',
    theme: '切换浅色或深色',
    now: '过去 24 小时',
    calm: '各家官方都没有报告事故。',
    hot: (n) => `${n} 家报告了事故`,
    ongoing: '进行中',
    cheapest: '最便宜的主力模型，每百万 token 综合价',
    tier: (n) => `月付 20 美元左右的套餐 ${n} 个`,
    topPapers: (d) => `点赞最多的论文 · ${d}`,
    risingToday: '今天涨星最多',
    newRepos: '本月新建的 AI 仓库，按星数',
    dataPolicy: 'API 数据政策，来自官方条款',
    zdrLabel: '提供零数据保留（ZDR）',
    trainLabel: '默认拿 API 数据训练',
    open: '打开',
    stats: {
      prices: (d) => `${d.providers.length} 家厂商 · ${d.models.length} 个模型`,
      plans: (d) => `${d.vendors.length} 家厂商 · ${d.plans.length} 个套餐`,
      status: (d) => `${d.providers.filter((p) => p.status_page).length} 个官方状态页 · 每 5 分钟更新`,
      papers: (d) => `每日论文 ${d.hf_daily[0]?.papers.length ?? 0} 篇 · arXiv 新论文 ${d.arxiv.papers.length} 篇`,
      deprecations: (d) => `${d.records.filter((r) => r.status === 'upcoming' && r.kind === 'model').length} 项即将停用 · ${d.vendors.length} 家厂商`,
      push: (d) => `近 30 天 ${d.events.filter((e) => e.phase !== 'resolved').length} 条 · 飞书、钉钉、企业微信、Telegram、Discord、Webhook`,
      opensource: (d) => `${d.github.repos.length} 个仓库 · ${d.huggingface.new.length} 个 HF 新模型`,
      capabilities: (d) => `${d.providers.length} 家厂商 · ${d.providers.reduce((n, p) => n + p.models.length, 0)} 个模型`,
      filings: (d) => `备案 ${d.totals.filing} 款 · 登记 ${d.totals.registration} 款`,
      policy: (d) => `${d.items.length} 条 · 中国、欧盟、美国`,
    },
    soon: '最近要停用的模型',
    moreH: '更多数据',
    uptimeH: '近 90 天可用率最低的几家',
    bigPrices: (d) => (d ? `个模型，${d.providers.length} 家厂商的官方价` : ''),
    bigStatus: (n) => (n ? '家近 24 小时报告了故障' : '家近 24 小时有故障'),
    bigPlans: (n) => `一个月，这个价位有 ${n} 个套餐`,
    inDays: (n) => (n === 0 ? '今天' : `${n} 天`),
    data: '数据地址：JSON 和 CSV',
    updated: '更新于',
    license: '代码 MIT · 数据 CC BY 4.0',
    desc: '大模型 API 官方价格、AI 会员套餐价格和用量、各家 API 的官方故障记录与可用率。可下载 JSON 和 CSV。',
    say: 'Stay in the loop.',
    plate: '图版 I',
    plateCap: '观象台。穹顶转一圈，天就亮了。',
    plateAlt: '铜版画：黎明时山上的圆顶观象台',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Relative link from a page (lang, section or null for home) to another page.
export function rel(fromLang, fromSection, toLang, toSection) {
  const up = '../'.repeat((fromSection ? 1 : 0) + (fromLang === 'zh' ? 1 : 0));
  const path = `${toSection ? toSection + '/' : ''}${toLang === 'zh' ? 'zh/' : ''}`;
  return up + path || './';
}
// Prefix from a page to the site root (for shared assets).
export const rootOf = (lang, section) => '../'.repeat((section ? 1 : 0) + (lang === 'zh' ? 1 : 0));

// Engraved plates (scripts/assets/plates/*.webp, alpha masks tinted with the ink colour) for pages that have one.
// A page without an entry simply shows none; adding an entry is all it takes when a new plate arrives.
export const PLATES = { prices: 'scale', calc: 'scale', plans: 'keys', status: 'light', papers: 'books' };

// ---------------------------------------------------------------- theme
// One palette for the whole site: warm paper and ink, after the owner's own site; a soft charcoal night theme.
// Light is the default; the reader's system setting is followed and can be overridden by the switch in the bar.
// The palette lives in scripts/ui/tokens.json (color.light / color.dark), shared with the control kit (scripts/ui.mjs).
const LIGHT = paletteCss('light');
const DARK = paletteCss('dark');

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .22 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const THEME_CSS = (root) => `@font-face{font-family:"EB Garamond";src:url("${root}_shared/eb-garamond.woff2") format("woff2-variations");font-weight:400 800;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"EB Garamond";font-style:italic;src:url("${root}_shared/eb-garamond-italic.woff2") format("woff2-variations");font-weight:400 800;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Source Serif 4";src:url("${root}_shared/source-serif-4.woff2") format("woff2-variations");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Instrument Serif";src:url("${root}_shared/instrument-serif-regular.woff2") format("woff2");font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Instrument Serif";font-style:italic;src:url("${root}_shared/instrument-serif-italic.woff2") format("woff2");font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Geist";src:url("${root}_shared/geist.woff2") format("woff2-variations");font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Geist Mono";src:url("${root}_shared/geist-mono.woff2") format("woff2-variations");font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
:root{${LIGHT};--aa-serif:"EB Garamond","Source Serif 4","Songti SC","STSong","Noto Serif SC","Source Han Serif SC","Noto Serif CJK SC","SimSun",Georgia,serif;--aa-disp:"Instrument Serif","Songti SC","STSong","Noto Serif SC","Source Han Serif SC","Noto Serif CJK SC","SimSun",Georgia,serif;--aa-sans:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",Roboto,sans-serif;--aa-mono:"DM Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--aa-ease:cubic-bezier(.22,1,.36,1);--aa-ease-io:cubic-bezier(.65,0,.35,1);--aa-maxw:1200px;--aa-gutter:clamp(16px,4vw,40px);--aa-bar-h:56px;scroll-padding-top:calc(var(--aa-bar-h) + 12px)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${DARK}}}
:root[data-theme=dark]{${DARK}}
html{background:var(--aa-bg)}
body{background:transparent!important}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:${GRAIN};opacity:var(--aa-grain-o)}
.aa-mist{position:fixed;z-index:-2;inset:-20vh 0 auto;height:90vh;pointer-events:none;background:radial-gradient(40% 45% at 22% 40%,var(--aa-mist),transparent 70%),radial-gradient(35% 40% at 78% 30%,var(--aa-mist-2),transparent 70%),radial-gradient(30% 35% at 55% 70%,var(--aa-mist),transparent 70%);animation:aa-drift 38s var(--aa-ease-io) infinite alternate;will-change:transform}
@keyframes aa-drift{from{transform:translate3d(-4vw,0,0) scale(1)}to{transform:translate3d(5vw,3vh,0) scale(1.08)}}
h1{text-shadow:1.5px 1px 0 color-mix(in srgb,var(--aa-s-b) 38%,transparent)}
.aa-vig{position:absolute;z-index:-1;pointer-events:none;top:calc(var(--aa-bar-h) + 58px);right:max(var(--aa-gutter),calc((100% - var(--aa-maxw)) / 2));width:140px;height:100px;background:var(--aa-ink);-webkit-mask:var(--v) right center/contain no-repeat;mask:var(--v) right center/contain no-repeat;opacity:.38}
@media (max-width:900px){.aa-vig{display:none}}
::selection{background:color-mix(in srgb,var(--aa-s-a) 22%,transparent);color:var(--aa-ink)}
html{scrollbar-color:var(--aa-rule-2) transparent;accent-color:var(--aa-ink);caret-color:var(--aa-ink)}
.aa-bar{position:sticky;top:0;z-index:60;background:var(--aa-bg);font:14px/1 var(--aa-sans);view-transition-name:aa-bar;transition:box-shadow .3s var(--aa-ease)}
.aa-bar.is-scrolled{box-shadow:0 1px 0 var(--aa-rule),0 8px 24px -20px rgb(40 30 15 / 35%)}
.aa-bar__in{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto;height:var(--aa-bar-h);display:flex;align-items:center;gap:6px}
.aa-bar a,.aa-bar button{color:var(--aa-ink-2);text-decoration:none;white-space:nowrap;background:none;border:0;font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 10px;border-radius:999px;transition:color .2s var(--aa-ease),background-color .2s var(--aa-ease)}
.aa-bar a:hover,.aa-bar button:hover{color:var(--aa-ink)}
.aa-bar a.aa-brand{color:var(--aa-ink);font:600 19px/1 var(--aa-serif);letter-spacing:-.01em;padding-left:0;margin-right:18px;gap:9px}
.aa-brand svg{flex:none}
/* logo slot: replace .aa-logo's contents when the logo is final */.aa-logo{flex:none;width:17px;height:17px;border:1.4px solid currentColor;border-radius:50%;display:inline-block}
.aa-nav{position:relative;display:flex;align-items:center;height:100%}
.aa-nav a{height:100%;border-radius:0;padding:0 12px}
.aa-nav a[aria-current]{color:var(--aa-ink);font-weight:600}.aa-more{position:relative;height:100%;display:flex;align-items:center}.aa-more>summary{list-style:none;cursor:pointer;color:var(--aa-ink-2);padding:0 12px;height:100%;display:flex;align-items:center;gap:4px;white-space:nowrap}.aa-more>summary::-webkit-details-marker{display:none}.aa-more>summary::after{content:'';width:5px;height:5px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .2s var(--aa-ease)}.aa-more[open]>summary::after{transform:translateY(1px) rotate(225deg)}.aa-more>summary:hover,.aa-more>summary[aria-current]{color:var(--aa-ink)}.aa-more>summary[aria-current]{font-weight:600}.aa-more__menu{position:absolute;top:calc(100% - 6px);left:0;min-width:180px;display:grid;padding:6px;background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:12px;box-shadow:var(--aa-shadow);z-index:70}.aa-more__menu a{height:38px!important;padding:0 12px!important;border-radius:8px!important;justify-content:flex-start}.aa-more__menu a:hover{background:var(--aa-hover)}.aa-more__menu a[aria-current]{color:var(--aa-ink);font-weight:600}@media (prefers-reduced-motion:reduce){.aa-more>summary::after{transition:none}}
.aa-ind{position:absolute;left:0;bottom:10px;height:2px;width:0;border-radius:2px;background:var(--aa-ink);view-transition-name:aa-ind;pointer-events:none;transition:transform .45s var(--aa-ease),width .45s var(--aa-ease),opacity .2s}
.aa-sp{flex:1}
.aa-side{display:flex;align-items:center;gap:2px}
.aa-side a:hover,.aa-side button:hover{background:var(--aa-hover)}
.aa-bar a.aa-con{height:32px;margin-right:6px;padding:0 13px;border:1px solid var(--aa-rule-2);border-radius:999px;color:var(--aa-ink);font-weight:500}
@media (max-width:430px){.aa-bar a.aa-con{padding:0 7px;margin-right:0;height:28px;font-size:12.5px}.aa-bar a.lang,.aa-bar .aa-theme{padding:0 5px}.aa-nav a{padding:0 5px!important}.aa-more>summary{padding:0 5px}}
/* Narrow screens: the console link moves to the top of "More" so the bar fits. */
.aa-more__menu a.aa-con-m{display:none!important}
@media (max-width:520px){.aa-bar a.aa-con{display:none}.aa-more__menu a.aa-con-m{display:flex!important}}
@media (max-width:380px){.aa-bar .aa-nav a,.aa-bar .aa-more>summary{padding:0 4px!important;font-size:12.5px}.aa-bar a.lang,.aa-bar button.aa-theme{padding:0 4px}.aa-bar .aa-bar__in{gap:0}}
.aa-bar a.aa-con[aria-current]{background:var(--aa-ink);border-color:var(--aa-ink);color:var(--aa-card)}
.aa-ico{width:16px;height:16px;flex:none}
.aa-theme .aa-sun{display:none}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .aa-theme .aa-sun{display:block}:root:not([data-theme=light]) .aa-theme .aa-moon{display:none}}
:root[data-theme=dark] .aa-theme .aa-sun{display:block}:root[data-theme=dark] .aa-theme .aa-moon{display:none}
.aa-short{display:none}
@media (max-width:720px){.aa-bar a.aa-brand{margin-right:2px}.aa-brand span,.aa-gh span,.aa-long{display:none}.aa-short{display:inline}.aa-nav a{padding:0 8px;font-size:13.5px}.aa-bar a,.aa-bar button{padding:0 7px}.aa-bar__in{gap:2px}.aa-sp{display:none}.aa-more>summary{padding:0 8px;font-size:13.5px}.aa-more__menu{left:auto;right:-40px}}@media (max-width:430px){.aa-gh{display:none!important}.aa-nav a{padding:0 6px!important}.aa-more>summary{padding:0 6px}.aa-bar a.aa-brand{margin-right:0}}
@view-transition{navigation:auto}
::view-transition-old(root){animation:aa-vt-out .22s var(--aa-ease-io) both}
::view-transition-new(root){animation:aa-vt-in .5s var(--aa-ease) both}
::view-transition-group(aa-ind){animation-duration:.5s;animation-timing-function:var(--aa-ease)}
@keyframes aa-vt-out{to{opacity:0;transform:translateY(-6px)}}
@keyframes aa-vt-in{from{opacity:0;transform:translateY(14px)}}
.aa-tick{position:relative;z-index:50;padding:8px 0 0;overflow:hidden;transition:opacity .26s var(--aa-ease),transform .26s var(--aa-ease)}
.aa-tick.is-closing{opacity:0;transform:translateY(-6px)}
.aa-tick__in{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto;display:flex;align-items:center;gap:4px;height:36px;padding:0 4px 0 4px;border-radius:999px;border:1px solid var(--aa-rule);background:color-mix(in srgb,var(--aa-card) 72%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font:13px/1 var(--aa-sans);box-shadow:0 1px 2px rgb(60 45 25 / 4%)}
.aa-tick__lab{flex:none;height:28px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;background:var(--aa-ink);color:var(--aa-bg);font-weight:600;text-decoration:none;letter-spacing:.02em}
.aa-tick.has-live .aa-tick__lab{background:var(--aa-st3);color:#fff}
.aa-tick__vp{position:relative;flex:1;min-width:0;overflow:hidden;height:100%;-webkit-mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent)}
.aa-tick__track{display:flex;width:max-content;height:100%;animation:aa-tick var(--aa-tick-dur,60s) linear infinite}
.aa-tick__run{display:flex;align-items:center;height:100%;padding-right:28px;flex:none}
.aa-tick:hover .aa-tick__track,.aa-tick:focus-within .aa-tick__track{animation-play-state:paused}
@keyframes aa-tick{to{transform:translate3d(-50%,0,0)}}
.aa-tick.is-short .aa-tick__track{animation:none}.aa-tick.is-short .aa-tick__run[aria-hidden]{display:none}
.aa-tick__it{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 10px;border-radius:999px;color:var(--aa-ink);text-decoration:none;white-space:nowrap;transition:background-color .2s var(--aa-ease)}
.aa-tick__it:hover{background:var(--aa-hover)}
.aa-tick__it b{font-weight:600;font-size:12px;color:var(--aa-ink-3)}
.aa-tick__it.is-hot b{color:var(--aa-st2)}
.aa-tick__it i{font-style:normal;font-size:11.5px;font-weight:600;padding:2px 6px;border-radius:999px;background:var(--aa-warn-bg);color:var(--aa-warn-ink)}
.aa-tick__it time{font-size:12px;color:var(--aa-ink-3);font-variant-numeric:tabular-nums}
.aa-tick__it.is-live{background:color-mix(in srgb,var(--aa-st3) 12%,transparent)}
.aa-tick__it.is-live b{color:var(--aa-st3)}.aa-tick__it.is-live b::before{content:"";display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--aa-st3);vertical-align:1px;animation:aa-blink 1.6s ease-in-out infinite}
@keyframes aa-blink{50%{opacity:.2}}
.aa-tick__sep{flex:none;width:4px;height:4px;border-radius:50%;background:var(--aa-rule-2);margin:0 6px}
.aa-tick__x{flex:none;width:28px;height:28px;display:inline-grid;place-items:center;border:0;border-radius:50%;background:none;color:var(--aa-ink-3);cursor:pointer}
.aa-tick__x:hover{background:var(--aa-hover);color:var(--aa-ink)}
.aa-player{width:min(960px,100vw - 24px);max-height:calc(100vh - 24px);padding:0;border:1px solid var(--aa-rule);border-radius:16px;background:var(--aa-card);color:var(--aa-ink);box-shadow:0 30px 80px -30px rgb(0 0 0 / 45%)}
.aa-player::backdrop{background:rgb(30 25 18 / 55%)}
.aa-player__bar,.aa-player__foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;font:14px var(--aa-sans)}
.aa-player__bar b{font:600 16px/1.3 var(--aa-serif)}
.aa-player__x{border:1px solid var(--aa-rule);background:none;color:var(--aa-ink-2);border-radius:999px;height:30px;padding:0 12px;cursor:pointer;font:inherit}
.aa-player__box{aspect-ratio:16/9;background:#14110d;display:grid;place-items:center}
.aa-player__box iframe{width:100%;height:100%;border:0;display:block}
.aa-player__face{display:flex;flex-direction:column;align-items:center;gap:10px;color:#ede6da;text-align:center;padding:16px}
.aa-player__face p{margin:0;font-size:12.5px;opacity:.7}
.aa-player__go{display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 20px;border-radius:999px;border:1px solid rgb(255 255 255 / 35%);background:rgb(255 255 255 / 8%);color:#fff;font:600 15px var(--aa-sans);cursor:pointer}
.aa-player__go:hover{background:rgb(255 255 255 / 16%)}
.aa-player__foot a{color:var(--aa-ink-2)}
.aa-live-line{margin:0 0 12px;font:13px/1.5 var(--aa-sans);color:var(--aa-ink-2)}
.aa-live-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px;vertical-align:1px;background:var(--aa-ink-3)}.aa-live-dot.ok{background:var(--aa-ok)}.aa-live-dot.deg{background:var(--aa-st1)}.aa-live-dot.out{background:var(--aa-st3)}
@media (max-width:480px){.aa-bar__in{gap:2px}.aa-nav a,.aa-more>summary{padding:0 5px!important;font-size:13px}.aa-gh{display:none!important}.aa-tick__in{height:34px}.aa-tick__lab{padding:0 10px}}
@media (prefers-reduced-motion:reduce){.aa-mist{animation:none}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}.aa-ind{transition:none}
.aa-tick__track{animation:none!important}.aa-tick__vp{overflow-x:auto;scrollbar-width:none}.aa-tick__run[aria-hidden]{display:none}.aa-tick__it.is-live b::before{animation:none}.aa-tick{transition:none}}`;

// Runs in <head>: the stored theme applies before the first paint.
// Icons and the share card, the same on every page.
export const HEAD_ICONS = (root) => `<link rel="icon" href="${root}_shared/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="${root}_shared/favicon-32.png" sizes="32x32" type="image/png">\n<link rel="apple-touch-icon" href="${root}_shared/apple-touch-icon.png">\n<meta property="og:image" content="${BASE_URL}_shared/og.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:site_name" content="Loop">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${BASE_URL}_shared/og.png">`;

export const THEME_HEAD_JS = `(function(){try{var t=localStorage.getItem('aa-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}})();`;

// Runs after the bar: sliding underline under the current section (follows the pointer), the scrolled hairline,
// and the theme switch.
const BAR_JS = `(function(){var b=document.querySelector('.aa-bar');if(!b)return;var n=b.querySelector('.aa-nav'),i=b.querySelector('.aa-ind');
function put(a,on){if(!a){i.style.opacity='0';return}i.style.opacity='1';i.style.width=a.offsetWidth-24+'px';i.style.transform='translateX('+(a.offsetLeft+12)+'px)'}
var cur=n.querySelector('a[aria-current]');i.style.transition='none';put(cur);i.offsetWidth;i.style.transition='';
n.addEventListener('pointerover',function(e){var a=e.target.closest('a');if(a)put(a)});n.addEventListener('pointerleave',function(){put(cur)});
addEventListener('resize',function(){put(cur)});if(document.fonts)document.fonts.ready.then(function(){i.style.transition='none';put(cur);i.offsetWidth;i.style.transition=''});
var s=function(){b.classList.toggle('is-scrolled',scrollY>4)};addEventListener('scroll',s,{passive:true});s();
var t=b.querySelector('.aa-theme');t&&t.addEventListener('click',function(){var d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches,nx=dark?'light':'dark';
var go=function(){d.dataset.theme=nx;try{localStorage.setItem('aa-theme',nx)}catch(e){}};if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(go);else go()});
b.querySelectorAll('a[data-lang]').forEach(function(a){a.addEventListener('click',function(){try{localStorage.setItem('lang',a.dataset.lang)}catch(e){}})})})();`;

// The Loop mark (「一笔结」: one line, four loops; the amber dot is where today's loop starts). Ink follows the theme.
const MARK = `<svg viewBox="0 0 64 64" width="24" height="24" aria-hidden="true"><defs><mask id="aa-mk"><rect width="64" height="64" fill="#fff"/><path d="M44.5 23.9L43.4 23.7L42.3 23.6L41.1 23.5L40 23.6L38.8 23.7L37.6 23.9L36.4 24.2L35.2 24.5L34.4 24.8" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M28 28.5L27.1 29.4L26.1 30.4L25.3 31.4L24.5 32.4L23.7 33.5L23.1 34.6L22.5 35.8L21.9 37L21.6 37.8" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M39.1 47.5L39.3 46.4L39.4 45.3L39.5 44.1L39.4 43L39.3 41.8L39.1 40.6L38.8 39.4L38.5 38.2L38.2 37.4" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M34.5 31L33.6 30.1L32.6 29.1L31.6 28.3L30.6 27.5L29.5 26.7L28.4 26.1L27.2 25.5L26 24.9L25.2 24.6" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M15.5 42.1L16.6 42.3L17.7 42.4L18.9 42.5L20 42.4L21.2 42.3L22.4 42.1L23.6 41.8L24.8 41.5L25.6 41.2" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M32 37.5L32.9 36.6L33.9 35.6L34.7 34.6L35.5 33.6L36.3 32.5L36.9 31.4L37.5 30.2L38.1 29L38.4 28.2" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M20.9 18.5L20.7 19.6L20.6 20.7L20.5 21.9L20.6 23L20.7 24.2L20.9 25.4L21.2 26.6L21.5 27.8L21.8 28.6" stroke="#000" stroke-width="7.199999999999999" fill="none"/><path d="M25.5 35L26.4 35.9L27.4 36.9L28.4 37.7L29.4 38.5L30.5 39.3L31.6 39.9L32.8 40.5L34 41.1L34.8 41.4" stroke="#000" stroke-width="7.199999999999999" fill="none"/></mask></defs><path d="M53 33L52.9 31.9L52.7 30.8L52.3 29.7L51.7 28.7L51 27.7L50.2 26.8L49.2 26L48.1 25.3L46.9 24.7L45.5 24.2L44.1 23.8L42.7 23.6L41.1 23.5L39.6 23.6L38 23.8L36.4 24.2L34.8 24.6L33.2 25.3L31.6 26.1L30.1 27L28.7 28L27.4 29.1L26.1 30.4L25 31.7L24 33.1L23.1 34.6L22.3 36.2L21.6 37.8L21.2 39.4L20.8 41L20.6 42.6L20.5 44.1L20.6 45.7L20.8 47.1L21.2 48.5L21.7 49.9L22.3 51.1L23 52.2L23.8 53.2L24.7 54L25.7 54.7L26.7 55.3L27.8 55.7L28.9 55.9L30 56L31.1 55.9L32.2 55.7L33.3 55.3L34.3 54.7L35.3 54L36.2 53.2L37 52.2L37.7 51.1L38.3 49.9L38.8 48.5L39.2 47.1L39.4 45.7L39.5 44.1L39.4 42.6L39.2 41L38.8 39.4L38.4 37.8L37.7 36.2L36.9 34.6L36 33.1L35 31.7L33.9 30.4L32.6 29.1L31.3 28L29.9 27L28.4 26.1L26.8 25.3L25.2 24.6L23.6 24.2L22 23.8L20.4 23.6L18.9 23.5L17.3 23.6L15.9 23.8L14.5 24.2L13.1 24.7L11.9 25.3L10.8 26L9.8 26.8L9 27.7L8.3 28.7L7.7 29.7L7.3 30.8L7.1 31.9L7 33L7.1 34.1L7.3 35.2L7.7 36.3L8.3 37.3L9 38.3L9.8 39.2L10.8 40L11.9 40.7L13.1 41.3L14.5 41.8L15.9 42.2L17.3 42.4L18.9 42.5L20.4 42.4L22 42.2L23.6 41.8L25.2 41.4L26.8 40.7L28.4 39.9L29.9 39L31.3 38L32.6 36.9L33.9 35.6L35 34.3L36 32.9L36.9 31.4L37.7 29.8L38.4 28.2L38.8 26.6L39.2 25L39.4 23.4L39.5 21.9L39.4 20.3L39.2 18.9L38.8 17.5L38.3 16.1L37.7 14.9L37 13.8L36.2 12.8L35.3 12L34.3 11.3L33.3 10.7L32.2 10.3L31.1 10.1L30 10L28.9 10.1L27.8 10.3L26.7 10.7L25.7 11.3L24.7 12L23.8 12.8L23 13.8L22.3 14.9L21.7 16.1L21.2 17.5L20.8 18.9L20.6 20.3L20.5 21.9L20.6 23.4L20.8 25L21.2 26.6L21.6 28.2L22.3 29.8L23.1 31.4L24 32.9L25 34.3L26.1 35.6L27.4 36.9L28.7 38L30.1 39L31.6 39.9L33.2 40.7L34.8 41.4L36.4 41.8L38 42.2L39.6 42.4L41.1 42.5L42.7 42.4L44.1 42.2L45.5 41.8L46.9 41.3L48.1 40.7L49.2 40L50.2 39.2L51 38.3L51.7 37.3L52.3 36.3L52.7 35.2L52.9 34.1Z" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linejoin="round" mask="url(#aa-mk)"/><path d="M45.2 24.1L44.1 23.8L43 23.7L41.9 23.6L40.7 23.5L39.6 23.6L38.4 23.7L37.2 24L36 24.3L34.8 24.6L33.6 25.1" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M28.7 28L27.7 28.8L26.7 29.7L25.8 30.7L25 31.7L24.2 32.8L23.5 33.9L22.9 35L22.3 36.2L21.8 37.4L21.4 38.6" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M38.9 48.2L39.2 47.1L39.3 46L39.4 44.9L39.5 43.7L39.4 42.6L39.3 41.4L39 40.2L38.7 39L38.4 37.8L37.9 36.6" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M35 31.7L34.2 30.7L33.3 29.7L32.3 28.8L31.3 28L30.2 27.2L29.1 26.5L28 25.9L26.8 25.3L25.6 24.8L24.4 24.4" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M14.8 41.9L15.9 42.2L17 42.3L18.1 42.4L19.3 42.5L20.4 42.4L21.6 42.3L22.8 42L24 41.7L25.2 41.4L26.4 40.9" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M31.3 38L32.3 37.2L33.3 36.3L34.2 35.3L35 34.3L35.8 33.2L36.5 32.1L37.1 31L37.7 29.8L38.2 28.6L38.6 27.4" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M21.1 17.8L20.8 18.9L20.7 20L20.6 21.1L20.5 22.3L20.6 23.4L20.7 24.6L21 25.8L21.3 27L21.6 28.2L22.1 29.4" fill="none" stroke="currentColor" stroke-width="3.8"/><path d="M25 34.3L25.8 35.3L26.7 36.3L27.7 37.2L28.7 38L29.8 38.8L30.9 39.5L32 40.1L33.2 40.7L34.4 41.2L35.6 41.6" fill="none" stroke="currentColor" stroke-width="3.8"/><circle cx="53.5" cy="10.5" r="3.4" fill="#c9702a"/></svg>`;
const GH = `<svg class="aa-ico" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"/></svg>`;
const THEME_ICONS = `<svg class="aa-ico aa-moon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg><svg class="aa-ico aa-sun" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;

// The one bar: site name, the three sections, theme, language, GitHub. Same markup on every page.
export function topBar(lang, current) {
  const t = T[lang];
  const other = lang === 'zh' ? 'en' : 'zh';
  const link = (s) => `<a href="${rel(lang, current, lang, s.id)}"${s.id === current ? ' aria-current="page"' : ''}><span class="aa-long">${esc(s[lang].name)}</span><span class="aa-short">${esc(s[lang].short || s[lang].name)}</span></a>`;
  // Main sections in the bar; the rest, plus the calculator and the embed guide, under "More".
  const extra = [['calc', { en: 'Cost calculator', zh: '成本计算器' }], ['embed', { en: 'Badges and embeds', zh: '徽章与嵌入' }]];
  const conItem = `<a class="aa-con-m" href="${rel(lang, current, lang, 'console')}"${current === 'console' ? ' aria-current="page"' : ''}>${lang === 'zh' ? '控制台' : 'Console'}</a>`;
  const moreItems = conItem + SECTIONS.filter((s) => s.more).map(link).join('') + extra.map(([id, n]) => `<a href="${rel(lang, current, lang, id)}"${id === current ? ' aria-current="page"' : ''}>${esc(n[lang])}</a>`).join('');
  const inMore = SECTIONS.some((s) => s.more && s.id === current) || extra.some(([id]) => id === current);
  const links = SECTIONS.filter((s) => !s.more).map(link).join('') +
    `<details class="aa-more"><summary${inMore ? ' aria-current="page"' : ''}>${lang === 'zh' ? '更多' : 'More'}</summary><div class="aa-more__menu">${moreItems}</div></details>`;
  return `<div class="aa-mist" aria-hidden="true"></div><header class="aa-bar"><div class="aa-bar__in"><a class="aa-brand" href="${rel(lang, current, lang, null)}">${MARK}<span>${esc(t.brand)}</span></a><nav class="aa-nav" aria-label="${esc(t.brand)}">${links}<span class="aa-ind" aria-hidden="true"></span></nav><span class="aa-sp"></span><div class="aa-side"><a class="aa-con" href="${rel(lang, current, lang, 'console')}"${current === 'console' ? ' aria-current="page"' : ''}>${lang === 'zh' ? '控制台' : 'Console'}</a><button type="button" class="aa-theme" aria-label="${esc(t.theme)}" title="${esc(t.theme)}">${THEME_ICONS}</button><a class="lang" href="${rel(lang, current, other, current)}" hreflang="${other === 'zh' ? 'zh-CN' : 'en'}" data-lang="${other}"><span class="aa-long">${t.other}</span><span class="aa-short">${t.otherShort}</span></a><a class="aa-gh" href="${REPO_URL}">${GH}<span>GitHub</span></a></div></div></header><script>${BAR_JS}</script>${tickerHtml(lang, current)}${PLATES[current] ? `<div class="aa-vig" aria-hidden="true" style="--v:url(${rootOf(lang, current)}_shared/plates/${PLATES[current]}.webp)"></div>` : ''}`;
}

// ---------------------------------------------------------------- ticker
// A thin bar under the navigation on every page, slowly scrolling through the latest few items. In the page flow
// (never over content); pauses on hover and focus; the close button is remembered until something newer arrives;
// static under reduced motion. A live event becomes the first item and links to the official stream.
let TICKER = [];
export function setTicker(items) {
  TICKER = items || [];
}
const TICK_T = {
  en: { label: 'Latest', close: 'Hide the latest bar', live: 'Live now', soon: 'Starts', un: 'unconfirmed', all: 'All' },
  zh: { label: '最新', close: '关闭最新动态条', live: '正在直播', soon: '即将开始', un: '待确认', all: '全部' },
};
const TICK_KIND = {
  'new-model': ['New model', '新模型'],
  'price-change': ['Price', '调价'],
  'upcoming-price': ['Price ahead', '预告调价'],
  'incident-opened': ['Incident', '故障'],
  'incident-resolved': ['Resolved', '恢复'],
  'release-note': ['Official', '官方'],
  event: ['Event', '活动'],
};
const anchorOf = (id) => id.replace(/[^A-Za-z0-9_-]/g, '_');
// Changes whenever the set of items changes, so a closed bar comes back when there is something new.
const hashIds = (items) => {
  let h = 2166136261;
  for (const ch of items.map((i) => i.id).join('|')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
};
function tickerHtml(lang, current) {
  if (!TICKER.length) return '';
  const t = TICK_T[lang];
  const news = rel(lang, current, lang, 'news');
  const fmt = (iso) => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: lang === 'zh' ? 'Asia/Shanghai' : 'UTC', month: lang === 'zh' ? 'numeric' : 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(',', '') + (lang === 'zh' ? '' : ' UTC');
  const one = (i) => {
    const [ke, kz] = TICK_KIND[i.type] || [i.type, i.type];
    const title = (lang === 'zh' && i.title_zh) || i.title;
    const ev = i.type === 'event' && i.metrics && !i.metrics.date_only;
    const href = ev ? `${news}#ev-${i.id.replace(/^news:event:/, '')}` : `${news}#${anchorOf(i.id)}`;
    const attrs = ev
      ? ` data-s="${esc(i.metrics.starts_at)}" data-e="${esc(i.metrics.ends_at || '')}" data-watch="${esc(i.links?.find((l) => l.label === 'watch')?.url || i.source_url || '')}"${i.metrics.embed ? ` data-play="${esc(i.metrics.embed.platform)}:${esc(i.metrics.embed.id)}" data-title="${esc(title)}"` : ''}`
      : '';
    const when = ev ? fmt(i.metrics.starts_at) : fmt(i.published_at);
    return `<a class="aa-tick__it${i.type === 'incident-opened' ? ' is-hot' : ''}" href="${href}"${attrs}><b>${esc(ev ? t.soon : lang === 'zh' ? kz : ke)}</b>${i.status === 'unconfirmed' ? `<i>${t.un}</i>` : ''}<span>${esc(title)}</span><time>${esc(when)}</time></a>`;
  };
  const items = TICKER.map(one).join('<span class="aa-tick__sep" aria-hidden="true"></span>');
  return `<div class="aa-tick" id="aa-tick" data-newest="${hashIds(TICKER)}"><div class="aa-tick__in"><a class="aa-tick__lab" href="${news}">${t.label}</a><div class="aa-tick__vp"><div class="aa-tick__track"><div class="aa-tick__run">${items}</div><div class="aa-tick__run" aria-hidden="true">${items}</div></div></div><button type="button" class="aa-tick__x" aria-label="${t.close}" title="${t.close}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div></div><script>${TICK_JS}</script>`;
}

const TICK_JS = `(function(){var el=document.getElementById('aa-tick');if(!el)return;var key='aa-tick-off';
try{if(localStorage.getItem(key)===el.dataset.newest){el.remove();return}}catch(e){}
var lang=document.documentElement.lang.indexOf('zh')===0?'zh':'en',L=lang==='zh'?'正在直播':'Live now';
var runs=el.querySelectorAll('.aa-tick__run'),now=Date.now(),live=0;
runs.forEach(function(run){run.querySelectorAll('[data-s]').forEach(function(a){var s=Date.parse(a.dataset.s),e=a.dataset.e?Date.parse(a.dataset.e):s+7200000;if(now>=s&&now<=e){live=1;a.classList.add('is-live');a.querySelector('b').textContent=L;var t=a.querySelector('time');if(t)t.remove();if(a.dataset.watch&&!a.dataset.play){a.href=a.dataset.watch;a.target='_blank';a.rel='noopener'}var sep=a.nextElementSibling;run.insertBefore(a,run.firstChild);if(sep&&sep.classList.contains('aa-tick__sep')){run.insertBefore(sep,a.nextSibling)}}else if(now>e){a.style.display='none';var n=a.nextElementSibling;if(n&&n.classList.contains('aa-tick__sep'))n.style.display='none'}})});
if(live)el.classList.add('has-live');
var track=el.querySelector('.aa-tick__track'),w=runs[0].scrollWidth;track.style.setProperty('--aa-tick-dur',Math.max(30,Math.round(w/38))+'s');
if(el.querySelector('.aa-tick__vp').clientWidth>=w)el.classList.add('is-short');
el.querySelector('.aa-tick__x').addEventListener('click',function(){try{localStorage.setItem(key,el.dataset.newest)}catch(e){}el.classList.add('is-closing');setTimeout(function(){el.remove()},matchMedia('(prefers-reduced-motion: reduce)').matches?0:260)});
})();`;

// ---------------------------------------------------------------- player
// Official embed players (YouTube via youtube-nocookie.com, Bilibili's external player), loaded only after a click
// inside a dialog; nothing is requested from the platform before that. Muted autoplay at most.
export const PLAYER_JS = `(function(){if(window.aaPlay)return;var lang=document.documentElement.lang.indexOf('zh')===0?'zh':'en';
var T=lang==='zh'?{load:'加载官方播放器',note:function(h){return '点击后会从 '+h+' 加载播放器。'},watch:function(h){return '在 '+h+' 观看'},close:'关闭'}:{load:'Load the official player',note:function(h){return 'Clicking loads the player from '+h+'.'},watch:function(h){return 'Watch on '+h},close:'Close'};
var SRC={youtube:function(id){return 'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&mute=1&rel=0'},bilibili:function(id){return 'https://player.bilibili.com/player.html?bvid='+encodeURIComponent(id)+'&autoplay=0&muted=1'}};
var HOST={youtube:'youtube-nocookie.com',bilibili:'player.bilibili.com'};
function host(u){try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return u}}
window.aaPlay=function(spec,title,watch){var p=spec.split(':'),pf=p[0],id=p.slice(1).join(':');if(!SRC[pf]){if(watch)open(watch,'_blank','noopener');return}
var d=document.createElement('dialog');d.className='aa-player';d.innerHTML='<div class="aa-player__bar"><b></b><button type="button" class="aa-player__x"></button></div><div class="aa-player__box"><div class="aa-player__face"><button type="button" class="aa-player__go"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span></span></button><p></p></div></div><div class="aa-player__foot"><a target="_blank" rel="noopener"></a></div>';
d.querySelector('b').textContent=title||'';var x=d.querySelector('.aa-player__x');x.textContent=T.close;d.querySelector('.aa-player__go span').textContent=T.load;d.querySelector('.aa-player__face p').textContent=T.note(HOST[pf]);
var a=d.querySelector('.aa-player__foot a');if(watch){a.href=watch;a.textContent=T.watch(host(watch))}else a.remove();
d.querySelector('.aa-player__go').addEventListener('click',function(){var f=document.createElement('iframe');f.src=SRC[pf](id);f.title=title||'';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';var box=d.querySelector('.aa-player__box');box.innerHTML='';box.appendChild(f)});
x.addEventListener('click',function(){d.close()});d.addEventListener('close',function(){d.remove()});d.addEventListener('click',function(e){if(e.target===d)d.close()});document.body.appendChild(d);d.showModal()};
document.addEventListener('click',function(e){var b=e.target.closest('[data-play]');if(!b)return;if(b.tagName==='A'&&!b.classList.contains('is-live')&&!b.closest('.ev'))return;e.preventDefault();window.aaPlay(b.dataset.play,b.dataset.title,b.dataset.watch||b.getAttribute('href'))});})();`;

// ---------------------------------------------------------------- live status
// Pages that show the current API state read the web server's live file (written every minute or so) and fall
// back to the build-time data when it is missing or older than ten minutes.
export const LIVE_STATUS_JS = (root) => `(function(){var box=document.querySelector('[data-live-status]');if(!box||!window.fetch)return;var zh=document.documentElement.lang.indexOf('zh')===0;
fetch('${root}api/v1/status/live.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d||Date.now()-Date.parse(d.generated_at)>600000)return;
var bad=d.providers.filter(function(p){return p.state==='degraded'||p.state==='outage'});var t=new Intl.DateTimeFormat(zh?'zh-CN':'en-GB',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(d.generated_at));
box.textContent='';var dot=document.createElement('i');dot.className='aa-live-dot '+(bad.length?(bad.some(function(p){return p.state==='outage'})?'out':'deg'):'ok');box.appendChild(dot);
var s=document.createElement('span');s.textContent=(zh?'实时 '+t+' · ':'Live '+t+' · ')+(bad.length?bad.map(function(p){return p.name+(zh?(p.state==='outage'?' 故障':' 性能下降'):(p.state==='outage'?' outage':' degraded'))}).join(zh?'、':', '):(zh?'官方状态页都显示正常':'official status pages show normal'))+(function(n){return n?(zh?'（'+n+' 家暂未读到）':' ('+n+' not read just now)'):''})(d.providers.filter(function(p){return p.state==='unknown'}).length);box.appendChild(s);box.hidden=false}).catch(function(){})})();`;

// ---------------------------------------------------------------- home
const CSS = `*{box-sizing:border-box}body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.hero{padding:clamp(36px,7vh,72px) 0 28px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 40px;align-items:end}
h1{font:600 clamp(40px,6vw,68px)/1.02 var(--aa-serif);letter-spacing:-.02em;margin:0 0 14px}
.lede{color:var(--aa-ink-2);margin:0;max-width:34em;font-size:17px}
.upd{color:var(--aa-ink-3);font-size:13px;margin:0;font-variant-numeric:tabular-nums;white-space:nowrap}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.sec{min-width:0}.sec li>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sec{position:relative;display:flex;flex-direction:column;gap:14px;padding:22px 22px 18px;color:var(--aa-ink);text-decoration:none;border-radius:16px;isolation:isolate}
.sec::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var(--aa-card);border:1px solid var(--aa-rule);box-shadow:var(--aa-shadow);transition:transform .35s var(--aa-ease),box-shadow .35s var(--aa-ease),border-color .35s var(--aa-ease)}
.sec:hover::before{transform:translateY(-3px);border-color:var(--aa-rule-2);box-shadow:0 2px 4px rgb(60 45 25 / 6%),0 22px 40px -22px rgb(60 45 25 / 32%)}
.sec h2{font:600 24px/1.15 var(--aa-serif);margin:0;display:flex;align-items:center;justify-content:space-between;gap:12px}
.sec h2 svg{color:var(--aa-ink-3);transition:transform .35s var(--aa-ease),color .2s}
.sec:hover h2 svg{transform:translateX(4px);color:var(--aa-ink)}
.sec .l{color:var(--aa-ink-2);margin:-6px 0 0;font-size:14px}
.sec .k{font-size:12.5px;color:var(--aa-ink-3);margin:0 0 6px}
.sec ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--aa-rule)}
.sec li{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--aa-rule);font-size:14px}
.sec li span:first-child{display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sec li b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.sec li img{width:16px;height:16px;flex:none}
.sec .n{margin-top:auto;color:var(--aa-ink-3);font-size:12.5px;font-variant-numeric:tabular-nums}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block;flex:none;background:var(--aa-ink-3)}.dot.ok{background:var(--aa-ok)}.dot.minor{background:var(--aa-st1)}.dot.major{background:var(--aa-st2)}.dot.critical{background:var(--aa-st3)}
.live{color:var(--aa-st3);font-size:12px;font-weight:600}
.calm{display:flex;align-items:center;gap:10px;padding:14px 0;border-bottom:1px solid var(--aa-rule);font-size:15px}
.live-st{margin:10px 0 0;font-size:12.5px;color:var(--aa-ink-2)}
.latest{margin-top:28px}
.latest .lh{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.latest h2{font:600 22px/1.2 var(--aa-serif);margin:0}
.latest .lh p{margin:0;display:flex;gap:16px;font-size:13.5px}.latest .lh a{color:var(--aa-ink-2);text-decoration:none}.latest .lh a:hover{color:var(--aa-ink)}
.latest ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--aa-rule)}
.latest li a{display:flex;align-items:baseline;gap:10px;padding:10px 4px;border-bottom:1px solid var(--aa-rule);text-decoration:none;transition:background-color .2s var(--aa-ease)}
.latest li a:hover{background:var(--aa-hover)}
.latest time{flex:none;width:58px;color:var(--aa-ink-3);font-size:13px;font-variant-numeric:tabular-nums}.latest .kd,.latest .un{flex:none}
.latest .kd{font-size:12px;font-weight:600;color:var(--aa-ink-2)}.latest .kd-new-model{color:var(--aa-s-a)}.latest .kd-incident-opened{color:var(--aa-st2)}.latest .kd-price-change,.latest .kd-upcoming-price{color:var(--aa-s-b)}
.latest .un{font-style:normal;font-size:11.5px;font-weight:600;padding:2px 6px;border-radius:999px;background:var(--aa-warn-bg);color:var(--aa-warn-ink)}
.latest li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:640px){.latest time{width:52px}}
.latest time{white-space:nowrap}
details.data{margin-top:22px;border-top:1px solid var(--aa-rule)}
details.data summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:10px;padding:14px 0;color:var(--aa-ink-2);font-size:14px}
details.data summary::-webkit-details-marker{display:none}
details.data summary svg{transition:transform .35s var(--aa-ease)}
details.data[open] summary svg{transform:rotate(90deg)}
details.data summary:hover{color:var(--aa-ink)}
.data-in{overflow:hidden}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin-bottom:8px}
td{padding:8px 14px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
td:first-child{white-space:nowrap;color:var(--aa-ink-2);width:1%}
code{font:12.5px var(--aa-mono);word-break:break-all}
td a{text-decoration:none}td a:hover{text-decoration:underline;text-underline-offset:3px}
footer{margin-top:40px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}footer a:hover{color:var(--aa-ink)}
.enter{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms + 60ms)}
@keyframes rise{from{opacity:0;transform:translateY(16px)}}
@media (max-width:900px){.cards{grid-template-columns:minmax(0,1fr)}.hero{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.enter{animation:none}.sec::before,.sec h2 svg{transition:none}}
.hero{padding:clamp(28px,5vh,52px) 0 22px}
h1{font-size:clamp(40px,5vw,60px)}
.t1,.t2{display:grid;gap:16px;margin-bottom:16px}
.t1{grid-template-columns:minmax(0,1.75fr) minmax(0,1fr)}
.t2{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}
.pane{position:relative;display:flex;flex-direction:column;gap:12px;min-width:0;padding:22px 24px 20px;color:var(--aa-ink);text-decoration:none;border-radius:var(--k-r-lg,16px);background:var(--aa-card);border:1px solid var(--aa-rule);box-shadow:var(--aa-shadow);transition:transform .35s var(--aa-ease),box-shadow .35s var(--aa-ease),border-color .35s var(--aa-ease)}
a.pane:hover{transform:translateY(-2px);border-color:var(--aa-rule-2);box-shadow:0 2px 4px rgb(60 45 25 / 6%),0 22px 40px -22px rgb(60 45 25 / 32%)}
.ph{display:flex;align-items:center;justify-content:space-between;gap:12px}
.ph h2{font:600 20px/1.2 var(--aa-serif);margin:0}
.ph .go,.row .go{display:inline-grid;color:var(--aa-ink-3);transition:transform .35s var(--aa-ease),color .2s}
a.pane:hover .go,.row:hover .go{transform:translateX(4px);color:var(--aa-ink)}
.ph .all{display:inline-flex;align-items:center;gap:4px;font-size:13.5px;color:var(--aa-ink-2);text-decoration:none}.ph .all svg{width:15px;height:15px}.ph .all:hover{color:var(--aa-ink)}
.big{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:-2px}
.big b{font:400 clamp(44px,5vw,64px)/1 var(--aa-disp);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.big span{color:var(--aa-ink-2);font-size:14px}
.big.bad b{color:var(--aa-st2)}
.pane .k{font-size:12.5px;color:var(--aa-ink-3);margin:2px 0 -4px}
.pane ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--aa-rule)}
.pane li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--aa-rule);font-size:14px}
.pane li>span:first-child{display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pane li b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.pane .n{margin-top:auto;color:var(--aa-ink-3);font-size:12.5px}
.bars{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.bars li{display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr) 70px;align-items:center;gap:14px;padding:7px 0;border:0;font-size:14px}
.bars .nm{display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bars img{width:16px;height:16px;flex:none}
.bars i{display:block;height:8px;border-radius:4px;background:var(--aa-track);position:relative;overflow:hidden}
.bars i::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);border-radius:4px;background:var(--aa-s-b);transform-origin:left;animation:grow .9s var(--aa-ease) both;animation-delay:.25s}
@keyframes grow{from{transform:scaleX(0)}}
.bars b{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.up{list-style:none;margin:0;padding:0;display:grid;gap:2px}.up li{display:grid;grid-template-columns:minmax(0,1fr) 70px 64px;align-items:center;gap:12px;padding:6px 0;border:0;font-size:13.5px}.up span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.up i{display:block;height:6px;border-radius:3px;background:var(--aa-track);position:relative;overflow:hidden}.up i::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);border-radius:3px;background:var(--aa-st1)}.up b{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.latest{margin:0}.latest ul{border-top:1px solid var(--aa-rule)}.latest li{padding:0;display:block}
.latest li a{padding:9px 2px}
.more{margin-top:28px}.more h2{font:600 20px/1.2 var(--aa-serif);margin:0 0 10px}
.idx{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:32px;border-top:1px solid var(--aa-rule)}
.row{display:grid;grid-template-columns:96px minmax(0,1fr) auto 18px;align-items:center;gap:14px;padding:13px 4px;border-bottom:1px solid var(--aa-rule);color:var(--aa-ink);text-decoration:none;transition:background-color .2s var(--aa-ease)}
.row:hover{background:var(--aa-hover)}
.row b{font:600 15px/1.3 var(--aa-serif)}.row .hint{color:var(--aa-ink-2);font-size:13.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .n{color:var(--aa-ink-3);font-size:12.5px;white-space:nowrap;font-variant-numeric:tabular-nums}.row .go svg{width:16px;height:16px}
@media (max-width:900px){.t1,.t2{grid-template-columns:minmax(0,1fr)}.idx{grid-template-columns:minmax(0,1fr)}}
@media (max-width:520px){.pane{padding:18px 16px 16px}.bars li{grid-template-columns:minmax(0,1fr) 64px;row-gap:4px}.bars i{grid-column:1/-1;grid-row:2}.row{grid-template-columns:80px minmax(0,1fr) 18px}.row .n{display:none}.big b{font-size:44px}}
@media (prefers-reduced-motion:reduce){.bars i::after{animation:none}.pane,.row,.ph .go{transition:none}}
/* plate style (B 「版」): the hero is a framed copperplate; panes are plates with a double rule and an engraving */
.plate{position:relative;margin:clamp(14px,3vh,28px) 0 0;padding:14px;background:var(--aa-card);border:1px solid var(--aa-rule-2)}
.plate::after{content:"";position:absolute;inset:6px;border:1px solid var(--aa-rule);pointer-events:none}
.plate-img{aspect-ratio:1536/1024;max-height:min(62vh,560px);width:100%;background:var(--aa-ink);-webkit-mask:var(--pl-obs) center 72%/cover no-repeat;mask:var(--pl-obs) center 72%/cover no-repeat}
.plate-t{position:absolute;left:3%;top:5%;max-width:640px;padding:30px 70px 46px 36px;background:radial-gradient(farthest-side at 42% 50%,var(--aa-card) 70%,color-mix(in srgb,var(--aa-card) 80%,transparent) 86%,transparent)}
.plate-t h1{font:500 clamp(64px,9.5vw,132px)/.9 var(--aa-serif);letter-spacing:-.01em;margin:0 0 12px}
.plate-t .say{font:italic 400 clamp(20px,2vw,26px)/1.3 var(--aa-serif);color:var(--aa-ink-2);margin:0 0 16px}
.plate-t .lede{font-size:15.5px;max-width:30em}
.cap{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:10px 2px 26px;font:italic 15px/1.4 var(--aa-serif);color:var(--aa-ink-3)}
.cap b{font:600 12px var(--aa-sans);letter-spacing:.16em;color:var(--aa-s-b);font-style:normal;margin-right:10px}
.pane{border-radius:var(--k-r-lg,4px)}
.pane::after{content:"";position:absolute;inset:5px;border:1px solid var(--aa-rule);pointer-events:none;border-radius:inherit}
a.pane:hover{box-shadow:var(--aa-shadow),0 18px 34px -24px rgb(60 40 20 / 35%)}
.ph h2{font:600 24px/1.2 var(--aa-serif)}
.p-prices,.p-status,.p-plans{padding-top:104px}
.p-prices::before,.p-status::before,.p-plans::before{content:"";position:absolute;top:16px;left:22px;width:130px;height:80px;background:var(--aa-ink);-webkit-mask:var(--pl) left center/contain no-repeat;mask:var(--pl) left center/contain no-repeat;opacity:.9}
.p-prices{--pl:var(--pl-scale)}.p-status{--pl:var(--pl-light)}.p-plans{--pl:var(--pl-keys)}
.bars i{border-radius:0}.bars i::after{border-radius:0;background:repeating-linear-gradient(135deg,var(--aa-s-b) 0 1.6px,transparent 1.6px 3.6px),color-mix(in srgb,var(--aa-s-b) 16%,transparent);box-shadow:inset 0 0 0 1px var(--aa-s-b)}
.big b{font:500 clamp(46px,5vw,66px)/1 var(--aa-serif)}
@media (max-width:820px){.plate{padding:8px}.plate-img{-webkit-mask-image:var(--pl-obs-s);mask-image:var(--pl-obs-s);aspect-ratio:3/2}.plate-t{position:static;background:none;padding:18px 8px 6px}.plate-t h1{font-size:64px}.p-prices,.p-status,.p-plans{padding-top:92px}}`;

const ARROW = `<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function renderHome(data, lang) {
  const t = T[lang];
  const url = `${BASE_URL}${lang === 'zh' ? 'zh/' : ''}`;
  const root = rootOf(lang, null);
  const link = (id) => rel(lang, null, lang, id);
  const st = data.status;

  // Status card: who reported incidents in the last 24 hours.
  let status = '';
  let hotN = 0;
  let statusList = '';
  if (st) {
    const since = Date.parse(st.generated_at) - 86400000;
    const rank = { critical: 3, major: 2, minor: 1 };
    const hot = new Map();
    for (const i of st.incidents) {
      // Only incidents on API components count here; other products of the same company (consoles, apps, IDE
      // integrations) are listed on the status page with a non-API tag.
      if (i.severity === 'none' || !i.api) continue;
      if (!(i.ongoing || Date.parse(i.resolved_at) > since)) continue;
      const h = hot.get(i.provider) || { n: 0, sev: 'unknown', live: false };
      h.n++;
      if ((rank[i.severity] || 0) > (rank[h.sev] || 0)) h.sev = i.severity;
      if (i.ongoing) h.live = true;
      hot.set(i.provider, h);
    }
    const names = new Map(st.providers.map((p) => [p.id, p.name]));
    const list = [...hot].sort((a, b) => b[1].live - a[1].live || b[1].n - a[1].n).slice(0, 4);
    hotN = hot.size;
    statusList = list.map(([id, h]) => `<li><span><i class="dot ${h.sev}"></i>${esc(names.get(id))}${h.live ? ` <em class="live">${t.ongoing}</em>` : ''}</span><b>${h.n}</b></li>`).join('');
    status = hot.size
      ? `<p class="k">${t.now} · ${t.hot(hot.size)}</p><ul>${list
          .map(([id, h]) => `<li><span><i class="dot ${h.sev}"></i>${esc(names.get(id))}${h.live ? ` <em class="live">${t.ongoing}</em>` : ''}</span><b>${h.n}</b></li>`)
          .join('')}</ul>`
      : `<p class="k">${t.now}</p><div class="calm"><i class="dot ok"></i>${t.calm}</div>`;
    status += `<p class="live-st" data-live-status hidden></p>`;
  }

  // Prices card: the cheapest of the main models (flagship and light tiers).
  let prices = '';
  let priceBars = '';
  if (data.prices) {
    const cur = lang === 'zh' ? 'CNY' : 'USD';
    const rows = flagships(data.prices.models)
      .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
      .filter((r) => r.p)
      .sort((a, b) => a.p.v - b.p.v)
      .slice(0, 6);
    const top = Math.max(...rows.map((r) => r.p.v));
    priceBars = `<ol class="bars">${rows
      .map(({ m, p }) => `<li><span class="nm"><img src="${root}prices/icons/${m.provider}.svg" alt="" width="16" height="16" loading="lazy" onerror="this.remove()">${esc(m.name)}</span><i style="--w:${Math.max(3, Math.round((p.v / top) * 100))}%"></i><b>${esc(money(p.v, cur, p.conv))}</b></li>`)
      .join('')}</ol>`;
    prices = `<p class="k">${t.cheapest}</p><ul>${rows
      .map(({ m, p }) => `<li><span><img src="${root}prices/icons/${m.provider}.svg" alt="" width="16" height="16" loading="lazy" onerror="this.remove()">${esc(m.name)}</span><b>${esc(money(p.v, cur, p.conv))}</b></li>`)
      .join('')}</ul>`;
  }

  // Plans card: what about 20 USD a month buys.
  let plans = '';
  let tierN = 0;
  let planList = '';
  if (data.plans) {
    const tier = data.plans.plans.filter((p) => p.audience === 'individual' && p.monthly_usd_equiv >= 15 && p.monthly_usd_equiv <= 25);
    const seen = new Set();
    const pick = tier.filter((p) => (seen.has(p.product) ? false : seen.add(p.product))).slice(0, 4);
    const fmt = (p) => {
      const r = p.prices[0];
      const v = r && typeof r.monthly === 'number' ? r.monthly : null;
      if (v === null) return '';
      return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: r.currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: v % 1 ? 2 : 0 }).format(v);
    };
    tierN = tier.length;
    planList = pick.map((p) => `<li><span>${esc(lang === 'zh' ? p.product_name_zh : p.product_name)} ${esc(lang === 'zh' ? p.plan_name_zh : p.plan_name)}</span><b>${esc(fmt(p))}</b></li>`).join('');
    plans = `<p class="k">${t.tier(tier.length)}</p><ul>${pick
      .map((p) => `<li><span>${esc(lang === 'zh' ? p.product_name_zh : p.product_name)} ${esc(lang === 'zh' ? p.plan_name_zh : p.plan_name)}</span><b>${esc(fmt(p))}</b></li>`)
      .join('')}</ul>`;
  }

  // Papers card: the most upvoted papers of the latest Daily Papers day.
  let papers = '';
  const day = data.papers?.hf_daily.find((d) => d.papers.length);
  if (day) {
    papers = `<p class="k">${t.topPapers(day.date)}</p><ul>${day.papers
      .slice(0, 4)
      .map((p) => `<li><span>${esc(p.title)}</span><b>${p.upvotes}</b></li>`)
      .join('')}</ul>`;
  }

  // Deprecations card: the next models to shut down.
  let deprecations = '';
  if (data.deprecations) {
    const rows = data.deprecations.records.filter((r) => r.status === 'upcoming' && r.kind === 'model').slice(0, 4);
    deprecations = `<p class="k">${t.soon}</p><ul>${rows
      .map((r) => `<li><span><img src="${root}prices/icons/${r.vendor}.svg" alt="" width="16" height="16" loading="lazy" onerror="this.remove()">${esc(r.models[0])}</span><b>${esc(t.inDays(r.days_left))}</b></li>`)
      .join('')}</ul>`;
  }

  
  // Push card: the latest events.
  let push = '';
  if (data.push?.events.length) {
    const ty = Object.fromEntries(data.push.types.map((x) => [x.id, x[lang]]));
    push = `<ul>${data.push.events
      .filter((e) => e.phase !== 'resolved')
      .slice(0, 4)
      .map((e) => `<li><span>${esc(ty[e.type])} · ${esc(e.title[lang])}</span><b>${esc(e.time.slice(5, 10))}</b></li>`)
      .join('')}</ul>`;
  }

  // Open-source card: the biggest star gains (or the newest big repositories until two snapshots exist).
  let opensource = '';
  const gh = data.opensource?.github;
  if (gh) {
    const key = gh.compared_with.d1 ? 'gain_1d' : null;
    const rows = key
      ? gh.repos.filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 4)
      : gh.repos.filter((r) => r.created_at && Date.parse(r.created_at) > Date.parse(gh.latest) - 30 * 86400000).sort((a, b) => b.stars - a.stars).slice(0, 4);
    opensource = `<p class="k">${key ? t.risingToday : t.newRepos}</p><ul>${rows
      .map((r) => `<li><span>${esc(r.repo)}</span><b>${key ? '+' : ''}${(key ? r[key] : r.stars).toLocaleString('en-US')}</b></li>`)
      .join('')}</ul>`;
  }

  // Capabilities card: who offers zero data retention, and who trains on API data by default.
  let capabilities = '';
  if (data.capabilities) {
    const P = data.capabilities.providers;
    const zdr = P.filter((p) => ['yes', 'on_request'].includes(p.data_policy?.zdr?.v)).map((p) => p.name);
    const train = P.filter((p) => p.data_policy?.trains_on_api_data?.v === true).map((p) => p.name);
    const sep = lang === 'zh' ? '、' : ', ';
    capabilities = `<p class="k">${t.dataPolicy}</p><ul><li><span>${t.zdrLabel}</span><b>${zdr.length}</b></li><li><span>${esc(zdr.slice(0, 4).join(sep))}</span><b></b></li><li><span>${t.trainLabel}</span><b>${train.length}</b></li><li><span>${esc(train.join(sep) || '—')}</span><b></b></li></ul>`;
  }
  // Filings card: the newest filed models.
  let filings = '';
  if (data.filings) {
    const b = data.filings.batches[0];
    const rows = data.filings.records.filter((r) => r.batch === b.batch && r.kind === 'filing').slice(0, 4);
    filings = `<p class="k">${esc(b.period)} · +${b.filing}</p><ul>${rows.map((r) => `<li><span>${esc(r.name)}</span><b>${esc(r.region)}</b></li>`).join('')}</ul>`;
  }

  // Layout: one wide panel (prices) and one narrow (status) on top, plans and the latest changes below, then a compact
  // index of the other sections. Panels differ in size on purpose: the eye goes to prices first.
  const card = (id) => SECTIONS.find((x) => x.id === id);
  const head = (id) => `<div class="ph"><h2>${esc(card(id)[lang].name)}</h2><span class="go">${ARROW}</span></div>`;
  const pd = data.prices;
  // Under the 24-hour line: the five lowest 90-day availabilities, so the panel says something on a calm day too.
  const low = st ? st.providers.filter((p) => p.status_page && p.window && p.daily?.length).sort((a, b) => a.window.availability - b.window.availability).slice(0, 5) : [];
  const uptime = low.length ? `<p class="k">${t.uptimeH}</p><ol class="up">${low.map((p) => `<li><span>${esc(p.name)}</span><i style="--w:${Math.max(2, Math.round((1 - p.window.availability) * 100 / Math.max(0.001, 1 - low[0].window.availability)))}%"></i><b>${(p.window.availability * 100).toFixed(2)}%</b></li>`).join('')}</ol>` : '';
  const t1 = `<div class="t1">
<a class="pane p-prices enter" style="--i:1" href="${link('prices')}">${head('prices')}<div class="big"><b>${pd ? pd.models.length : ''}</b><span>${esc(t.bigPrices(pd))}</span></div><p class="k">${t.cheapest}</p>${priceBars}</a>
<a class="pane p-status enter" style="--i:2" href="${link('status')}">${head('status')}<div class="big${hotN ? ' bad' : ''}"><b>${hotN}</b><span>${esc(t.bigStatus(hotN))}</span></div>${hotN ? `<ul>${statusList}</ul>` : `<div class="calm"><i class="dot ok"></i>${t.calm}</div>`}${uptime}<p class="live-st" data-live-status hidden></p><span class="n">${esc(st ? t.stats.status(st) : '')}</span></a>
</div>`;
  const t2 = `<div class="t2">
<a class="pane p-plans enter" style="--i:3" href="${link('plans')}">${head('plans')}<div class="big"><b>${lang === 'zh' ? '$20' : '$20'}</b><span>${esc(t.bigPlans(tierN))}</span></div><ul>${planList}</ul><span class="n">${esc(data.plans ? t.stats.plans(data.plans) : '')}</span></a>
${latestBlock(data.news, lang)}
</div>`;
  const hint = {
    papers: day ? day.papers[0]?.title : '',
    deprecations: (() => { const r = data.deprecations?.records.find((x) => x.status === 'upcoming' && x.kind === 'model'); return r ? `${r.models[0]} · ${t.inDays(r.days_left)}` : ''; })(),
    filings: data.filings ? `${data.filings.batches[0].period} · +${data.filings.batches[0].filing}` : '',
    policy: (() => { const i = data.policy?.items[0]; return i ? (lang === 'zh' ? i.title_zh : i.title_en) || i.title_original : ''; })(),
    push: (() => { const e = data.push?.events.find((x) => x.phase !== 'resolved'); return e ? e.title[lang] : ''; })(),
    opensource: gh ? (() => { const r = [...gh.repos].sort((a, b) => (b.gain_1d || 0) - (a.gain_1d || 0))[0]; return r ? `${r.repo}${r.gain_1d ? ` +${r.gain_1d.toLocaleString('en-US')}` : ''}` : ''; })() : '',
    capabilities: data.capabilities ? `${t.zdrLabel} · ${data.capabilities.providers.filter((p) => ['yes', 'on_request'].includes(p.data_policy?.zdr?.v)).length}` : '',
  };
  const idx = SECTIONS.filter((x) => x.more && x.card !== false).map((x, i) => {
    const d = data[x.id];
    return `<a class="row" href="${link(x.id)}"><b>${esc(x[lang].name)}</b><span class="hint">${esc(hint[x.id] || x[lang].line)}</span><span class="n">${esc(d ? t.stats[x.id](d).split(' · ')[0] : '')}</span><span class="go">${ARROW}</span></a>`;
  }).join('');
  const more = `<section class="more enter" style="--i:5"><h2>${t.moreH}</h2><div class="idx">${idx}</div></section>`;
  const updated = st?.generated_at || new Date().toISOString();
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: t.brand,
    url,
    description: t.desc,
    inLanguage: t.lang,
    publisher: { '@type': 'Organization', name: 'LynShen-Team' },
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${BASE_URL}">
<link rel="alternate" hreflang="zh-CN" href="${BASE_URL}zh/">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#efe7d6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1e1b17" media="(prefers-color-scheme: dark)">
${HEAD_ICONS(root)}
<link rel="preload" href="${root}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>
<script>${THEME_HEAD_JS}</script>
<script type="application/ld+json">${ld}</script>
<style>${THEME_CSS(root)}\n${CSS}</style>
</head>
<body style="--pl-obs:url(${root}_shared/plates/observatory.webp);--pl-obs-s:url(${root}_shared/plates/observatory-900.webp);--pl-scale:url(${root}_shared/plates/scale.webp);--pl-light:url(${root}_shared/plates/light.webp);--pl-keys:url(${root}_shared/plates/keys.webp);--pl-books:url(${root}_shared/plates/books.webp)">
${topBar(lang, null)}
<main class="wrap">
<figure class="plate enter"><div class="plate-img" role="img" aria-label="${esc(t.plateAlt)}"></div><div class="plate-t"><h1>${esc(t.h1)}</h1><p class="say">${esc(t.say)}</p><p class="lede">${esc(t.lede)}</p></div></figure>
<p class="cap enter"><span><b>${esc(t.plate)}</b>${esc(t.plateCap)}</span><span>${t.updated} ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</span></p>
${t1}
${t2}
${more}
</main>
<footer><div class="wrap"><span>${t.license}</span><a href="${REPO_URL}">GitHub</a><span>${t.updated} ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</span><span>Made by LynShen-Team</span></div></footer>
<script>${DETAILS_JS}</script>
<script>${PLAYER_JS}</script>
<script>${LIVE_STATUS_JS(root)}</script>
</body>
</html>
`;
}

// Latest changes on the home page: the newest few items, with the unconfirmed ones labelled.
const LATEST_T = {
  en: { h: 'Latest changes', all: 'All news', feed: 'Feed', un: 'unconfirmed' },
  zh: { h: '最新动态', all: '全部动态', feed: '订阅', un: '待确认' },
};
function latestBlock(news, lang) {
  if (!news?.items?.length) return '';
  const t = LATEST_T[lang];
  // Changes first (incidents have their own card), then the next livestream and the newest official posts.
  const now = Date.parse(news.generated_at);
  const changes = news.items.filter((i) => ['new-model', 'price-change', 'upcoming-price', 'removed', 'deprecation', 'plan-change'].includes(i.type) && i.metrics?.scope !== 'platform').slice(0, 4);
  const next = news.items
    .filter((i) => i.type === 'event' && i.metrics && !i.metrics.date_only && Date.parse(i.metrics.ends_at || i.metrics.starts_at) >= now)
    .sort((a, b) => (a.metrics.starts_at < b.metrics.starts_at ? -1 : 1))
    .slice(0, 1);
  const posts = news.items.filter((i) => i.type === 'release-note').slice(0, 6 - changes.length - next.length);
  const pick = [...next, ...changes, ...posts];
  const link = rel(lang, null, lang, 'news');
  const fmt = (iso) => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: lang === 'zh' ? 'Asia/Shanghai' : 'UTC', month: 'short', day: 'numeric' }).format(new Date(iso));
  const rows = pick
    .map((i) => {
      const [ke, kz] = TICK_KIND[i.type] || (i.type === 'plan-change' ? ['Plan', '套餐'] : i.type === 'removed' ? ['Removed', '下架'] : i.type === 'deprecation' ? ['Status', '状态'] : [i.type, i.type]);
      const title = (lang === 'zh' && i.title_zh) || i.title;
      const href = i.type === 'event' ? `${link}#ev-${i.id.replace(/^news:event:/, '')}` : `${link}#${anchorOf(i.id)}`;
      return `<li><a href="${href}"><time>${esc(fmt(i.type === 'event' ? i.metrics.starts_at : i.published_at))}</time><b class="kd kd-${esc(i.type)}">${esc(lang === 'zh' ? kz : ke)}</b>${i.status === 'unconfirmed' ? `<i class="un">${t.un}</i>` : ''}<span>${esc(title)}</span></a></li>`;
    })
    .join('');
  return `<section class="pane latest enter" style="--i:4"><div class="ph"><h2>${t.h}</h2><a class="all" href="${link}">${t.all}${ARROW}</a></div><ul>${rows}</ul></section>`;
}

// Smooth open and close for <details> (height + fade), used on several pages. Does nothing under reduced motion.
export const DETAILS_JS = `(function(){if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
document.addEventListener('click',function(e){var s=e.target.closest('details[data-anim]>summary,details.data>summary');if(!s)return;var d=s.parentElement,c=s.nextElementSibling;if(!c||d.__busy)return;e.preventDefault();d.__busy=1;
var h0=d.offsetHeight;if(!d.open){d.open=true;var h1=d.offsetHeight;var a=d.animate({height:[h0+'px',h1+'px']},{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});c.animate({opacity:[0,1],transform:['translateY(-6px)','none']},{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});d.style.overflow='hidden';a.onfinish=function(){d.style.overflow='';d.__busy=0}}
else{var h1=s.offsetHeight;d.style.overflow='hidden';var a=d.animate({height:[h0+'px',h1+'px']},{duration:280,easing:'cubic-bezier(.65,0,.35,1)'});c.animate({opacity:[1,0]},{duration:200,fill:'forwards'});a.onfinish=function(){d.open=false;d.style.overflow='';d.__busy=0}}});})();`;

// llms.txt at the site root: what is here and where the data is, for language-model readers.
export function renderLlmsTxt() {
  const lines = ['# Loop', '', '> Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Open data (CC BY 4.0).', ''];
  for (const s of SECTIONS) {
    lines.push(`## ${s.en.name}`, '', s.en.line, '', `- Page: ${BASE_URL}${s.id}/ (中文: ${BASE_URL}${s.id}/zh/)`);
    for (const [p, kind] of s.data) lines.push(`- ${kind}: ${BASE_URL}${s.id}/${p}`);
    lines.push('');
  }
  lines.push(`Source: ${REPO_URL}`, '');
  return lines.join('\n');
}
