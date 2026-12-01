// Home page, the site-wide theme and the one navigation bar shared by every page of the site.
// Links between pages are relative, so the site works at any base path or domain.
import { flagships, priceOf, money } from '../prices/site/src/lib/metrics.js';

export const BASE_URL = (process.env.BASE_URL || 'https://loop.firmiana.si/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

export const SECTIONS = [
  {
    id: 'prices',
    liveFx: true,
    en: { name: 'API prices', line: 'Official per-token prices of LLM APIs, with a source link for every price.' },
    zh: { name: 'API 价格', line: '各家大模型 API 的官方价格，每个价格都附官网来源。' },
    data: [['v1/models.json', 'JSON'], ['v1/models.csv', 'CSV'], ['v1/models.schema.json', 'Schema']],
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
    data: [['v1/incidents.json', 'JSON'], ['v1/incidents.csv', 'CSV'], ['v1/daily.csv', 'CSV · daily'], ['v1/incidents.schema.json', 'Schema']],
  },
  {
    id: 'papers',
    liveFx: false,
    en: { name: 'Papers', line: 'Top papers of the day on Hugging Face, and new arXiv papers in AI.' },
    zh: { name: '论文', line: 'Hugging Face 每日热门论文，和 arXiv 上 AI 方向的新论文。' },
    data: [['v1/papers.json', 'JSON'], ['v1/hf-daily.csv', 'CSV · Daily Papers'], ['v1/arxiv.csv', 'CSV · arXiv'], ['v1/papers.schema.json', 'Schema']],
  },
  {
    id: 'deprecations',
    liveFx: false,
    en: { name: 'Deprecations', line: 'When each LLM API model shuts down and what to move to, from official deprecation pages.' },
    zh: { name: '停用日历', line: '各家大模型 API 的下线日期和替代模型，只取官方停用公告。' },
    data: [['v1/deprecations.json', 'JSON'], ['v1/deprecations.csv', 'CSV'], ['v1/deprecations.ics', 'iCalendar'], ['v1/feed.xml', 'Atom'], ['v1/deprecations.schema.json', 'Schema']],
  },
  {
    id: 'filings',
    liveFx: false,
    en: { name: 'China filings', line: 'Generative AI services filed or registered with the Cyberspace Administration of China.' },
    zh: { name: '备案清单', line: '国家网信办公布的生成式人工智能服务备案和登记信息。' },
    data: [['v1/filings.json', 'JSON'], ['v1/filings.csv', 'CSV'], ['v1/filings.schema.json', 'Schema']],
  },
  {
    // Keep after the sections it reads (prices, plans, status, deprecations): it builds its feed from their output.
    id: 'push',
    liveFx: false,
    en: { name: 'Push', line: 'New models, price changes, retirements and major outages, sent to your group or channel.' },
    zh: { name: '订阅推送', line: '上新、调价、下架和重大故障，推到你的群和频道。' },
    data: [['v1/events.json', 'JSON · changes'], ['v1/events.xml', 'Atom'], ['v1/events.schema.json', 'Schema']],
  },
  {
    id: 'opensource',
    liveFx: false,
    en: { name: 'Open source', line: 'AI repositories gaining the most GitHub stars, and new models on Hugging Face and Ollama.' },
    zh: { name: '开源动态', line: 'GitHub 涨星最快的 AI 仓库，Hugging Face 和 Ollama 的新模型。' },
    data: [['v1/opensource.json', 'JSON'], ['v1/github-stars.csv', 'CSV · GitHub'], ['v1/opensource.schema.json', 'Schema']],
  },
  {
    id: 'capabilities',
    liveFx: false,
    en: { name: 'Capabilities', line: 'What each LLM API supports, how it treats your data, and its rate limits. Official docs only.' },
    zh: { name: '能力与限制', line: '各家模型和 API 支持什么、怎么对待数据、速率限制多少。只收官方文档。' },
    data: [['v1/capabilities.json', 'JSON'], ['v1/models.csv', 'CSV · models'], ['v1/rate-limits.csv', 'CSV · rate limits'], ['v1/capabilities.schema.json', 'Schema']],
  },
];

const T = {
  en: {
    lang: 'en',
    title: 'AI Almanac — LLM API prices, AI plans and API status',
    brand: 'AI Almanac',
    h1: 'AI Almanac',
    lede: 'Official LLM API prices, consumer AI plans, and API incidents and uptime. Official sources only, all open data.',
    other: '中文',
    otherShort: '中',
    theme: 'Switch light or dark theme',
    now: 'Last 24 hours',
    calm: 'No provider reported an incident.',
    hot: (n) => (n === 1 ? '1 provider reported incidents' : `${n} providers reported incidents`),
    ongoing: 'ongoing',
    cheapest: 'Cheapest flagships, blended per 1M tokens',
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
      status: (d) => `${d.providers.filter((p) => p.status_page).length} status pages · every 30 min`,
      papers: (d) => `${d.hf_daily[0]?.papers.length ?? 0} on Daily Papers · ${d.arxiv.papers.length} new on arXiv`,
      deprecations: (d) => `${d.records.filter((r) => r.status === 'upcoming' && r.kind === 'model').length} upcoming · ${d.vendors.length} vendors`,
      push: (d) => `${d.events.filter((e) => e.phase !== 'resolved').length} events in 30 days · Feishu, DingTalk, WeCom, Telegram, Discord, webhook`,
      opensource: (d) => `${d.github.repos.length} repositories · ${d.huggingface.new.length} new HF models`,
      capabilities: (d) => `${d.providers.length} providers · ${d.providers.reduce((n, p) => n + p.models.length, 0)} models`,
      filings: (d) => `${d.totals.filing} filed · ${d.totals.registration} registered`,
    },
    soon: 'Next shutdowns',
    inDays: (n) => (n === 0 ? 'today' : `${n} d`),
    data: 'Data URLs: JSON and CSV',
    updated: 'Updated',
    license: 'Code MIT · Data CC BY 4.0',
    desc: 'Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Free JSON and CSV.',
  },
  zh: {
    lang: 'zh-CN',
    title: 'AI 年鉴 — 大模型 API 价格、AI 会员套餐和服务状态',
    brand: 'AI 年鉴',
    h1: 'AI 年鉴',
    lede: '大模型 API 官方价格、AI 会员套餐、API 故障与可用率。只收官方来源，数据全部开放。',
    other: 'English',
    otherShort: 'EN',
    theme: '切换浅色或深色',
    now: '过去 24 小时',
    calm: '各家官方都没有报告事故。',
    hot: (n) => `${n} 家报告了事故`,
    ongoing: '进行中',
    cheapest: '最便宜的旗舰模型，每百万 token 综合价',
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
      status: (d) => `${d.providers.filter((p) => p.status_page).length} 个官方状态页 · 每 30 分钟更新`,
      papers: (d) => `每日论文 ${d.hf_daily[0]?.papers.length ?? 0} 篇 · arXiv 新论文 ${d.arxiv.papers.length} 篇`,
      deprecations: (d) => `${d.records.filter((r) => r.status === 'upcoming' && r.kind === 'model').length} 项即将停用 · ${d.vendors.length} 家厂商`,
      push: (d) => `近 30 天 ${d.events.filter((e) => e.phase !== 'resolved').length} 条 · 飞书、钉钉、企业微信、Telegram、Discord、Webhook`,
      opensource: (d) => `${d.github.repos.length} 个仓库 · ${d.huggingface.new.length} 个 HF 新模型`,
      capabilities: (d) => `${d.providers.length} 家厂商 · ${d.providers.reduce((n, p) => n + p.models.length, 0)} 个模型`,
      filings: (d) => `备案 ${d.totals.filing} 款 · 登记 ${d.totals.registration} 款`,
    },
    soon: '最近要停用的模型',
    inDays: (n) => (n === 0 ? '今天' : `${n} 天`),
    data: '数据地址：JSON 和 CSV',
    updated: '更新于',
    license: '代码 MIT · 数据 CC BY 4.0',
    desc: '大模型 API 官方价格、AI 会员套餐价格和用量、各家 API 的官方故障记录与可用率。可下载 JSON 和 CSV。',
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

// ---------------------------------------------------------------- theme
// One palette for the whole site: warm paper and ink, after the owner's own site; a soft charcoal night theme.
// Light is the default; the reader's system setting is followed and can be overridden by the switch in the bar.
const LIGHT = `--aa-bg:#f4f1ea;--aa-bg-2:#ebe6db;--aa-card:#fbf9f4;--aa-ink:#24201b;--aa-ink-2:#565048;--aa-ink-3:#736b61;--aa-rule:#e3ddd1;--aa-rule-2:#cfc6b6;--aa-hover:#f0ebe1;--aa-track:#e9e3d7;
--aa-s-a:#008a9e;--aa-s-b:#c9702a;--aa-s-off:#cfc6b6;--aa-value:rgb(0 138 158 / 7%);
--aa-ok:#3d9a5b;--aa-st1:#e2bd4f;--aa-st2:#d4622a;--aa-st3:#9a2a2c;--aa-nodata:#e3ddd1;
--aa-warn-ink:#8a5208;--aa-warn-bg:#f6ead2;--aa-shadow:0 1px 2px rgb(60 45 25 / 5%),0 12px 32px -18px rgb(60 45 25 / 22%);
--aa-grain-o:.55;--aa-mist:rgb(255 255 255 / 70%);--aa-mist-2:rgb(222 214 198 / 55%);color-scheme:light`;
const DARK = `--aa-bg:#211f1c;--aa-bg-2:#2f2b27;--aa-card:#2a2724;--aa-ink:#ede6da;--aa-ink-2:#c4bcae;--aa-ink-3:#9d9486;--aa-rule:#3a3631;--aa-rule-2:#4b463f;--aa-hover:#322e2a;--aa-track:#3a3631;
--aa-s-a:#239aa8;--aa-s-b:#d07a35;--aa-s-off:#4b463f;--aa-value:rgb(35 154 168 / 9%);
--aa-ok:#43a063;--aa-st1:#e6c86a;--aa-st2:#e0823e;--aa-st3:#b3302c;--aa-nodata:#3a3631;
--aa-warn-ink:#e7b565;--aa-warn-bg:#3a2f1f;--aa-shadow:0 1px 2px rgb(0 0 0 / 25%),0 14px 34px -18px rgb(0 0 0 / 45%);
--aa-grain-o:.35;--aa-mist:rgb(255 248 235 / 5%);--aa-mist-2:rgb(255 240 215 / 4%);color-scheme:dark`;

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .22 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const THEME_CSS = (root) => `@font-face{font-family:"Source Serif 4";src:url("${root}_shared/source-serif-4.woff2") format("woff2-variations");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
:root{${LIGHT};--aa-serif:"Source Serif 4","Songti SC","STSong","Noto Serif SC","Source Han Serif SC","Noto Serif CJK SC","SimSun",Georgia,serif;--aa-sans:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",Roboto,sans-serif;--aa-mono:"DM Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--aa-ease:cubic-bezier(.22,1,.36,1);--aa-ease-io:cubic-bezier(.65,0,.35,1);--aa-maxw:1200px;--aa-gutter:clamp(16px,4vw,40px);--aa-bar-h:56px;scroll-padding-top:calc(var(--aa-bar-h) + 12px)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${DARK}}}
:root[data-theme=dark]{${DARK}}
html{background:var(--aa-bg)}
body{background:transparent!important}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:${GRAIN};opacity:var(--aa-grain-o)}
.aa-mist{position:fixed;z-index:-2;inset:-20vh -20vw auto;height:90vh;pointer-events:none;background:radial-gradient(40% 45% at 22% 40%,var(--aa-mist),transparent 70%),radial-gradient(35% 40% at 78% 30%,var(--aa-mist-2),transparent 70%),radial-gradient(30% 35% at 55% 70%,var(--aa-mist),transparent 70%);animation:aa-drift 38s var(--aa-ease-io) infinite alternate;will-change:transform}
@keyframes aa-drift{from{transform:translate3d(-4vw,0,0) scale(1)}to{transform:translate3d(5vw,3vh,0) scale(1.08)}}
::selection{background:color-mix(in srgb,var(--aa-s-a) 22%,transparent);color:var(--aa-ink)}
html{scrollbar-color:var(--aa-rule-2) transparent;accent-color:var(--aa-ink);caret-color:var(--aa-ink)}
.aa-bar{position:sticky;top:0;z-index:60;background:var(--aa-bg);font:14px/1 var(--aa-sans);view-transition-name:aa-bar;transition:box-shadow .3s var(--aa-ease)}
.aa-bar.is-scrolled{box-shadow:0 1px 0 var(--aa-rule),0 8px 24px -20px rgb(40 30 15 / 35%)}
.aa-bar__in{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto;height:var(--aa-bar-h);display:flex;align-items:center;gap:6px}
.aa-bar a,.aa-bar button{color:var(--aa-ink-2);text-decoration:none;white-space:nowrap;background:none;border:0;font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 10px;border-radius:999px;transition:color .2s var(--aa-ease),background-color .2s var(--aa-ease)}
.aa-bar a:hover,.aa-bar button:hover{color:var(--aa-ink)}
.aa-bar a.aa-brand{color:var(--aa-ink);font:600 19px/1 var(--aa-serif);letter-spacing:-.01em;padding-left:0;margin-right:18px;gap:9px}
.aa-brand svg{flex:none}
.aa-nav{position:relative;display:flex;align-items:center;height:100%}
.aa-nav a{height:100%;border-radius:0;padding:0 12px}
.aa-nav a[aria-current]{color:var(--aa-ink);font-weight:600}
.aa-ind{position:absolute;left:0;bottom:10px;height:2px;width:0;border-radius:2px;background:var(--aa-ink);view-transition-name:aa-ind;pointer-events:none;transition:transform .45s var(--aa-ease),width .45s var(--aa-ease),opacity .2s}
.aa-sp{flex:1}
.aa-side{display:flex;align-items:center;gap:2px}
.aa-side a:hover,.aa-side button:hover{background:var(--aa-hover)}
.aa-ico{width:16px;height:16px;flex:none}
.aa-theme .aa-sun{display:none}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .aa-theme .aa-sun{display:block}:root:not([data-theme=light]) .aa-theme .aa-moon{display:none}}
:root[data-theme=dark] .aa-theme .aa-sun{display:block}:root[data-theme=dark] .aa-theme .aa-moon{display:none}
.aa-short{display:none}
@media (max-width:720px){.aa-bar a.aa-brand{margin-right:2px}.aa-brand span,.aa-gh span,.aa-long{display:none}.aa-short{display:inline}.aa-nav a{padding:0 8px;font-size:13.5px}.aa-bar a,.aa-bar button{padding:0 7px}.aa-bar__in{gap:2px}.aa-nav{flex:1 1 auto;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent)}.aa-nav::-webkit-scrollbar{display:none}.aa-sp{display:none}}
@view-transition{navigation:auto}
::view-transition-old(root){animation:aa-vt-out .22s var(--aa-ease-io) both}
::view-transition-new(root){animation:aa-vt-in .5s var(--aa-ease) both}
::view-transition-group(aa-ind){animation-duration:.5s;animation-timing-function:var(--aa-ease)}
@keyframes aa-vt-out{to{opacity:0;transform:translateY(-6px)}}
@keyframes aa-vt-in{from{opacity:0;transform:translateY(14px)}}
@media (prefers-reduced-motion:reduce){.aa-mist{animation:none}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}.aa-ind{transition:none}}`;

// Runs in <head>: the stored theme applies before the first paint.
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

const MARK = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><rect x="2" y="11" width="3.2" height="7" rx="1" fill="currentColor" opacity=".45"/><rect x="8.4" y="6.5" width="3.2" height="11.5" rx="1" fill="currentColor" opacity=".7"/><rect x="14.8" y="2" width="3.2" height="16" rx="1" fill="currentColor"/></svg>`;
const GH = `<svg class="aa-ico" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"/></svg>`;
const THEME_ICONS = `<svg class="aa-ico aa-moon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg><svg class="aa-ico aa-sun" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;

// The one bar: site name, the three sections, theme, language, GitHub. Same markup on every page.
export function topBar(lang, current) {
  const t = T[lang];
  const other = lang === 'zh' ? 'en' : 'zh';
  const links = SECTIONS.map((s) => `<a href="${rel(lang, current, lang, s.id)}"${s.id === current ? ' aria-current="page"' : ''}>${esc(s[lang].name)}</a>`).join('');
  return `<div class="aa-mist" aria-hidden="true"></div><header class="aa-bar"><div class="aa-bar__in"><a class="aa-brand" href="${rel(lang, current, lang, null)}">${MARK}<span>${esc(t.brand)}</span></a><nav class="aa-nav" aria-label="${esc(t.brand)}">${links}<span class="aa-ind" aria-hidden="true"></span></nav><span class="aa-sp"></span><div class="aa-side"><button type="button" class="aa-theme" aria-label="${esc(t.theme)}" title="${esc(t.theme)}">${THEME_ICONS}</button><a class="lang" href="${rel(lang, current, other, current)}" hreflang="${other === 'zh' ? 'zh-CN' : 'en'}" data-lang="${other}"><span class="aa-long">${t.other}</span><span class="aa-short">${t.otherShort}</span></a><a class="aa-gh" href="${REPO_URL}">${GH}<span>GitHub</span></a></div></div></header><script>${BAR_JS}</script>`;
}

// ---------------------------------------------------------------- home
const CSS = `*{box-sizing:border-box}body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.hero{padding:clamp(36px,7vh,72px) 0 28px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 40px;align-items:end}
h1{font:600 clamp(40px,6vw,68px)/1.02 var(--aa-serif);letter-spacing:-.02em;margin:0 0 14px}
.lede{color:var(--aa-ink-2);margin:0;max-width:34em;font-size:17px}
.upd{color:var(--aa-ink-3);font-size:13px;margin:0;font-variant-numeric:tabular-nums;white-space:nowrap}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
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
@media (max-width:900px){.cards{grid-template-columns:1fr}.hero{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.enter{animation:none}.sec::before,.sec h2 svg{transition:none}}`;

const ARROW = `<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function renderHome(data, lang) {
  const t = T[lang];
  const url = `${BASE_URL}${lang === 'zh' ? 'zh/' : ''}`;
  const root = rootOf(lang, null);
  const link = (id) => rel(lang, null, lang, id);
  const st = data.status;

  // Status card: who reported incidents in the last 24 hours.
  let status = '';
  if (st) {
    const since = Date.parse(st.generated_at) - 86400000;
    const rank = { critical: 3, major: 2, minor: 1 };
    const hot = new Map();
    for (const i of st.incidents) {
      if (i.severity === 'none') continue;
      if (!(i.ongoing || Date.parse(i.resolved_at) > since)) continue;
      const h = hot.get(i.provider) || { n: 0, sev: 'unknown', live: false };
      h.n++;
      if ((rank[i.severity] || 0) > (rank[h.sev] || 0)) h.sev = i.severity;
      if (i.ongoing) h.live = true;
      hot.set(i.provider, h);
    }
    const names = new Map(st.providers.map((p) => [p.id, p.name]));
    const list = [...hot].sort((a, b) => b[1].live - a[1].live || b[1].n - a[1].n).slice(0, 4);
    status = hot.size
      ? `<p class="k">${t.now} · ${t.hot(hot.size)}</p><ul>${list
          .map(([id, h]) => `<li><span><i class="dot ${h.sev}"></i>${esc(names.get(id))}${h.live ? ` <em class="live">${t.ongoing}</em>` : ''}</span><b>${h.n}</b></li>`)
          .join('')}</ul>`
      : `<p class="k">${t.now}</p><div class="calm"><i class="dot ok"></i>${t.calm}</div>`;
  }

  // Prices card: the three cheapest flagships.
  let prices = '';
  if (data.prices) {
    const cur = lang === 'zh' ? 'CNY' : 'USD';
    const rows = flagships(data.prices.models)
      .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
      .filter((r) => r.p)
      .sort((a, b) => a.p.v - b.p.v)
      .slice(0, 4);
    prices = `<p class="k">${t.cheapest}</p><ul>${rows
      .map(({ m, p }) => `<li><span><img src="${root}prices/icons/${m.provider}.svg" alt="" width="16" height="16" loading="lazy" onerror="this.remove()">${esc(m.name)}</span><b>${esc(money(p.v, cur, p.conv))}</b></li>`)
      .join('')}</ul>`;
  }

  // Plans card: what about 20 USD a month buys.
  let plans = '';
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

  const body = { prices, plans, status, papers, deprecations, push, opensource, capabilities, filings };
  const secs = SECTIONS.map((s, i) => {
    const d = data[s.id];
    const n = d ? t.stats[s.id](d) : '';
    return `<a class="sec enter" style="--i:${i + 1}" href="${link(s.id)}"><h2>${esc(s[lang].name)}${ARROW}</h2><p class="l">${esc(s[lang].line)}</p>${body[s.id] || ''}<span class="n">${esc(n)}</span></a>`;
  }).join('');
  const rows = SECTIONS.flatMap((s) =>
    s.data.map(([p, kind]) => `<tr><td>${esc(s[lang].name)} · ${esc(kind)}</td><td><a href="${root}${s.id}/${p}"><code>${BASE_URL}${s.id}/${p}</code></a></td></tr>`),
  ).join('');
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
<meta name="theme-color" content="#f4f1ea" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#211f1c" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='1' y='9' width='3' height='6' fill='%23a59c8c'/%3E%3Crect x='6.5' y='5' width='3' height='10' fill='%23a59c8c'/%3E%3Crect x='12' y='2' width='3' height='13' fill='%2324201b'/%3E%3C/svg%3E">
<link rel="preload" href="${root}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>
<script>${THEME_HEAD_JS}</script>
<script type="application/ld+json">${ld}</script>
<style>${THEME_CSS(root)}\n${CSS}</style>
</head>
<body>
${topBar(lang, null)}
<main class="wrap">
<div class="hero"><div class="enter"><h1>${esc(t.h1)}</h1><p class="lede">${esc(t.lede)}</p></div><p class="upd enter">${t.updated} ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</p></div>
<div class="cards">${secs}</div>
<details class="data enter" style="--i:4"><summary><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>${t.data}</summary><div class="data-in"><table>${rows}</table></div></details>
</main>
<footer><div class="wrap"><span>${t.license}</span><a href="${REPO_URL}">GitHub</a><span>${t.updated} ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</span><span>Made by LynShen-Team</span></div></footer>
<script>${DETAILS_JS}</script>
</body>
</html>
`;
}

// Smooth open and close for <details> (height + fade), used on several pages. Does nothing under reduced motion.
export const DETAILS_JS = `(function(){if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
document.addEventListener('click',function(e){var s=e.target.closest('details[data-anim]>summary,details.data>summary');if(!s)return;var d=s.parentElement,c=s.nextElementSibling;if(!c||d.__busy)return;e.preventDefault();d.__busy=1;
var h0=d.offsetHeight;if(!d.open){d.open=true;var h1=d.offsetHeight;var a=d.animate({height:[h0+'px',h1+'px']},{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});c.animate({opacity:[0,1],transform:['translateY(-6px)','none']},{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});d.style.overflow='hidden';a.onfinish=function(){d.style.overflow='';d.__busy=0}}
else{var h1=s.offsetHeight;d.style.overflow='hidden';var a=d.animate({height:[h0+'px',h1+'px']},{duration:280,easing:'cubic-bezier(.65,0,.35,1)'});c.animate({opacity:[1,0]},{duration:200,fill:'forwards'});a.onfinish=function(){d.open=false;d.style.overflow='';d.__busy=0}}});})();`;

// llms.txt at the site root: what is here and where the data is, for language-model readers.
export function renderLlmsTxt() {
  const lines = ['# AI Almanac', '', '> Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Open data (CC BY 4.0).', ''];
  for (const s of SECTIONS) {
    lines.push(`## ${s.en.name}`, '', s.en.line, '', `- Page: ${BASE_URL}${s.id}/ (中文: ${BASE_URL}${s.id}/zh/)`);
    for (const [p, kind] of s.data) lines.push(`- ${kind}: ${BASE_URL}${s.id}/${p}`);
    lines.push('');
  }
  lines.push(`Source: ${REPO_URL}`, '');
  return lines.join('\n');
}
