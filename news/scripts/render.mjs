// The Latest page (English at /news/, Chinese at /news/zh/): coming-up livestreams and events, then every item
// newest first, filterable by type. Pre-rendered; a few lines of script add local times, countdowns and the filter.
import { SITE } from './lib.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MAX_ITEMS = 300;

export const GROUPS = [
  ['all', 'All', '全部', null],
  ['models', 'New models', '新模型', ['new-model']],
  ['prices', 'Prices', '价格', ['price-change', 'upcoming-price', 'removed', 'deprecation', 'platform-listing']],
  ['incidents', 'Incidents', '故障', ['incident-opened', 'incident-resolved']],
  ['plans', 'Plans', '套餐', ['plan-change']],
  ['posts', 'Official posts', '官方发布', ['release-note']],
  ['community', 'Community', '社区', ['discussion']],
  ['releases', 'Open-source releases', '开源发布', ['sdk-release']],
  ['media', 'Media & research', '媒体 / 研究', ['article']],
  ['events', 'Livestreams & events', '直播 / 发布会', ['event']],
  ['policy', 'Policy & filings', '政策 / 备案', ['policy', 'filing']],
];
export const groupOf = (type) => GROUPS.find((g) => g[3]?.includes(type))?.[0] || 'other';

export const TYPE_LABEL = {
  'new-model': ['New model', '新模型'],
  'price-change': ['Price', '调价'],
  'upcoming-price': ['Announced price', '预告调价'],
  removed: ['Removed', '下架'],
  deprecation: ['Status', '状态变化'],
  'platform-listing': ['Platform', '平台上架'],
  'plan-change': ['Plan', '套餐'],
  'incident-opened': ['Incident', '故障'],
  'incident-resolved': ['Resolved', '恢复'],
  'release-note': ['Official', '官方'],
  discussion: ['Community', '社区'],
  'sdk-release': ['Release', '版本发布'],
  article: ['Media', '媒体'],
  event: ['Event', '活动'],
  policy: ['Policy', '政策法规'],
  filing: ['Filing', '备案'],
};

const S = {
  en: {
    lang: 'en',
    title: 'Latest · Loop',
    h1: 'Latest',
    lede: 'New models, price changes, major incidents, official release notes, livestreams and the most discussed community posts, newest first. Items marked unconfirmed were seen only on catalogues or forums.',
    srcAll: 'All sources',
    srcLabel: 'Source',
    pvAll: 'All makers',
    pvLabel: 'Maker',
    updated: 'Updated',
    soon: 'Coming up',
    soonNone: 'No livestream or event scheduled in the coming weeks.',
    live: 'Live now',
    upcoming: 'Starts in',
    sideWeek: 'Last 7 days',
    sideH: 'Last 30 days by kind',
    sideNew: 'new models',
    sidePrice: 'price changes',
    sideInc: 'incidents',
    dates: 'Dates',
    beijing: 'Beijing',
    yours: 'your time',
    watch: (h) => `Watch on ${h}`,
    play: 'Play here',
    page: 'Official page',
    unconfirmed: 'unconfirmed',
    confirmed: 'confirmed',
    empty: 'Nothing of this kind in the list.',
    feeds: 'Follow',
    feedsLine: 'Atom, RSS and JSON feeds of everything on this page, and per type and provider. Calendar of events:',
    api: 'API documentation',
    more: (n) => `Showing the latest ${n}. Everything is in`,
    license: 'Code MIT · Data CC BY 4.0',
    source: 'GitHub',
    desc: 'New AI models, LLM API price changes, major incidents, official release notes and AI livestreams, from official sources first. Free feeds and JSON.',
    day: (d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d),
    tz: 'UTC',
  },
  zh: {
    lang: 'zh-CN',
    title: '最新动态 · Loop',
    h1: '最新动态',
    lede: '新模型、调价、重大故障、官方发布、直播和社区热帖，按时间倒序。标“待确认”的新模型只出现在聚合站或论坛，官方尚未列出。',
    srcAll: '全部来源',
    srcLabel: '来源',
    pvAll: '全部厂商',
    pvLabel: '厂商',
    updated: '更新于',
    soon: '即将开始',
    soonNone: '近期没有已公布的直播或发布会。',
    live: '正在直播',
    upcoming: '距开始',
    sideWeek: '近 7 天',
    sideH: '近 30 天，按类别',
    sideNew: '新模型',
    sidePrice: '调价',
    sideInc: '故障',
    dates: '日期',
    beijing: '北京时间',
    yours: '你的时间',
    watch: (h) => `在 ${h} 观看`,
    play: '在本页播放',
    page: '官方页面',
    unconfirmed: '待确认',
    confirmed: '已确认',
    empty: '这一类暂时没有内容。',
    feeds: '订阅',
    feedsLine: '本页全部内容的 Atom、RSS、JSON 订阅源，也可按类型和厂商订阅。活动日历：',
    api: 'API 文档',
    more: (n) => `只显示最近 ${n} 条，完整数据见`,
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub',
    desc: 'AI 新模型、大模型 API 调价、重大故障、官方发布和 AI 直播发布会，官方来源优先。提供订阅源和 JSON。',
    day: (d) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', weekday: 'short' }).format(d),
    tz: 'Asia/Shanghai',
  },
};

const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
const fmt = (iso, tz, opts, lang = 'en') => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: tz, hour12: false, ...opts }).format(new Date(iso));
const hm = (iso, tz) => fmt(iso, tz, { hour: '2-digit', minute: '2-digit' });
const mdhm = (iso, tz, lang) => fmt(iso, tz, { month: lang === 'zh' ? 'long' : 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }, lang).replace(',', '');
const md = (iso, tz, lang) => fmt(iso, tz, { month: lang === 'zh' ? 'long' : 'short', day: 'numeric' }, lang);

export function eventCard(e, L, lang, now, { compact = false } = {}) {
  const s = Date.parse(e.starts_at);
  const end = e.ends_at ? Date.parse(e.ends_at) : s + 2 * 3600e3;
  const st = now < s ? 'upcoming' : now <= end ? 'live' : 'ended';
  const title = lang === 'zh' ? e.title_zh : e.title;
  const who = lang === 'zh' ? e.host_zh || e.host : e.host;
  const bj = e.date_only
    ? `${md(e.starts_at, e.timezone, lang)} – ${md(e.ends_at || e.starts_at, e.timezone, lang)}, ${fmt(e.starts_at, e.timezone, { year: 'numeric' })}`
    : `${mdhm(e.starts_at, 'Asia/Shanghai', lang)}–${hm(e.ends_at || new Date(end).toISOString(), 'Asia/Shanghai')}`;
  const when = e.date_only
    ? `<span>${L.dates} ${esc(bj)}</span>`
    : `<span>${L.beijing} ${esc(bj)}</span><span class="loc" data-local="${esc(e.starts_at)}" data-local-end="${esc(e.ends_at || '')}" data-pre="${esc(L.yours)} "></span>`;
  const tag = e.date_only
    ? `<b class="tg">${st === 'live' ? (lang === 'zh' ? '进行中' : 'On now') : esc(L.dates)}</b>`
    : `<b class="tg" data-cd="${esc(e.starts_at)}" data-end="${esc(e.ends_at || new Date(end).toISOString())}" data-l-live="${esc(L.live)}" data-l-soon="${esc(L.upcoming)}">${st === 'live' ? esc(L.live) : esc(L.upcoming)}</b>`;
  const embed = e.embed ? ` data-embed="${esc(e.embed.platform)}:${esc(e.embed.id)}"` : '';
  const watch = e.watch_url || e.source_url;
  const btns = [
    e.embed ? `<button type="button" class="btn pri" data-play="${esc(e.embed.platform)}:${esc(e.embed.id)}" data-title="${esc(title)}" data-watch="${esc(watch)}">${L.play}</button>` : '',
    `<a class="btn${e.embed ? '' : ' pri'}" href="${esc(watch)}" rel="noopener" target="_blank">${esc(e.watch_url ? L.watch(host(watch)) : L.page)}</a>`,
    e.watch_url && !compact ? `<a class="btn ghost" href="${esc(e.source_url)}" rel="noopener" target="_blank">${L.page}</a>` : '',
  ].join('');
  return `<article class="ev ${st}${e.date_only ? ' dated' : ''}" id="ev-${esc(e.id)}"${embed} data-start="${esc(e.starts_at)}" data-stop="${esc(new Date(end).toISOString())}">${tag}<h3>${esc(title)}</h3><p class="who">${esc(who)}${e.location ? ` · ${esc(lang === 'zh' ? e.location_zh : e.location)}` : ''}</p><p class="when">${when}</p><div class="btns">${btns}</div></article>`;
}

export function renderNews({ items, events, generated_at, now, providers = {} }, lang) {
  const L = S[lang];
  const url = `${SITE}news/${lang === 'zh' ? 'zh/' : ''}`;
  const api = lang === 'zh' ? '../../api/' : '../api/';
  const apiRoot = lang === 'zh' ? '../../api/v1/' : '../api/v1/';

  // Coming up: live first, then the next timed events, then dated ones; at most four.
  const soon = events
    .filter((e) => Date.parse(e.ends_at || e.starts_at) + (e.ends_at ? 0 : 2 * 3600e3) >= now && Date.parse(e.starts_at) - now < 120 * 864e5)
    .sort((a, b) => (a.date_only - b.date_only) || Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .slice(0, 4);
  const soonHtml = soon.length ? `<div class="evs">${soon.map((e) => eventCard(e, L, lang, now)).join('')}</div>` : `<p class="none">${L.soonNone}</p>`;

  // The page keeps to the last 30 days (and at most MAX_ITEMS), new models to the last 90; news.json has everything.
  const age = (i) => now - Date.parse(i.published_at);
  const list = items.filter((i) => age(i) < (i.type === 'new-model' ? 90 : 30) * 864e5).filter((i, n, a) => i.type === 'new-model' || a.slice(0, n).filter((x) => x.type !== 'new-model').length < MAX_ITEMS);
  const counts = {};
  for (const i of list) counts[groupOf(i.type)] = (counts[groupOf(i.type)] || 0) + 1;
  const chips = GROUPS.filter(([id]) => id === 'all' || counts[id])
    .map(([id, en, zh]) => `<button type="button" role="tab" aria-selected="${id === 'all'}" data-f="${id}">${esc(lang === 'zh' ? zh : en)}<span>${id === 'all' ? list.length : counts[id]}</span></button>`)
    .join('');

  // Each kind can be narrowed by the source it comes from (a row under the chips for the picked kind), and the whole
  // list by maker.
  const srcName = (i) => (lang === 'zh' && i.metrics?.source_name_zh) || i.metrics?.source_name;
  const bySrc = {};
  for (const i of list) {
    if (!i.metrics?.source || !i.metrics?.source_name) continue;
    const g = groupOf(i.type);
    const m = (bySrc[g] ||= new Map());
    const c = m.get(i.metrics.source) || { n: 0, name: srcName(i) };
    c.n++;
    m.set(i.metrics.source, c);
  }
  const srcChips = Object.entries(bySrc)
    .filter(([, m]) => m.size > 1)
    .map(([g, m]) => `<div class="srcs" role="group" data-for="${g}" aria-label="${esc(L.srcLabel)}" hidden><button type="button" aria-pressed="true" data-src="">${esc(L.srcAll)}</button>${[...m]
      .sort((a, b) => b[1].n - a[1].n)
      .map(([k, c]) => `<button type="button" aria-pressed="false" data-src="${esc(k)}">${esc(c.name)}<span>${c.n}</span></button>`)
      .join('')}</div>`)
    .join('');
  const pvCount = new Map();
  for (const i of list) if (i.provider) pvCount.set(i.provider, (pvCount.get(i.provider) || 0) + 1);
  const pvName = (id) => (lang === 'zh' && providers[id]?.name_zh) || providers[id]?.name || id;
  const pvSel = pvCount.size > 1
    ? `<label class="pvsel"><span>${esc(L.pvLabel)}</span><select aria-label="${esc(L.pvLabel)}"><option value="">${esc(L.pvAll)}</option>${[...pvCount]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `<option value="${esc(k)}">${esc(pvName(k))} (${n})</option>`)
      .join('')}</select></label>`
    : '';

  let lastDay = '';
  const rows = [];
  for (const i of list) {
    const d = L.day(new Date(i.published_at));
    if (d !== lastDay) {
      rows.push(`<li class="day" aria-hidden="false"><h3>${esc(d)}</h3></li>`);
      lastDay = d;
    }
    const title = (lang === 'zh' && i.title_zh) || i.title;
    const sum = (lang === 'zh' && i.summary_zh) || i.summary;
    const [te, tz] = i.type === 'discussion' && i.metrics?.source_name ? [i.metrics.source_name, i.metrics.source_name_zh || i.metrics.source_name] : TYPE_LABEL[i.type] || [i.type, i.type];
    const sn = i.type !== 'discussion' && i.metrics?.source_name ? `<span class="sn">${esc(srcName(i))}</span>` : '';
    const badge = i.status === 'unconfirmed' ? `<span class="st un">${L.unconfirmed}</span>` : i.type === 'new-model' && i.metrics?.scope === 'signal' ? `<span class="st ok">${L.confirmed}</span>` : '';
    const links = (i.links || [])
      .filter((l) => l.url !== i.source_url && l.label !== 'API')
      .slice(0, 4)
      .map((l) => `<a href="${esc(l.url)}" rel="noopener nofollow">${esc(l.label === 'API' ? 'JSON' : host(l.url) || l.label)}</a>`)
      .join('');
    const g = groupOf(i.type);
    const sev = i.metrics?.severity ? ` sev-${esc(i.metrics.severity)}` : '';
    rows.push(
      `<li class="it g-${g}${sev}" id="${esc(i.id.replace(/[^A-Za-z0-9_-]/g, '_'))}" data-g="${g}"${i.metrics?.source ? ` data-src="${esc(i.metrics.source)}"` : ''}${i.provider ? ` data-pv="${esc(i.provider)}"` : ''}><time datetime="${esc(i.metrics?.date_only ? i.published_at.slice(0, 10) : i.published_at)}">${i.metrics?.date_only ? '' : esc(hm(i.published_at, L.tz))}</time><div class="bd"><p class="mt"><span class="ty">${esc(lang === 'zh' ? tz : te)}</span>${sn}${i.provider ? `<span class="pv">${esc(pvName(i.provider))}</span>` : ''}${badge}</p><h4>${i.source_url ? `<a href="${esc(i.source_url)}" rel="noopener nofollow">${esc(title)}</a>` : esc(title)}</h4>${sum ? `<p class="sm">${esc(sum)}</p>` : ''}${links ? `<p class="ln">${links}</p>` : ''}</div></li>`,
    );
  }

  // Side summary (wide screens): how the last 30 days split by kind, and the last seven days in three figures.
  // A row filters the list like its chip.
  const maxC = Math.max(1, ...Object.values(counts));
  const week = items.filter((i) => now - Date.parse(i.published_at) < 7 * 864e5);
  const wk = (types) => week.filter((i) => types.includes(i.type)).length;
  const side = `<aside class="nside" aria-label="${esc(L.sideH)}"><h2>${esc(L.sideWeek)}</h2><div class="wk"><div><b>${wk(['new-model'])}</b><span>${esc(L.sideNew)}</span></div><div><b>${wk(['price-change', 'upcoming-price'])}</b><span>${esc(L.sidePrice)}</span></div><div><b>${wk(['incident-opened'])}</b><span>${esc(L.sideInc)}</span></div></div><h2>${esc(L.sideH)}</h2><ul class="mix">${GROUPS.filter(([id]) => id !== 'all' && counts[id]).map(([id, en, zh]) => `<li><button type="button" data-side-f="${id}"><span>${esc(lang === 'zh' ? zh : en)}</span><i style="--w:${Math.round((counts[id] / maxC) * 100)}%"></i><b>${counts[id]}</b></button></li>`).join('')}</ul></aside>`;
  const feeds = [
    ['Atom', `${apiRoot}feeds/${lang === 'zh' ? 'zh/' : ''}all.atom`],
    ['RSS', `${apiRoot}feeds/all.rss`],
    ['JSON Feed', `${apiRoot}feeds/all.json`],
    ['news.json', `${apiRoot}news.json`],
  ];
  const desc = L.desc;
  return `<!doctype html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE}news/">
<link rel="alternate" hreflang="zh-CN" href="${SITE}news/zh/">
<link rel="alternate" type="application/atom+xml" title="Loop — Latest" href="${SITE}api/v1/feeds/${lang === 'zh' ? 'zh/' : ''}all.atom">
<link rel="alternate" type="application/feed+json" title="Loop — Latest" href="${SITE}api/v1/feeds/all.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead rise"><div><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><p class="meta">${L.updated} ${esc(generated_at.slice(0, 16).replace('T', ' '))} UTC</p></div>
<section class="soon rise" style="--i:1" aria-labelledby="soon-h"><h2 id="soon-h">${L.soon}</h2>${soonHtml}</section>
<div class="nlay"><div class="nmain">
<div class="chips rise" style="--i:2" role="tablist" aria-label="${esc(L.h1)}">${chips}</div><div class="subf">${srcChips}${pvSel}</div>
<ol class="feed rise" style="--i:3">${rows.join('\n')}</ol>
<p class="none" id="empty" hidden>${L.empty}</p>
</div>
${side}</div>

</main>
<footer><div class="wrap"><span>${L.license}</span><a href="https://github.com/LynShen-Team/loop">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}

const CSS = `*{box-sizing:border-box}body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit}.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;justify-content:space-between;align-items:flex-end;gap:12px 40px;flex-wrap:wrap;padding:clamp(28px,6vh,56px) 0 18px}
h1{font:600 clamp(36px,5vw,56px)/1.05 var(--aa-serif);letter-spacing:-.02em;margin:0 0 10px}
.lede{color:var(--aa-ink-2);margin:0;max-width:40em}.meta{color:var(--aa-ink-3);font-size:13px;margin:0;font-variant-numeric:tabular-nums}
h2{font:600 22px/1.2 var(--aa-serif);margin:0 0 12px}
.soon{margin:8px 0 26px}.none{color:var(--aa-ink-3);margin:0}
.evs{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.ev{position:relative;background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;padding:16px 16px 14px;box-shadow:var(--aa-shadow);display:flex;flex-direction:column;gap:6px;scroll-margin-top:calc(var(--aa-bar-h) + 60px)}
.ev h3{font:600 17px/1.3 var(--aa-serif);margin:2px 0 0}
.ev .who,.ev .when{margin:0;color:var(--aa-ink-2);font-size:13.5px}.ev .when{display:flex;flex-direction:column;gap:1px;font-variant-numeric:tabular-nums}.ev .when .loc{color:var(--aa-ink-3)}
.tg{align-self:flex-start;font:600 12px/1 var(--aa-sans);letter-spacing:.02em;padding:5px 9px;border-radius:999px;background:var(--aa-bg-2);color:var(--aa-ink-2);font-variant-numeric:tabular-nums}
.ev.live{border-color:color-mix(in srgb,var(--aa-st3) 45%,var(--aa-rule))}
.ev.live .tg{background:var(--aa-st3);color:#fff}
.ev.live .tg::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#fff;margin-right:6px;vertical-align:1px;animation:aa-pulse 1.6s ease-in-out infinite}
@keyframes aa-pulse{50%{opacity:.25}}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:8px}
.btn{display:inline-flex;align-items:center;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--aa-rule-2);background:transparent;color:var(--aa-ink);font:500 13px/1 var(--aa-sans);text-decoration:none;cursor:pointer;transition:background-color .2s var(--aa-ease),border-color .2s}
.btn:hover{background:var(--aa-hover)}.btn.pri{background:var(--aa-ink);color:var(--aa-bg);border-color:var(--aa-ink)}.btn.pri:hover{opacity:.88}.btn.ghost{border-color:transparent;color:var(--aa-ink-2)}
.chips{position:sticky;top:var(--aa-bar-h);z-index:5;display:flex;gap:6px;overflow-x:auto;padding:10px 0;margin:0 0 6px;background:color-mix(in srgb,var(--aa-bg) 86%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.chips button{flex:none;display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);color:var(--aa-ink-2);font:inherit;font-size:13.5px;cursor:pointer;transition:background-color .2s,color .2s,border-color .2s}
.chips button span{font-size:12px;color:var(--aa-ink-3);font-variant-numeric:tabular-nums}
.chips button[aria-selected=true]{background:var(--aa-ink);border-color:var(--aa-ink);color:var(--aa-bg)}.chips button[aria-selected=true] span{color:inherit;opacity:.7}
.subf{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin:0 0 8px}
.srcs{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 auto;min-width:0}.srcs[hidden]{display:none}
.pvsel{display:inline-flex;align-items:center;gap:8px;margin-left:auto;font-size:12.5px;color:var(--aa-ink-3)}
.pvsel select{height:28px;max-width:200px;padding:0 8px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);color:var(--aa-ink);font:inherit;font-size:12.5px}
.sn{color:var(--aa-ink-3)}
.srcs button{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--aa-rule);background:transparent;color:var(--aa-ink-2);font:inherit;font-size:12.5px;cursor:pointer;transition:background-color .2s,color .2s,border-color .2s}
.srcs button span{font-size:11.5px;color:var(--aa-ink-3);font-variant-numeric:tabular-nums}.srcs button:hover{background:var(--aa-hover)}
.srcs button[aria-pressed=true]{border-color:var(--aa-ink);color:var(--aa-ink);font-weight:600}
.feed{list-style:none;margin:0;padding:0}
.day h3{font:600 13px/1 var(--aa-sans);color:var(--aa-ink-3);letter-spacing:.03em;margin:22px 0 4px;padding-bottom:8px;border-bottom:1px solid var(--aa-rule)}
.it{display:grid;grid-template-columns:54px minmax(0,1fr);gap:12px;padding:12px 0;border-bottom:1px solid var(--aa-rule);scroll-margin-top:calc(var(--aa-bar-h) + 64px)}
.it:target{background:linear-gradient(90deg,var(--aa-value),transparent)}
.it time{color:var(--aa-ink-3);font-size:13px;font-variant-numeric:tabular-nums;padding-top:2px}
.mt{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 3px;font-size:12px;color:var(--aa-ink-3)}
.ty{font-weight:600;color:var(--aa-ink-2);letter-spacing:.02em}
.g-models .ty{color:var(--aa-s-a)}.g-incidents .ty{color:var(--aa-st2)}.sev-critical .ty{color:var(--aa-st3)}.g-prices .ty{color:var(--aa-s-b)}
.pv{font-family:var(--aa-mono);font-size:11.5px}
.st{padding:2px 7px;border-radius:999px;font-size:11.5px;font-weight:600}.st.un{background:var(--aa-warn-bg);color:var(--aa-warn-ink)}.st.ok{background:color-mix(in srgb,var(--aa-ok) 15%,transparent);color:var(--aa-ok)}
.it h4{font:500 15.5px/1.4 var(--aa-sans);margin:0}.it h4 a{text-decoration:none}.it h4 a:hover{text-decoration:underline;text-underline-offset:3px}
.sm{margin:3px 0 0;color:var(--aa-ink-2);font-size:13.5px}
.ln{margin:4px 0 0;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;color:var(--aa-ink-3)}.ln a{text-decoration:none}.ln a:hover{color:var(--aa-ink)}
.nlay{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:40px;align-items:start}
.nside{position:sticky;top:calc(var(--aa-bar-h) + 16px);padding-top:10px}
.nside h2{font:600 15px/1.3 var(--aa-serif);margin:0 0 10px}
.wk{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 26px}
.wk div{display:flex;flex-direction:column;padding:10px 12px;border-radius:14px;background:var(--aa-card);border:1px solid var(--aa-rule)}
.wk b{font:500 30px/1.1 var(--aa-disp);font-variant-numeric:tabular-nums}.wk span{font-size:12px;color:var(--aa-ink-3)}
.mix{list-style:none;margin:0;padding:0}
.mix button{display:grid;grid-template-columns:96px minmax(0,1fr) 30px;align-items:center;gap:10px;width:100%;padding:6px 0;border:0;background:none;font:inherit;font-size:13px;color:var(--aa-ink-2);cursor:pointer;text-align:left}
.mix button:hover{color:var(--aa-ink)}.mix i{display:block;height:6px;border-radius:3px;background:var(--aa-track);position:relative;overflow:hidden}
.mix i::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);border-radius:3px;background:var(--aa-ink-3);transition:background-color .2s}
.mix button:hover i::after,.mix button.on i::after{background:var(--aa-ink)}.mix b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
@media (max-width:1000px){.nlay{grid-template-columns:minmax(0,1fr)}.nside{display:none}}
.fl{display:flex;flex-wrap:wrap;gap:8px}.fl a{display:inline-flex;align-items:center;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--aa-rule);text-decoration:none;font-size:13px}.fl a:hover{background:var(--aa-hover)}
.small{font-size:12.5px!important;color:var(--aa-ink-3)!important}
footer{margin-top:40px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .6s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 60ms)}@keyframes rise{from{opacity:0;transform:translateY(12px)}}
.it.hide,.day.hide{display:none}
@media (max-width:640px){.it{grid-template-columns:44px minmax(0,1fr);gap:8px}.evs{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;margin:0 calc(-1 * var(--aa-gutter));padding:4px var(--aa-gutter) 10px;scrollbar-width:none}.evs::-webkit-scrollbar{display:none}.ev{flex:0 0 84%;scroll-snap-align:start}}
@media (prefers-reduced-motion:reduce){.rise{animation:none}.ev.live .tg::before{animation:none}}`;

// Local times, countdowns (live state recomputed in the reader's clock), and the type filter (kept in the URL hash).
const JS = `(function(){
var lang=document.documentElement.lang.indexOf('zh')===0?'zh':'en';
var f=function(d){return new Intl.DateTimeFormat(lang==='zh'?'zh-CN':'en-GB',{month:lang==='zh'?'long':'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(d).replace(',','')};
document.querySelectorAll('[data-local]').forEach(function(el){var a=new Date(el.dataset.local),b=el.dataset.localEnd?new Date(el.dataset.localEnd):null;if(-a.getTimezoneOffset()===480){el.remove();return}el.textContent=el.dataset.pre+f(a)+(b?'–'+new Intl.DateTimeFormat(lang==='zh'?'zh-CN':'en-GB',{hour:'2-digit',minute:'2-digit',hour12:false}).format(b):'')});
function left(ms){var m=Math.max(0,Math.round(ms/60000)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;return lang==='zh'?(d?d+' 天 ':'')+(d||h?h+' 小时 ':'')+mm+' 分':(d?d+'d ':'')+(d||h?h+'h ':'')+mm+'m'}
function tick(){var now=Date.now();document.querySelectorAll('[data-cd]').forEach(function(el){var s=Date.parse(el.dataset.cd),e=Date.parse(el.dataset.end),card=el.closest('.ev');if(now>=s&&now<=e){el.textContent=el.dataset.lLive;card&&card.classList.add('live')}else if(now<s){el.textContent=el.dataset.lSoon+' '+left(s-now);card&&card.classList.remove('live')}else{el.textContent=lang==='zh'?'已结束':'Ended';card&&card.classList.remove('live')}})}
tick();setInterval(tick,30000);
var chips=document.querySelectorAll('.chips button'),items=document.querySelectorAll('.feed li'),empty=document.getElementById('empty'),rows=document.querySelectorAll('.srcs'),sel=document.querySelector('.pvsel select'),cur='all',src='',pv='';
function show(g,s,p){cur=g;src=s||'';if(p!==undefined)pv=p||'';var any=0;chips.forEach(function(c){c.setAttribute('aria-selected',c.dataset.f===g?'true':'false')});
rows.forEach(function(r){var on=r.dataset.for===g;r.hidden=!on;if(!on)return;r.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.src===src?'true':'false')})});
if(sel)sel.value=pv;
var day=null,dayHas=0;
items.forEach(function(li){if(li.classList.contains('day')){if(day)day.classList.toggle('hide',!dayHas);day=li;dayHas=0;return}var on=(g==='all'||li.dataset.g===g)&&(!src||li.dataset.src===src)&&(!pv||li.dataset.pv===pv);li.classList.toggle('hide',!on);if(on){dayHas=1;any=1}});if(day)day.classList.toggle('hide',!dayHas);empty.hidden=!!any}
function keep(){var p=[cur];if(src)p.push(src);if(pv)p.push('@'+pv);var h=p.join('/');try{history.replaceState(null,'',h==='all'?location.pathname:'#'+h)}catch(e){}}
chips.forEach(function(c){c.addEventListener('click',function(){show(c.dataset.f,'');keep()})});
rows.forEach(function(r){r.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){show(r.dataset.for,b.dataset.src);keep()})})});
if(sel)sel.addEventListener('change',function(){show(cur,src,sel.value);keep()});
document.querySelectorAll('[data-side-f]').forEach(function(b){b.addEventListener('click',function(){var c=document.querySelector('.chips [data-f="'+b.dataset.sideF+'"]');if(!c)return;var on=c.getAttribute('aria-selected')==='true';(on?document.querySelector('.chips [data-f="all"]'):c).click();document.querySelectorAll('[data-side-f]').forEach(function(x){x.classList.toggle('on',!on&&x===b)})})});
var h=decodeURIComponent(location.hash.slice(1)).split('/'),hp=(h.filter(function(x){return x.charAt(0)==='@'})[0]||'').slice(1),hs=h.filter(function(x,i){return i>0&&x.charAt(0)!=='@'})[0]||'';
if(h[0]&&document.querySelector('.chips [data-f="'+h[0]+'"]'))show(h[0],hs,hp);else if(hp)show('all','',hp);
})();`;
