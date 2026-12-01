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
    dataH: 'How it is counted',
    sum: ['Ongoing now', 'Incidents, last 24 h', 'Lowest 90-day availability'],
    sumOf: (n, t) => `of ${t} providers`,
    dataRows: [
      ['All incidents and daily / monthly figures (JSON)', 'v1/incidents.json'],
      ['Incidents (CSV)', 'v1/incidents.csv'],
      ['Daily availability (CSV)', 'v1/daily.csv'],
      ['Monthly availability (CSV)', 'v1/monthly.csv'],
      ['JSON Schema', 'v1/incidents.schema.json'],
    ],
    method: [
      'Only official status pages are read. Nothing is measured or guessed.',
      'Read every 5 minutes by GitHub Actions (the current state every minute or so by the web server); a page that cannot be read opens an issue.',
      'Severity is the provider’s own label. Providers label differently, so compare with care.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
    min: (m) => fmtDur(m, 'en'),
    perDay: (d, a, m) => `${d} · ${a} · ${m}`,
    dateFmt: 'en-GB',
    legend: [['0', 'No incident'], ['1', 'Under 1 h'], ['2', '1–4 h'], ['3', '4 h or more'], ['x', 'No data']],
    navNow: 'Last 24 h',
    navDays: '90 days',
    navData: 'Method',
    tip: (d, a, m) => `${d} · ${a} · ${m}`,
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
    dataH: '计算方法',
    sum: ['正在故障', '近 24 小时事故', '近 90 天最低可用率'],
    sumOf: (n, t) => `共 ${t} 家`,
    dataRows: [
      ['全部事故和每天、每月数据（JSON）', 'v1/incidents.json'],
      ['事故列表（CSV）', 'v1/incidents.csv'],
      ['每天可用率（CSV）', 'v1/daily.csv'],
      ['每月可用率（CSV）', 'v1/monthly.csv'],
      ['JSON Schema', 'v1/incidents.schema.json'],
    ],
    method: [
      '只读官方状态页，不自己探测，也不猜。',
      'GitHub Actions 每 5 分钟读取一次（当前状态由网页服务器约每分钟读取）；读不到的页面会自动开 issue。',
      '严重程度用厂商自己的标注。各家标准不同，比较时要注意。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
    min: (m) => fmtDur(m, 'zh'),
    perDay: (d, a, m) => `${d} · ${a} · ${m}`,
    dateFmt: 'zh-CN',
    legend: [['0', '无事故'], ['1', '不到 1 小时'], ['2', '1–4 小时'], ['3', '4 小时以上'], ['x', '无数据']],
    navNow: '过去 24 小时',
    navDays: '近 90 天',
    navData: '方法',
    tip: (d, a, m) => `${d} · ${a} · ${m}`,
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
:root{--bg:var(--aa-bg);--panel:var(--aa-card);--ink:var(--aa-ink);--ink2:var(--aa-ink-2);--ink3:var(--aa-ink-3);--rule:var(--aa-rule);--rule2:var(--aa-rule-2);--hover:var(--aa-hover);
--ok:var(--aa-ok);--s1:var(--aa-st1);--s2:var(--aa-st2);--s3:var(--aa-st3);--sx:var(--aa-nodata);--font:var(--aa-sans);--mono:var(--aa-mono);--ease:var(--aa-ease)}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--ink);font:15px/1.55 var(--font);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--rule2);text-underline-offset:3px;transition:text-decoration-color .2s}a:hover{text-decoration-color:currentColor}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--ink2);margin:0;max-width:40em}
.pmeta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.sub{display:flex;gap:4px;font-size:13.5px}
.sub a{color:var(--ink2);text-decoration:none;padding:6px 12px;border-radius:999px;border:1px solid var(--rule);background:var(--panel);transition:color .2s,border-color .2s,transform .2s var(--ease)}
.sub a:hover{color:var(--ink);border-color:var(--rule2);transform:translateY(-1px)}
.meta{color:var(--ink3);font-size:13px;margin:0}
section{padding:18px 0 6px}
.shead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 24px;margin:0 0 10px}
h2{font:600 22px/1.2 var(--aa-serif);margin:0}
.card{background:var(--panel);border:1px solid var(--rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.today{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.trow{padding:14px 16px 12px;display:flex;flex-direction:column;gap:8px;min-width:0}
.trow .who{font-weight:600;font-size:16px;display:flex;align-items:center;gap:9px}
.trow .count{color:var(--ink2);font-size:12.5px;font-weight:500;margin-left:auto}
.ilist{list-style:none;margin:0;padding:0;font-size:13.5px}
.ilist li{padding:4px 0;display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:baseline;border-top:1px solid var(--rule)}
.ilist li a{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none}
.ilist li a:hover{text-decoration:underline}
.ilist time,.small{color:var(--ink3);font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.quiet{color:var(--ink2);margin:12px 0 0;font-size:14px;display:flex;gap:9px;align-items:baseline}
.big{font-size:18px;font-weight:600;padding:16px 18px;margin:0;display:flex;gap:10px;align-items:center}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block;flex:none;background:var(--ink3)}
.dot.ok{background:var(--ok)}.dot.minor{background:var(--s1)}.dot.major{background:var(--s2)}.dot.critical{background:var(--s3)}.dot.unknown,.dot.none{background:var(--ink3)}
.tag{font-size:11.5px;padding:1px 7px;border-radius:999px;border:1px solid var(--rule2);color:var(--ink2);white-space:nowrap}
.tag.live{border-color:var(--s3);color:var(--s3);font-weight:600;animation:pulse 2.4s ease-in-out infinite}
@keyframes pulse{50%{opacity:.55}}
.note{color:var(--ink3);font-size:13px;margin:0 0 12px;max-width:60em}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12.5px;color:var(--ink2)}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:10px;height:10px;border-radius:3px;background:var(--ok)}
.legend i[data-l="1"]{background:var(--s1)}.legend i[data-l="2"]{background:var(--s2)}.legend i[data-l="3"]{background:var(--s3)}.legend i[data-l="x"]{background:var(--sx)}
.grid{padding:4px 18px}
.ghead,.prow>summary{display:grid;grid-template-columns:minmax(130px,1.2fr) 88px 60px 104px minmax(220px,3fr) 16px;gap:14px;align-items:center}
.ghead{font-size:12px;color:var(--ink3);padding:10px 0;border-bottom:1px solid var(--rule)}
.num{text-align:right;font-variant-numeric:tabular-nums}
.prow{border-bottom:1px solid var(--rule)}.prow:last-child{border-bottom:0}
.prow>summary{list-style:none;cursor:pointer;padding:10px 8px;margin:0 -8px;border-radius:8px;transition:background-color .2s var(--ease)}
.prow>summary::-webkit-details-marker{display:none}
.prow>summary:hover{background:var(--hover)}
.prow .name{font-weight:600}
.prow .avail{font-weight:650;font-size:15.5px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--ink3);border-bottom:1.5px solid var(--ink3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--ease)}
.prow[open] .chev{transform:rotate(-135deg);margin-top:4px}
.bars{display:flex;gap:2px;height:24px;align-items:stretch;animation:wipe 1s var(--ease) both;animation-delay:calc(var(--r,0) * 45ms + 120ms)}
@keyframes wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.bars i{flex:1;border-radius:2px;background:var(--ok);min-width:1px;transform-origin:50% 100%;transition:transform .18s var(--ease),opacity .18s}
.bars i[data-l="1"]{background:var(--s1)}.bars i[data-l="2"]{background:var(--s2)}.bars i[data-l="3"]{background:var(--s3)}.bars i[data-l="x"]{background:var(--sx)}
.bars:hover i{opacity:.55}.bars i:hover{opacity:1;transform:scaleY(1.25)}
.daytip{position:fixed;z-index:70;pointer-events:none;padding:7px 10px;border-radius:8px;background:var(--ink);color:var(--bg);font-size:12px;line-height:1.35;white-space:nowrap;opacity:0;transform:translate(-50%,calc(-100% - 10px));transition:opacity .15s;font-variant-numeric:tabular-nums}
.daytip.on{opacity:1}
.warn{color:var(--s3);font-size:12px}
.detail{padding:6px 0 18px}
.months{display:flex;gap:28px;flex-wrap:wrap;margin:6px 0 14px;font-size:13px;color:var(--ink2)}
.months b{display:block;color:var(--ink);font-size:15px;font-variant-numeric:tabular-nums}
.inc{list-style:none;margin:0;padding:0;border-top:1px solid var(--rule);max-height:340px;overflow:auto;scrollbar-width:thin}
.inc li{display:grid;grid-template-columns:150px 1fr auto;gap:4px 16px;padding:8px 0;border-bottom:1px solid var(--rule);align-items:baseline;font-size:14px}
.inc li.off{opacity:.6}
.inc .t{min-width:0}
.inc .t a{text-decoration:none}.inc .t a:hover{text-decoration:underline}
.inc .c{display:block;color:var(--ink3);font-size:12.5px;margin-top:2px}
.inc .r{display:flex;gap:8px;align-items:center;justify-content:flex-end;font-size:13px;color:var(--ink2);white-space:nowrap}
.folds{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;padding-top:18px}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--font);color:var(--ink3);margin-left:8px}
.fold>summary .chev{flex:none}
.fold[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.fold .fin{padding:0 18px 16px}
.sumrow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:4px 0 28px}
.sum{display:flex;flex-direction:column;gap:2px;padding:14px 18px 16px;border-radius:16px;background:var(--aa-card);border:1px solid var(--aa-rule);box-shadow:var(--aa-shadow)}
.sum span{font-size:12.5px;color:var(--aa-ink-3)}.sum b{font:500 clamp(30px,3.4vw,40px)/1.1 var(--aa-disp);font-variant-numeric:tabular-nums;letter-spacing:-.01em}.sum small{font-size:12.5px;color:var(--aa-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sum.bad b{color:var(--aa-st2)}
@media (max-width:640px){.sumrow{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.sum{padding:10px 12px 12px;border-radius:12px}.sum b{font-size:26px}.sum span,.sum small{font-size:11.5px}}
.nopage div{display:grid;grid-template-columns:minmax(110px,160px) 1fr;gap:4px 18px;padding:10px 0;border-top:1px solid var(--rule)}
.nopage b{font-weight:600}.nopage span{color:var(--ink2);font-size:14px}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--rule);vertical-align:top}
table.data code{font:12.5px var(--mono);word-break:break-all}
table.data a{text-decoration:none}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--ink2);font-size:13.5px}
footer{margin-top:36px;border-top:1px solid var(--rule);padding:18px 0 36px;color:var(--ink3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .7s var(--ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:760px){
.ghead{display:none}
.grid{padding:4px 12px}
.prow>summary{grid-template-columns:1fr auto 16px;grid-template-areas:"n a c" "b b b" "m m m";row-gap:8px}
.prow .name{grid-area:n}.prow .avail{grid-area:a}.prow .chev{grid-area:c}.prow .bars{grid-area:b}
.prow .cnt,.prow .dur{display:none}.prow .mob{grid-area:m;display:block}
.folds{grid-template-columns:1fr}
.nopage div{grid-template-columns:1fr}
.inc li{grid-template-columns:1fr}.inc .r{justify-content:flex-start}
.pmeta{align-items:flex-start}
table.data tr{display:block;padding:8px 0;border-top:1px solid var(--rule)}table.data td{display:block;padding:2px 0;border:0}
}
@media (prefers-reduced-motion:reduce){.bars,.rise,.tag.live{animation:none}.bars i{transition:none}}
.mob{display:none;color:var(--ink3);font-size:12.5px}

`;

const LOCAL_TIME_JS = `(()=>{const L=document.documentElement.lang;const f=new Intl.DateTimeFormat(L,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'});
const g=new Intl.DateTimeFormat(L,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
document.querySelectorAll('time[datetime]').forEach(t=>{const d=new Date(t.getAttribute('datetime'));if(isNaN(d))return;t.title=t.textContent;t.textContent=(t.classList.contains('short')?g:f).format(d);});})();`;

// Day-bar tooltip: one floating label that follows the pointer across the 90-day strips.
const TIP_JS = `(()=>{const t=document.createElement('div');t.className='daytip';t.setAttribute('role','tooltip');document.body.appendChild(t);
document.addEventListener('pointerover',e=>{const i=e.target.closest('.bars i');if(!i){t.classList.remove('on');return}const r=i.getBoundingClientRect();t.textContent=i.dataset.tip;t.style.left=(r.left+r.width/2)+'px';t.style.top=r.top+'px';t.classList.add('on')});
addEventListener('scroll',()=>t.classList.remove('on'),{passive:true});})();`;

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
    const recent = byProv.get(p.id).filter((i) => i.api && i.severity !== 'none' && (i.ongoing || Date.parse(i.resolved_at) > now - 86400000));
    if (recent.length) hot.push({ p, recent });
    else quiet.push(p);
  }
  hot.sort((a, b) => b.recent.some((i) => i.ongoing) - a.recent.some((i) => i.ongoing) || b.recent.length - a.recent.length);
  const rank = { critical: 3, major: 2, minor: 1, unknown: 0, none: 0 };
  let today = '';
  let quietLine = '';
  if (!hot.length) today = `<p class="big card"><span class="dot ok"></span>${L.none24}</p>`;
  else {
    today = '<div class="today">';
    hot.forEach(({ p, recent }, k) => {
      const w = recent.reduce((a, i) => (rank[i.severity] > rank[a] ? i.severity : a), 'unknown');
      const live = recent.some((i) => i.ongoing);
      const items = recent
        .slice(0, 3)
        .map((i) => `<li>${time(i.started_at, 'short')}<a href="${esc(i.url)}" rel="nofollow noopener" title="${esc(i.title)}">${esc(i.title)}</a><span>${i.ongoing ? `<span class="tag live">${L.ongoing}</span>` : `<span class="small">${L.min(i.duration_minutes)}</span>`}${i.api ? '' : ` <span class="tag">${L.nonApi}</span>`}</span></li>`)
        .join('');
      today += `<div class="trow card rise" style="--i:${k}"><div class="who"><span class="dot ${w}"></span>${esc(p.name)}<span class="count">${L.incidents(recent.length)}${live ? ` · <span class="warn">${L.ongoing}</span>` : ''}</span></div><ul class="ilist">${items}</ul></div>`;
    });
    today += '</div>';
  }
  if (hot.length && quiet.length) quietLine = `<p class="quiet"><span class="dot ok"></span><span>${L.quiet(quiet.length, quiet.map((p) => esc(p.name)).join(lang === 'zh' ? '、' : ', '))}</span></p>`;

  // --- summary: three figures above everything else, the first thing a reader looks for.
  const ongoingN = tracked.filter((p) => byProv.get(p.id).some((i) => i.api && i.ongoing)).length;
  const inc24 = hot.reduce((n, h) => n + h.recent.length, 0);
  const worst = tracked.filter((p) => p.daily.length && p.window).sort((a, b) => a.window.availability - b.window.availability)[0];
  const summary = `<div class="sumrow rise" style="--i:1"><div class="sum${ongoingN ? ' bad' : ''}"><span>${L.sum[0]}</span><b>${ongoingN}</b><small>${L.sumOf(ongoingN, tracked.length)}</small></div><div class="sum"><span>${L.sum[1]}</span><b>${inc24}</b><small>${hot.map((h) => esc(h.p.name)).slice(0, 3).join(lang === 'zh' ? '、' : ', ') || '—'}</small></div><div class="sum"><span>${L.sum[2]}</span><b>${worst ? pct(worst.window.availability) : '—'}</b><small>${worst ? esc(worst.name) : ''}</small></div></div>`;

  // --- 90 days
  const rows = tracked
    .map((p, r) => {
      const bars = p.daily
        .map((d) => `<i data-l="${dayLevel(d)}" data-tip="${esc(L.tip(d.date, pct(d.availability), d.incident_minutes === null ? L.noData : L.min(d.incident_minutes)))}"></i>`)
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
      return `<details class="prow" id="${p.id}" data-anim><summary><span class="name">${esc(p.name)}${p.fetch_ok === false ? `<br><span class="warn">${L.fetchFailed}</span>` : ''}</span><span class="avail num">${has ? pct(w.availability) : `<span class="small">${L.noData}</span>`}</span><span class="cnt num">${w.incidents ?? '—'}</span><span class="dur num small">${has ? L.min(w.incident_minutes) : '—'}</span><span class="bars" style="--r:${r}" aria-hidden="true">${bars}</span><span class="chev"></span><span class="mob">${L.incidents(w.incidents ?? 0)} · ${L.min(w.incident_minutes)}</span></summary>
<div class="detail"><p class="note">${L.statusPage}: <a href="${esc(p.status_page)}" rel="nofollow noopener">${esc(p.status_page.replace(/^https:\/\//, '').replace(/\/$/, ''))}</a>${p.note ? ` · ${esc(p.note[lang])}` : ''}</p><div class="months">${months}</div>${list ? `<ul class="inc">${list}</ul>` : `<p class="small">${L.noIncidents}</p>`}</div></details>`;
    })
    .join('\n');

  const nopage = untracked.map((p) => `<div><b>${esc(p.name)}</b><span>${esc(p.note?.[lang] || '')}</span></div>`).join('');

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
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${L.h1}"><a href="#now">${L.navNow}</a><a href="#days">${L.navDays}</a><a href="#notes">${L.navData}</a></nav><p class="meta">${L.updated} ${time(data.generated_at)}</p></div></div>
${summary}
<section id="now"><div class="shead"><h2>${L.last24}</h2></div>${today}${quietLine}</section>
<section id="days"><div class="shead"><h2>${L.days90}</h2><div class="legend" aria-label="${esc(L.colDays)}">${L.legend.map(([l, t]) => `<span><i data-l="${l}"></i>${t}</span>`).join('')}</div></div><p class="note">${L.days90Note}</p>
<div class="grid card"><div class="ghead"><span>${L.colProvider}</span><span class="num">${L.colAvail}</span><span class="num">${L.colCount}</span><span class="num">${L.colTime}</span><span>${L.colDays}</span><span></span></div>
${rows}</div></section>
<section id="notes" class="folds">
<details class="fold card" data-anim><summary><span>${L.dataH}</span><span class="chev"></span></summary><div class="fin"><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul></div></details>
<details class="fold card" data-anim><summary><span>${L.noPage}<small>${untracked.length}</small></span><span class="chev"></span></summary><div class="fin"><p class="note">${L.noPageNote}</p><div class="nopage">${nopage}</div></div></details>
</section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${LOCAL_TIME_JS}</script>
<script>${TIP_JS}</script>
</body>
</html>
`;
}

export function renderNotFound() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found — LLM Uptime</title><meta name="color-scheme" content="light dark"><style>body{font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;padding:16px}a{color:#0f5257}@media (prefers-color-scheme:dark){body{background:#121212;color:#eee}a{color:#7cc4ba}}</style></head><body><p>Page not found. <a href="/ai-almanac/status/">API status</a> · <a href="/ai-almanac/status/zh/">中文</a></p></body></html>`;
}
