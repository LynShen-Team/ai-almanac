// Static site: one HTML page per language, rendered from the built dataset. No framework, no web fonts; a few
// lines of script only turn UTC times into the reader's local time.
import { SITE_URL, REPO_URL } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'LLM API Uptime — incidents from official status pages',
    h1: 'LLM API incidents',
    lede: 'Incidents and uptime of large-model APIs, as published on each provider’s own status page.',
    updated: 'Updated',
    other: '中文',
    otherHref: 'zh/',
    data: 'Data',
    last24: 'Last 24 hours',
    none24: 'No provider reported an incident in the last 24 hours.',
    quiet: (n, names) => `No incidents at the other ${n}: ${names}.`,
    allQuiet: 'All quiet',
    ongoing: 'ongoing',
    incidents: (n) => (n === 1 ? '1 incident' : `${n} incidents`),
    days90: 'Last 90 days',
    days90Note: 'Availability counts only API incidents: the share of time with no open incident on the official status page. Days are UTC.',
    colProvider: 'Provider',
    colAvail: 'Availability',
    colCount: 'Incidents',
    colTime: 'Incident time',
    colDays: 'Each day',
    noData: 'no data yet',
    fetchFailed: 'Last read of the status page failed',
    statusPage: 'Status page',
    month: 'Month',
    nonApi: 'not API',
    noIncidents: 'No incidents in the last 90 days.',
    sev: { none: 'notice', minor: 'minor', major: 'major', critical: 'critical', unknown: 'not stated' },
    noPage: 'No official status page',
    noPageNote: 'These providers publish no status page, so no numbers are shown for them.',
    dataH: 'Use the data',
    dataRows: [
      ['All incidents and daily / monthly figures (JSON)', 'v1/incidents.json'],
      ['Incidents (CSV)', 'v1/incidents.csv'],
      ['Daily availability (CSV)', 'v1/daily.csv'],
      ['Monthly availability (CSV)', 'v1/monthly.csv'],
      ['JSON Schema', 'v1/incidents.schema.json'],
    ],
    method: [
      'Only official status pages are read. Nothing is measured or guessed.',
      'Checked every 30 minutes by GitHub Actions; a page that cannot be read opens an issue.',
      'Severity is the provider’s own label. Providers label differently, so compare with care.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
    min: (m) => fmtDur(m, 'en'),
    perDay: (d, a, m) => `${d} · ${a} · ${m}`,
    dateFmt: 'en-GB',
  },
  zh: {
    lang: 'zh-CN',
    title: '大模型 API 故障与可用率 — 来自各家官方状态页',
    h1: '大模型 API 故障记录',
    lede: '各家大模型 API 的事故和可用率，只取官方状态页公布的内容。',
    updated: '更新于',
    other: 'English',
    otherHref: '../',
    data: '数据',
    last24: '过去 24 小时',
    none24: '过去 24 小时，各家官方都没有报告事故。',
    quiet: (n, names) => `其余 ${n} 家没有事故：${names}。`,
    allQuiet: '都正常',
    ongoing: '进行中',
    incidents: (n) => `${n} 起事故`,
    days90: '近 90 天',
    days90Note: '可用率只算 API 事故：官方状态页上没有未结束事故的时间占比。按 UTC 日期分天。',
    colProvider: '厂商',
    colAvail: '可用率',
    colCount: '事故',
    colTime: '故障时长',
    colDays: '每天',
    noData: '暂无数据',
    fetchFailed: '最近一次读取状态页失败',
    statusPage: '官方状态页',
    month: '月份',
    nonApi: '非 API',
    noIncidents: '近 90 天没有事故。',
    sev: { none: '通知', minor: '轻微', major: '较重', critical: '严重', unknown: '未标注' },
    noPage: '没有官方状态页',
    noPageNote: '这些厂商没有公开的状态页，这里不给出数字。',
    dataH: '使用数据',
    dataRows: [
      ['全部事故和每天、每月数据（JSON）', 'v1/incidents.json'],
      ['事故列表（CSV）', 'v1/incidents.csv'],
      ['每天可用率（CSV）', 'v1/daily.csv'],
      ['每月可用率（CSV）', 'v1/monthly.csv'],
      ['JSON Schema', 'v1/incidents.schema.json'],
    ],
    method: [
      '只读官方状态页，不自己探测，也不猜。',
      'GitHub Actions 每 30 分钟检查一次；读不到的页面会自动开 issue。',
      '严重程度用厂商自己的标注。各家标准不同，比较时要注意。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
    min: (m) => fmtDur(m, 'zh'),
    perDay: (d, a, m) => `${d} · ${a} · ${m}`,
    dateFmt: 'zh-CN',
  },
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function fmtDur(m, lang) {
  if (m === null || m === undefined) return '—';
  if (m === 0) return '0';
  const mins = Math.round(m);
  if (mins < 1) return lang === 'zh' ? '不到 1 分钟' : '<1m';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const mm = mins % 60;
  if (lang === 'zh') return [d && `${d} 天`, h && `${h} 小时`, !d && mm && `${mm} 分`].filter(Boolean).join(' ');
  return [d && `${d}d`, h && `${h}h`, !d && mm && `${mm}m`].filter(Boolean).join(' ');
}

function pct(a) {
  if (a === null || a === undefined) return '—';
  if (a >= 1) return '100%';
  const v = Math.floor(a * 10000) / 100;
  return `${v.toFixed(2)}%`;
}

const utc = (isoStr) => isoStr.replace('T', ' ').replace(/:\d\dZ$/, ' UTC');
const time = (isoStr, cls = '') => `<time class="${cls}" datetime="${isoStr}">${utc(isoStr)}</time>`;

function dayLevel(d) {
  if (d.incident_minutes === null) return 'x';
  if (d.incident_minutes === 0) return '0';
  if (d.incident_minutes < 60) return '1';
  if (d.incident_minutes < 240) return '2';
  return '3';
}

const CSS = `
:root{--bg:#fafaf8;--panel:#fff;--ink:#141414;--ink2:#4b4d50;--ink3:#74767a;--rule:#e6e5e0;--rule2:#d3d2cc;--hover:#f3f3ef;
--ok:#cfd3cd;--s1:#e0b04a;--s2:#d9772b;--s3:#c4382d;--sx:#ecebe6;--link:#0f5257;
--font:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",Roboto,sans-serif;
--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--panel:#181818;--ink:#f0f0ee;--ink2:#b6b6b2;--ink3:#8c8c88;--rule:#262626;--rule2:#383838;--hover:#1d1d1d;
--ok:#3a3d3a;--s1:#c99a3a;--s2:#d0702c;--s3:#d0473b;--sx:#1f1f1f;--link:#7cc4ba;color-scheme:dark}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 var(--font)}
a{color:var(--link);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin:0 auto;padding:0 clamp(16px,4vw,40px)}
header.top{border-bottom:1px solid var(--rule)}
header.top .wrap{display:flex;align-items:center;justify-content:space-between;height:52px;gap:16px}
.brand{font-weight:650;color:var(--ink);letter-spacing:-.01em}.brand:hover{text-decoration:none}
nav a{color:var(--ink2);margin-left:20px;font-size:14px}
.hero{padding:44px 0 8px}
h1{font-size:clamp(26px,4vw,36px);line-height:1.15;margin:0 0 10px;letter-spacing:-.02em;font-weight:700}
.lede{color:var(--ink2);margin:0;max-width:44em}
.meta{color:var(--ink3);font-size:13px;margin-top:10px}
section{padding:36px 0 8px}
h2{font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3);margin:0 0 14px}
.today{border-top:1px solid var(--ink)}
.trow{display:grid;grid-template-columns:minmax(120px,200px) 1fr;gap:6px 24px;padding:14px 0;border-bottom:1px solid var(--rule)}
.trow .who{font-weight:650;font-size:17px;display:flex;align-items:center;gap:10px}
.trow .what{min-width:0}
.trow .count{color:var(--ink2);font-size:13px;font-weight:500}
.ilist{list-style:none;margin:0;padding:0}
.ilist li{padding:2px 0;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.ilist time,.small{color:var(--ink3);font-size:13px;font-variant-numeric:tabular-nums}
.quiet{color:var(--ink2);padding:14px 0;margin:0}
.big{font-size:20px;font-weight:600;padding:18px 0;margin:0;border-bottom:1px solid var(--rule)}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block;flex:none;background:var(--ink3)}
.dot.minor{background:var(--s1)}.dot.major{background:var(--s2)}.dot.critical{background:var(--s3)}.dot.unknown,.dot.none{background:var(--ink3)}
.tag{font-size:12px;padding:1px 7px;border-radius:999px;border:1px solid var(--rule2);color:var(--ink2);white-space:nowrap}
.tag.live{border-color:var(--s3);color:var(--s3);font-weight:600}
.note{color:var(--ink3);font-size:13px;margin:0 0 14px;max-width:52em}
.grid{border-top:1px solid var(--ink)}
.ghead,.prow>summary{display:grid;grid-template-columns:minmax(130px,1.3fr) 92px 64px 96px minmax(180px,2.6fr) 16px;gap:14px;align-items:center}
.ghead{font-size:12px;color:var(--ink3);padding:9px 0;border-bottom:1px solid var(--rule)}
.num{text-align:right;font-variant-numeric:tabular-nums}
.prow{border-bottom:1px solid var(--rule)}
.prow>summary{list-style:none;cursor:pointer;padding:12px 0}
.prow>summary::-webkit-details-marker{display:none}
.prow>summary:hover{background:var(--hover)}
.prow .name{font-weight:600}
.prow .avail{font-weight:650;font-size:16px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--ink3);border-bottom:1.5px solid var(--ink3);transform:rotate(45deg);margin-top:-4px;transition:transform .15s}
.prow[open] .chev{transform:rotate(-135deg);margin-top:4px}
.bars{display:flex;gap:1px;height:26px;align-items:stretch}
.bars i{flex:1;border-radius:1px;background:var(--ok);min-width:1px}
.bars i[data-l="1"]{background:var(--s1)}.bars i[data-l="2"]{background:var(--s2)}.bars i[data-l="3"]{background:var(--s3)}.bars i[data-l="x"]{background:var(--sx)}
.warn{color:var(--s3);font-size:12px}
.detail{padding:4px 0 22px}
.months{display:flex;gap:28px;flex-wrap:wrap;margin:6px 0 16px;font-size:13px;color:var(--ink2)}
.months b{display:block;color:var(--ink);font-size:15px;font-variant-numeric:tabular-nums}
.inc{list-style:none;margin:0;padding:0;border-top:1px solid var(--rule)}
.inc li{display:grid;grid-template-columns:150px 1fr auto;gap:4px 16px;padding:9px 0;border-bottom:1px solid var(--rule);align-items:baseline}
.inc li.off{opacity:.6}
.inc .t{min-width:0}
.inc .c{display:block;color:var(--ink3);font-size:12.5px;margin-top:2px}
.inc .r{display:flex;gap:8px;align-items:center;justify-content:flex-end;font-size:13px;color:var(--ink2);white-space:nowrap}
.nopage{border-top:1px solid var(--ink)}
.nopage div{display:grid;grid-template-columns:minmax(120px,200px) 1fr;gap:4px 24px;padding:12px 0;border-bottom:1px solid var(--rule)}
.nopage b{font-weight:600}.nopage span{color:var(--ink2);font-size:14px}
table.data{border-collapse:collapse;width:100%;border-top:1px solid var(--ink);font-size:14px}
table.data td{padding:10px 12px 10px 0;border-bottom:1px solid var(--rule);vertical-align:top}
table.data code{font:13px var(--mono);word-break:break-all}
ul.method{margin:16px 0 0;padding-left:18px;color:var(--ink2);font-size:14px}
footer{margin-top:48px;border-top:1px solid var(--rule);padding:20px 0 40px;color:var(--ink3);font-size:13px}
footer .wrap{display:flex;gap:8px 24px;flex-wrap:wrap}
@media (max-width:760px){
.ghead{display:none}
.prow>summary{grid-template-columns:1fr auto 16px;grid-template-areas:"n a c" "b b b" "m m m";row-gap:8px}
.prow .name{grid-area:n}.prow .avail{grid-area:a}.prow .chev{grid-area:c}.prow .bars{grid-area:b}
.prow .cnt,.prow .dur{display:none}.prow .mob{grid-area:m;display:block}
.trow,.nopage div{grid-template-columns:1fr}
.inc li{grid-template-columns:1fr}.inc .r{justify-content:flex-start}
table.data tr{display:block;padding:10px 0;border-bottom:1px solid var(--rule)}table.data td{display:block;padding:2px 0;border:0}
nav a{margin-left:14px}
}
.mob{display:none;color:var(--ink3);font-size:12.5px}
`;

const LOCAL_TIME_JS = `(()=>{const L=document.documentElement.lang;const f=new Intl.DateTimeFormat(L,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'});
const g=new Intl.DateTimeFormat(L,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
document.querySelectorAll('time[datetime]').forEach(t=>{const d=new Date(t.getAttribute('datetime'));if(isNaN(d))return;t.title=t.textContent;t.textContent=(t.classList.contains('short')?g:f).format(d);});})();`;

function incidentLine(i, L, providerName) {
  const comps = i.components.length ? `<span class="c">${esc(i.components.join(' · '))}</span>` : '';
  const dur = i.ongoing ? `<span class="tag live">${L.ongoing}</span>` : `<span>${L.min(i.duration_minutes)}</span>`;
  return `<li class="${i.api ? '' : 'off'}">${time(i.started_at, 'small')}<span class="t"><a href="${esc(i.url)}" rel="nofollow noopener">${esc(i.title)}</a>${providerName ? ` <span class="small">· ${esc(providerName)}</span>` : ''}${comps}</span><span class="r">${i.api ? '' : `<span class="tag">${L.nonApi}</span>`}<span class="dot ${i.severity}" title="${esc(L.sev[i.severity])}${i.severity_raw ? ` (${esc(i.severity_raw)})` : ''}"></span><span>${esc(L.sev[i.severity])}</span>${dur}</span></li>`;
}

export function renderPage(data, lang) {
  const L = S[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? SITE_URL : SITE_URL + 'zh/';
  const now = Date.parse(data.generated_at);
  const tracked = data.providers.filter((p) => p.status_page);
  const untracked = data.providers.filter((p) => !p.status_page);
  const byProv = new Map(tracked.map((p) => [p.id, []]));
  for (const i of data.incidents) byProv.get(i.provider)?.push(i);
  const winStart = Date.parse(data.providers.find((p) => p.daily.length)?.daily[0].date + 'T00:00:00Z') || now - 90 * 86400000;

  // --- last 24 hours
  const hot = [];
  const quiet = [];
  for (const p of tracked) {
    const recent = byProv.get(p.id).filter((i) => i.severity !== 'none' && (i.ongoing || Date.parse(i.resolved_at) > now - 86400000));
    if (recent.length) hot.push({ p, recent });
    else quiet.push(p);
  }
  hot.sort((a, b) => b.recent.some((i) => i.ongoing) - a.recent.some((i) => i.ongoing) || b.recent.length - a.recent.length);
  const rank = { critical: 3, major: 2, minor: 1, unknown: 0, none: 0 };
  let today = '';
  if (!hot.length) today = `<p class="big">${L.none24}</p>`;
  for (const { p, recent } of hot) {
    const w = recent.reduce((a, i) => (rank[i.severity] > rank[a] ? i.severity : a), 'unknown');
    const live = recent.some((i) => i.ongoing);
    const items = recent
      .slice(0, 4)
      .map((i) => `<li>${time(i.started_at, 'short')}<a href="${esc(i.url)}" rel="nofollow noopener">${esc(i.title)}</a>${i.ongoing ? `<span class="tag live">${L.ongoing}</span>` : `<span class="small">${L.min(i.duration_minutes)}</span>`}${i.api ? '' : `<span class="tag">${L.nonApi}</span>`}</li>`)
      .join('');
    today += `<div class="trow"><div class="who"><span class="dot ${w}"></span>${esc(p.name)}</div><div class="what"><div class="count">${L.incidents(recent.length)}${live ? ` · <span class="warn">${L.ongoing}</span>` : ''}</div><ul class="ilist">${items}</ul></div></div>`;
  }
  if (hot.length && quiet.length) today += `<p class="quiet">${L.quiet(quiet.length, quiet.map((p) => esc(p.name)).join(lang === 'zh' ? '、' : ', '))}</p>`;

  // --- 90 days
  const rows = tracked
    .map((p) => {
      const bars = p.daily
        .map((d) => `<i data-l="${dayLevel(d)}" title="${esc(L.perDay(d.date, pct(d.availability), d.incident_minutes === null ? L.noData : L.min(d.incident_minutes)))}"></i>`)
        .join('');
      const list = byProv
        .get(p.id)
        .filter((i) => Date.parse(i.started_at) >= winStart || i.ongoing)
        .map((i) => incidentLine(i, L))
        .join('');
      const months = p.monthly
        .map((m) => `<div>${m.month}<b>${pct(m.availability)}</b>${L.incidents(m.incidents ?? 0)} · ${L.min(m.incident_minutes)}</div>`)
        .join('');
      const w = p.window;
      const has = p.daily.length > 0;
      return `<details class="prow" id="${p.id}"><summary><span class="name">${esc(p.name)}${p.fetch_ok === false ? `<br><span class="warn">${L.fetchFailed}</span>` : ''}</span><span class="avail num">${has ? pct(w.availability) : `<span class="small">${L.noData}</span>`}</span><span class="cnt num">${w.incidents ?? '—'}</span><span class="dur num small">${has ? L.min(w.incident_minutes) : '—'}</span><span class="bars" aria-hidden="true">${bars}</span><span class="chev"></span><span class="mob">${L.incidents(w.incidents ?? 0)} · ${L.min(w.incident_minutes)}</span></summary>
<div class="detail"><p class="note">${L.statusPage}: <a href="${esc(p.status_page)}" rel="nofollow noopener">${esc(p.status_page.replace(/^https:\/\//, '').replace(/\/$/, ''))}</a>${p.note ? ` · ${esc(p.note[lang])}` : ''}</p><div class="months">${months}</div>${list ? `<ul class="inc">${list}</ul>` : `<p class="small">${L.noIncidents}</p>`}</div></details>`;
    })
    .join('\n');

  const nopage = untracked.map((p) => `<div><b>${esc(p.name)}</b><span>${esc(p.note?.[lang] || '')}</span></div>`).join('');
  const dataRows = L.dataRows.map(([label, path]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a></td></tr>`).join('');

  const desc = lang === 'en'
    ? `Which LLM API had an outage today? Incidents and 90-day uptime of ${tracked.map((p) => p.name).join(', ')}, from official status pages only. Free JSON and CSV.`
    : `今天哪家大模型 API 出过问题？${tracked.map((p) => p.name).join('、')} 的事故和近 90 天可用率，只取官方状态页。可下载 JSON 和 CSV。`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'LLM API incidents and uptime (official status pages)' : '大模型 API 故障与可用率（官方状态页）',
    description: desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/incidents.json' },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE_URL + 'v1/incidents.csv' },
    ],
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE_URL}">
<link rel="alternate" hreflang="zh-CN" href="${SITE_URL}zh/">
<link rel="alternate" type="application/json" href="${SITE_URL}v1/incidents.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='1' y='9' width='3' height='6' fill='%23888'/%3E%3Crect x='6.5' y='5' width='3' height='10' fill='%23888'/%3E%3Crect x='12' y='2' width='3' height='13' fill='%23c4382d'/%3E%3C/svg%3E">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="${lang === 'en' ? './' : './'}">${L.h1}</a><nav><a href="#data">${L.data}</a><a href="${REPO_URL}">GitHub</a><a href="${L.otherHref}" hreflang="${lang === 'en' ? 'zh-CN' : 'en'}">${L.other}</a></nav></div></header>
<main class="wrap">
<div class="hero"><h1>${L.h1}</h1><p class="lede">${L.lede}</p><p class="meta">${L.updated} ${time(data.generated_at)}</p></div>
<section><h2>${L.last24}</h2><div class="today">${today}</div></section>
<section><h2>${L.days90}</h2><p class="note">${L.days90Note}</p>
<div class="grid"><div class="ghead"><span>${L.colProvider}</span><span class="num">${L.colAvail}</span><span class="num">${L.colCount}</span><span class="num">${L.colTime}</span><span>${L.colDays}</span><span></span></div>
${rows}</div></section>
<section><h2>${L.noPage}</h2><p class="note">${L.noPageNote}</p><div class="nopage">${nopage}</div></section>
<section id="data"><h2>${L.dataH}</h2><table class="data">${dataRows}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul></section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${LOCAL_TIME_JS}</script>
</body>
</html>
`;
}

export function renderNotFound() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found — LLM Uptime</title><meta name="color-scheme" content="light dark"><style>body{font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;padding:16px}a{color:#0f5257}@media (prefers-color-scheme:dark){body{background:#121212;color:#eee}a{color:#7cc4ba}}</style></head><body><p>Page not found. <a href="/ai-almanac/status/">API status</a> · <a href="/ai-almanac/status/zh/">中文</a></p></body></html>`;
}
