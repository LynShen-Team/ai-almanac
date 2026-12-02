// API documentation pages: /api/ (English) and /api/zh/ (Chinese). Pre-rendered; the build adds the bar and theme.
import { GROUPS } from './endpoints.mjs';
import { copyButtonHtml } from '../../scripts/ui.mjs';
import { SECTIONS } from '../../scripts/home.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const S = {
  en: {
    lang: 'en',
    title: 'API · Loop',
    h1: 'Open API',
    lede: 'Everything on this site as static JSON, feeds and a calendar. Free, no key, no sign-up.',
    facts: [['No key', 'plain HTTPS GET'], ['CORS open', 'Access-Control-Allow-Origin: *'], ['CC BY 4.0', 'credit “Loop”'], ['Stable v1', 'no breaking changes']],
    base: 'Base URL',
    quick: 'Quick start',
    quickItems: ['Cheapest models with vision, per 1M input tokens (USD equivalent)', 'Is any LLM API down right now?', 'What changed since yesterday'],
    endpoints: 'Endpoints',
    fields: 'Fields',
    updated: 'Updated',
    schema: 'Schema',
    try: 'Open',
    values: 'Values',
    live: 'web server',
    copy: 'Copy',
    copied: 'Copied',
    feeds: 'Feeds',
    feedsLede: 'Subscribe in any reader. English text at feeds/, Chinese at feeds/zh/. Unconfirmed new-model signals have their own feed and are left out of “all”.',
    perProvider: 'Per provider (Atom)',
    rules: 'Rules',
    rulesItems: [
      ['Versioning', 'URLs and fields under <code>/v1/</code> never change incompatibly. New optional fields may appear. A breaking change would go to <code>/v2/</code>, with v1 kept.'],
      ['Reading incrementally', 'There is no query string: to get “changes since T”, fetch <code>changes.json</code> (or this month’s <code>changes/YYYY-MM.json</code>) and keep items with <code>published_at &gt; T</code>. Item ids are stable, so you can also skip ids you have seen.'],
      ['Confirmed and unconfirmed', 'A new model seen on the maker’s own site, docs, SDK or feed is <code>confirmed</code>. Seen only on catalogues (OpenRouter, models.dev, Hugging Face) or forums (Hacker News, V2EX, Juejin, DEV Community) it is <code>unconfirmed</code> until an official source lists it. Prices change only after a person checks the official page.'],
      ['CORS and caching', 'Every file under <code>/v1/</code> is served with <code>Access-Control-Allow-Origin: *</code>, an ETag and Last-Modified, so conditional requests return 304. Please poll no more often than the update times below; the live files at most once a minute.'],
      ['Licence', 'Data CC BY 4.0: use it for anything, including commercially, and credit “Loop” with a link. Each record carries the official source URL it came from.'],
      ['Errors', 'Unknown paths return 404. Live files may be missing for a while; fall back to the build-time file named in the endpoint.'],
    ],
    freq: 'How often sources are read',
    freqCols: ['Source', 'Kind', 'Every'],
    kinds: { official: 'official', aggregator: 'catalogue', forum: 'forum', status: 'status page' },
    openapi: 'OpenAPI 3.1 description',
    more: 'Full list as JSON',
    toc: 'On this page',
    license: 'Code MIT · Data CC BY 4.0',
    desc: 'Free JSON API for LLM API prices, model changes, new models, API status and uptime, AI plans and AI livestreams. No key, CORS open, Atom/RSS/JSON feeds and an iCalendar feed.',
  },
  zh: {
    lang: 'zh-CN',
    title: 'API · Loop',
    h1: '开放接口',
    lede: '本站全部内容都以静态 JSON、订阅源和日历提供。免费，无需密钥，无需注册。',
    facts: [['无需密钥', '直接 HTTPS GET'], ['允许跨域', 'Access-Control-Allow-Origin: *'], ['CC BY 4.0', '署名“Loop”'], ['v1 稳定', '不做破坏性改动']],
    base: '根地址',
    quick: '快速上手',
    quickItems: ['支持图片输入的模型里最便宜的几个（输入价，折合美元）', '现在有没有哪家大模型 API 出故障？', '昨天以来有什么变动'],
    endpoints: '接口列表',
    fields: '字段',
    updated: '更新',
    schema: 'Schema',
    try: '打开',
    values: '可选值',
    live: '网页服务器',
    copy: '复制',
    copied: '已复制',
    feeds: '订阅源',
    feedsLede: '可在任意阅读器订阅。英文在 feeds/，中文在 feeds/zh/。待确认的新模型线索单独一个订阅源，不在“全部”里。',
    perProvider: '按厂商订阅（Atom）',
    rules: '约定',
    rulesItems: [
      ['版本', '<code>/v1/</code> 下的地址和字段不会做不兼容的改动，可能新增可选字段。破坏性改动会放到 <code>/v2/</code>，v1 保留。'],
      ['增量读取', '没有查询参数。要取“某时刻之后的变动”，请读取 <code>changes.json</code>（或本月的 <code>changes/YYYY-MM.json</code>），保留 <code>published_at</code> 大于该时刻的条目。条目 id 稳定，也可以跳过已见过的 id。'],
      ['已确认与待确认', '出现在厂商官网、文档、SDK 或官方订阅源的新模型为 <code>confirmed</code>；只出现在聚合站（OpenRouter、models.dev、Hugging Face）或论坛（Hacker News、V2EX、掘金、DEV 社区）的为 <code>unconfirmed</code>，等官方列出后转为已确认。价格只在人工核对官方页面后才改。'],
      ['跨域与缓存', '<code>/v1/</code> 下所有文件都带 <code>Access-Control-Allow-Origin: *</code>、ETag 和 Last-Modified，条件请求会返回 304。请不要比下面的更新频率更频繁地请求；实时文件最多每分钟一次。'],
      ['许可', '数据采用 CC BY 4.0：可用于任何用途（包括商用），请署名“Loop”并附链接。每条记录都带官方来源地址。'],
      ['错误', '不存在的路径返回 404。实时文件可能暂时缺失，请改用接口说明里的构建版文件。'],
    ],
    freq: '各来源的读取频率',
    freqCols: ['来源', '类别', '间隔'],
    kinds: { official: '官方', aggregator: '聚合站', forum: '论坛', status: '状态页' },
    openapi: 'OpenAPI 3.1 描述',
    more: '完整列表（JSON）',
    toc: '本页',
    license: '代码 MIT · 数据 CC BY 4.0',
    desc: '免费 JSON 接口：大模型 API 价格、模型变动和上新、API 服务状态与可用率、AI 会员套餐和 AI 直播发布会。无需密钥，允许跨域，提供 Atom/RSS/JSON 订阅源和 iCalendar 日历。',
  },
};

const every = (s, lang) => {
  if (s < 120) return lang === 'zh' ? `${s} 秒` : `${s} s`;
  if (s < 3600) return lang === 'zh' ? `${Math.round(s / 60)} 分钟` : `${Math.round(s / 60)} min`;
  return lang === 'zh' ? `${Math.round(s / 3600)} 小时` : `${Math.round(s / 3600)} h`;
};

export function renderDocs({ endpoints, feeds, providers, sources, site, rankings }, lang) {
  const L = S[lang];
  const API = `${site}api/v1/`;
  const rel = lang === 'zh' ? '../../' : '../';
  const curl = (path, jq) => `curl -s ${site}${path}${jq ? ` | jq '${jq}'` : ''}`;
  const quick = [
    curl('api/v1/models/by-capability/vision.json', '[.models[] | select(.price.input > 0) | {key, usd: (.price.usd.input // .price.input)}] | sort_by(.usd) | .[:5]'),
    curl('api/v1/status/live.json', '.providers[] | select(.state != "ok") | {id, state, incidents}'),
    curl('api/v1/changes.json', `.items[] | select(.published_at > "${new Date(Date.now() - 864e5).toISOString().slice(0, 19)}Z") | [.published_at, .type, .title] | @tsv`),
  ];
  const code = (c) => `<div class="code"><pre><code>${esc(c)}</code></pre>${copyButtonHtml(L.copy, L.copied, 'data-k-copy-from="code"', 'cp k-copy')}</div>`;

  const groups = GROUPS.map(([gid, en, zh]) => {
    const eps = endpoints.filter((e) => e.group === gid);
    if (!eps.length || gid === 'feeds') return '';
    const rows = eps
      .map((e) => {
        const href = rel + (e.example || e.path);
        const desc = lang === 'zh' ? e.zh : e.en;
        const schema = e.schema ? (['news', 'events', 'sources'].includes(e.schema) ? `${rel}news/v1/${e.schema}.schema.json` : `${rel}api/v1/schemas/${e.schema}.schema.json`) : e.group === 'rankings' && rankings?.schema ? rel + rankings.path.replace('.json', '.schema.json') : null;
        const tags = [
          `<span>${L.updated}: ${esc(lang === 'zh' ? e.updated[1] : e.updated[0])}</span>`,
          e.live ? `<span class="lv">${L.live}</span>` : '',
          schema ? `<a href="${schema}">${L.schema}</a>` : '',
          e.optional && !rankings ? `<span class="lv">${lang === 'zh' ? '即将提供' : 'coming soon'}</span>` : '',
        ].join('');
        const fields = e.fields.length ? `<p class="fl"><b>${L.fields}</b>${e.fields.map((f) => `<code>${esc(f)}</code>`).join('')}</p>` : '';
        const vals = e.values ? `<p class="fl"><b>${L.values}</b>${e.values.map((v) => `<code>${esc(v)}</code>`).join('')}</p>` : '';
        const id = 'ep-' + e.path.replace(/^api\/v1\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '');
        return `<article class="ep" id="${id}"><h3><span class="get">GET</span><a href="${href}"><code>/${esc(e.path)}</code></a></h3><p class="d">${esc(desc)}</p>${vals}${fields}${code(curl(e.example || e.path, e.jq))}<p class="tg">${tags}</p></article>`;
      })
      .join('');
    return `<section class="grp" id="g-${gid}"><h2>${esc(lang === 'zh' ? zh : en)}</h2>${rows}</section>`;
  }).join('');

  // Every section's own data files, the ones the section pages used to list: all endpoints live on this page only.
  const datasets = SECTIONS.filter((x) => x.data?.length).map((x) => `<div class="ds"><h3>${esc(x[lang].name)}</h3><ul>${x.data
    .map(([path, kind]) => `<li><span class="fmt">${esc(kind)}</span><a href="${rel}${x.id}/${path}"><code>/${esc(x.id + '/' + path)}</code></a>${copyButtonHtml(L.copy, L.copied, `data-k-copy="${esc(site + x.id + '/' + path)}" aria-label="${esc(L.copy)}: ${esc(x.id + '/' + path)}"`, 'k-copy k-copy--bare dcp')}</li>`)
    .join('')}</ul></div>`).join('');
  const feedRows = feeds
    .map(([name, en, zh]) => {
      const pre = lang === 'zh' ? 'zh/' : '';
      return `<tr><td><b>${esc(name)}</b><br><span>${esc(lang === 'zh' ? zh : en)}</span></td><td>${['atom', 'rss', 'json'].map((f) => `<a href="${rel}api/v1/feeds/${pre}${name}.${f}">${f === 'json' ? 'JSON Feed' : f.toUpperCase().replace('ATOM', 'Atom')}</a>`).join(' · ')}</td></tr>`;
    })
    .join('');
  const provFeeds = providers.map((p) => `<a href="${rel}api/v1/feeds/${lang === 'zh' ? 'zh/' : ''}provider/${p}.atom"><code>${esc(p)}</code></a>`).join(' ');

  const freqRows = [
    ...sources.status.map((s) => [s.status_page.replace(/^https:\/\//, '').replace(/\/$/, ''), 'status', s.every]),
    ...sources.signals.map((s) => [s.url.replace(/^https:\/\//, '').replace(/\?.*$/, ''), s.class, s.every]),
  ]
    .map(([u, k, e]) => `<tr><td><code>${esc(u)}</code></td><td>${esc(L.kinds[k] || k)}</td><td class="n">${every(e, lang)}</td></tr>`)
    .join('');

  const toc = [
    ['quick', L.quick],
    ['datasets', lang === 'zh' ? '各栏目数据文件' : 'Section datasets'],
    ...GROUPS.filter(([g]) => g !== 'feeds' && endpoints.some((e) => e.group === g)).map(([g, en, zh]) => [`g-${g}`, lang === 'zh' ? zh : en]),
    ['feeds', L.feeds],
    ['rules', L.rules],
    ['freq', L.freq],
  ]
    .map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`)
    .join('');

  return `<!doctype html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.desc)}">
<link rel="canonical" href="${site}api/${lang === 'zh' ? 'zh/' : ''}">
<link rel="alternate" hreflang="en" href="${site}api/">
<link rel="alternate" hreflang="zh-CN" href="${site}api/zh/">
<link rel="alternate" type="application/json" href="${API}index.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta name="color-scheme" content="light dark">
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="hero rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p>
<div class="base"><span>${L.base}</span><code>${esc(API)}</code></div>
<ul class="facts">${L.facts.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul></div>
<div class="layout"><nav class="toc" aria-label="${esc(L.toc)}"><p>${L.toc}</p>${toc}<p class="sep"></p><a href="${rel}api/v1/openapi.json">${L.openapi}</a><a href="${rel}api/v1/index.json">${L.more}</a></nav>
<div class="body">
<section id="quick" class="grp"><h2>${L.quick}</h2>${quick.map((c, i) => `<p class="q">${esc(L.quickItems[i])}</p>${code(c)}`).join('')}</section>
<section id="datasets" class="grp"><h2>${lang === 'zh' ? '各栏目数据文件' : 'Section datasets'}</h2><p class="d">${lang === 'zh' ? '每个栏目的完整数据：JSON、CSV、Schema、订阅源和日历，地址都以 ' + esc(site) + ' 开头。复制得到完整地址。' : 'The full data of each section: JSON, CSV, schemas, feeds and calendars, all under ' + esc(site) + '. Copy gives the full URL.'}</p><div class="dss">${datasets}</div></section>
${groups}
<section id="feeds" class="grp"><h2>${L.feeds}</h2><p class="d">${esc(L.feedsLede)}</p><div class="tw"><table class="ft">${feedRows}</table></div><p class="d">${L.perProvider}</p><p class="pf">${provFeeds}</p><p class="d">${lang === 'zh' ? '活动日历' : 'Events calendar'}: <a href="${rel}api/v1/events.ics"><code>/api/v1/events.ics</code></a></p></section>
<section id="rules" class="grp"><h2>${L.rules}</h2><dl class="rules">${L.rulesItems.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl></section>
<section id="freq" class="grp"><h2>${L.freq}</h2><div class="tw tall"><table class="fq"><thead><tr>${L.freqCols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${freqRows}</tbody></table></div></section>
</div></div>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="https://github.com/LynShen-Team/loop">GitHub</a><span>Made by LynShen-Team</span></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}

const CSS = `*{box-sizing:border-box}body{margin:0;color:var(--aa-ink);font:15px/1.6 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit}.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
code{font:12.5px/1.5 var(--aa-mono)}
.hero{padding:clamp(28px,6vh,56px) 0 22px;border-bottom:1px solid var(--aa-rule)}
h1{font:600 clamp(36px,5vw,56px)/1.05 var(--aa-serif);letter-spacing:-.02em;margin:0 0 10px}
.lede{color:var(--aa-ink-2);margin:0 0 18px;font-size:17px;max-width:36em}
.base{display:inline-flex;align-items:center;gap:12px;max-width:100%;padding:10px 14px;border-radius:12px;background:var(--aa-card);border:1px solid var(--aa-rule);box-shadow:var(--aa-shadow)}
.base span{font-size:12.5px;color:var(--aa-ink-3);white-space:nowrap}.base code{font-size:14px;word-break:break-all}
.facts{list-style:none;padding:0;margin:18px 0 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.facts li{display:flex;flex-direction:column;gap:2px;padding:10px 0 0;border-top:2px solid var(--aa-ink)}
.facts b{font:600 16px/1.2 var(--aa-serif)}.facts span{font-size:12.5px;color:var(--aa-ink-3);word-break:break-word}
.layout{display:grid;grid-template-columns:200px minmax(0,1fr);gap:40px;padding-top:12px}
.toc{position:sticky;top:calc(var(--aa-bar-h) + 16px);align-self:start;display:flex;flex-direction:column;gap:2px;font-size:13.5px;max-height:calc(100vh - var(--aa-bar-h) - 32px);overflow:auto}
.toc p{margin:12px 0 6px;font-size:12px;color:var(--aa-ink-3)}.toc .sep{border-top:1px solid var(--aa-rule);margin:10px 0 6px}
.toc a{color:var(--aa-ink-2);text-decoration:none;padding:4px 0}.toc a:hover{color:var(--aa-ink)}
.grp{padding:18px 0 8px;scroll-margin-top:calc(var(--aa-bar-h) + 12px)}
h2{font:600 24px/1.2 var(--aa-serif);margin:8px 0 14px}
.q{margin:12px 0 6px;color:var(--aa-ink-2);font-size:14px}
.ep{padding:16px 0 14px;border-top:1px solid var(--aa-rule);scroll-margin-top:calc(var(--aa-bar-h) + 12px)}
.ep h3{margin:0 0 6px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-weight:500}
.ep h3 a{text-decoration:none}.ep h3 a:hover code{text-decoration:underline;text-underline-offset:3px}.ep h3 code{font-size:14px;word-break:break-all}
.get{font:600 11px/1 var(--aa-mono);letter-spacing:.04em;padding:4px 7px;border-radius:6px;background:var(--aa-ink);color:var(--aa-bg)}
.d{margin:0 0 8px;color:var(--aa-ink-2);font-size:14px;max-width:52em}
.fl{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:0 0 8px;font-size:12.5px}
.fl b{font-weight:600;color:var(--aa-ink-3);margin-right:4px}.fl code{padding:1px 6px;border-radius:5px;background:var(--aa-bg-2);font-size:12px}
.code{position:relative;margin:0 0 8px}
.code pre{margin:0;padding:11px 74px 11px 14px;border-radius:10px;background:var(--aa-card);border:1px solid var(--aa-rule);overflow-x:auto;white-space:pre-wrap;overflow-wrap:anywhere}
.cp{position:absolute;top:6px;right:6px;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:7px;border:1px solid var(--aa-rule);background:var(--aa-bg);color:var(--aa-ink-2);font:12px var(--aa-sans);cursor:pointer}.cp:hover{color:var(--aa-ink)}
.tg{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;font-size:12px;color:var(--aa-ink-3)}.tg a{text-decoration:none}.tg a:hover{color:var(--aa-ink)}
.lv{color:var(--aa-warn-ink);background:var(--aa-warn-bg);padding:0 6px;border-radius:5px}
.tw{overflow-x:auto;border:1px solid var(--aa-rule);border-radius:12px;background:var(--aa-card);margin:0 0 12px}
.tw.tall{max-height:420px;overflow:auto}
table{border-collapse:collapse;width:100%;font-size:13.5px}
td,th{padding:9px 14px;border-top:1px solid var(--aa-rule);text-align:left;vertical-align:top}tr:first-child td{border-top:0}
th{position:sticky;top:0;background:var(--aa-card);font-weight:600;font-size:12.5px;color:var(--aa-ink-3);border-top:0;box-shadow:inset 0 -1px var(--aa-rule)}
.ft td span{color:var(--aa-ink-3);font-size:12.5px}.ft a{text-decoration:none;white-space:nowrap}.ft a:hover{text-decoration:underline}
.fq td.n{white-space:nowrap;font-variant-numeric:tabular-nums}.fq code{word-break:break-all}
.pf{display:flex;flex-wrap:wrap;gap:6px}.pf a{text-decoration:none;padding:2px 8px;border:1px solid var(--aa-rule);border-radius:999px}.pf a:hover{background:var(--aa-hover)}
.rules{margin:0}.rules dt{font-weight:600;margin:14px 0 2px}.rules dd{margin:0;color:var(--aa-ink-2);font-size:14px;max-width:52em}
.rules code{padding:1px 5px;border-radius:5px;background:var(--aa-bg-2)}
footer{margin-top:40px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .6s var(--aa-ease) both}@keyframes rise{from{opacity:0;transform:translateY(12px)}}
.dss{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.ds{padding:14px 16px 8px;border:1px solid var(--aa-rule);border-radius:14px;background:var(--aa-card)}
.ds h3{font:600 16px/1.3 var(--aa-serif);margin:0 0 6px}
.ds ul{list-style:none;margin:0;padding:0}
.ds li{display:grid;grid-template-columns:78px minmax(0,1fr) auto;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--aa-rule)}
.ds .fmt{font-size:12px;color:var(--aa-ink-3)}.ds a{text-decoration:none;min-width:0}.ds code{font-size:12px;word-break:break-all;color:var(--aa-ink-2)}.ds a:hover code{color:var(--aa-ink)}
.dcp{min-height:28px!important;padding:0 10px!important;font-size:12px!important}
@media (max-width:900px){.layout{grid-template-columns:minmax(0,1fr);gap:0}.toc{position:sticky;top:var(--aa-bar-h);z-index:5;flex-direction:row;gap:6px;max-height:none;overflow-x:auto;padding:10px 0;margin:0 -2px;background:color-mix(in srgb,var(--aa-bg) 88%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);scrollbar-width:none}.toc p,.toc .sep{display:none}.toc a{flex:none;padding:5px 12px;border:1px solid var(--aa-rule);border-radius:999px;background:var(--aa-card);font-size:13px;white-space:nowrap}.dss{grid-template-columns:minmax(0,1fr)}.ds li{grid-template-columns:minmax(0,1fr) auto}.ds .fmt{grid-column:1/-1}.facts{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){.rise{animation:none}}`;

// Copying is the control kit's (data-k-copy-from on the button, scripts/ui/kit.js).
const JS = '';
