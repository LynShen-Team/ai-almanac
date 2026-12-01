// Static page for the papers section, one per language. Pre-rendered; a few lines of script switch days, filter the
// arXiv list and turn UTC times into local time.
import { SITE_URL, REPO_URL } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'Daily AI papers · AI Almanac',
    h1: 'Papers',
    lede: 'The most upvoted papers on Hugging Face Daily Papers, and every new arXiv paper in AI, NLP and machine learning.',
    updated: 'Updated',
    navHot: 'Top papers',
    navNew: 'New on arXiv',
    navData: 'Data',
    hot: 'Top papers of the day',
    hotNote: 'Ranked by upvotes on Hugging Face Daily Papers. Summaries are the opening of each abstract.',
    upvotes: (n) => (n === 1 ? '1 upvote' : `${n} upvotes`),
    more: (n) => `${n} more`,
    newH: 'New on arXiv',
    newNote: (n, d) => `${n} new papers announced ${d} in cs.AI, cs.CL and cs.LG. Cross-lists and revisions are left out.`,
    all: 'All',
    search: 'Search titles and authors',
    none: 'No paper matches.',
    onHf: 'on HF',
    etAl: (n) => ` and ${n} more`,
    dataH: 'Use the data',
    dataRows: [
      ['Daily Papers (30 days) and the latest arXiv day (JSON)', 'v1/papers.json'],
      ['Daily Papers (CSV)', 'v1/hf-daily.csv'],
      ['Latest arXiv day (CSV)', 'v1/arxiv.csv'],
      ['JSON Schema', 'v1/papers.schema.json'],
    ],
    method: [
      'Hugging Face Daily Papers through its public API, checked every 6 hours.',
      'arXiv through its official RSS listing of new announcements, checked every 6 hours.',
      'Titles, author names, upvotes and the opening of each abstract only; read the paper at its source.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
    dateFmt: 'en-GB',
    cats: { 'cs.AI': 'cs.AI', 'cs.CL': 'cs.CL', 'cs.LG': 'cs.LG' },
    desc: 'Today’s most upvoted AI papers from Hugging Face Daily Papers and all new arXiv papers in cs.AI, cs.CL and cs.LG. Free JSON and CSV.',
  },
  zh: {
    lang: 'zh-CN',
    title: '每日论文 · AI 年鉴',
    h1: '论文',
    lede: 'Hugging Face 每日论文里点赞最多的，和 arXiv 上人工智能、自然语言、机器学习三类的全部新论文。',
    updated: '更新于',
    navHot: '热门论文',
    navNew: 'arXiv 新论文',
    navData: '数据',
    hot: '每日热门论文',
    hotNote: '按 Hugging Face 每日论文的点赞数排序。摘要取自论文摘要的开头。',
    upvotes: (n) => `${n} 赞`,
    more: (n) => `其余 ${n} 篇`,
    newH: 'arXiv 新论文',
    newNote: (n, d) => `${d} 公布的 cs.AI、cs.CL、cs.LG 新论文 ${n} 篇，不含交叉投稿和修订版。`,
    all: '全部',
    search: '搜标题或作者',
    none: '没有匹配的论文。',
    onHf: 'HF 上榜',
    etAl: (n) => ` 等 ${n + 1} 人`,
    dataH: '使用数据',
    dataRows: [
      ['近 30 天每日论文和最新一天 arXiv（JSON）', 'v1/papers.json'],
      ['每日论文（CSV）', 'v1/hf-daily.csv'],
      ['最新一天 arXiv（CSV）', 'v1/arxiv.csv'],
      ['JSON Schema', 'v1/papers.schema.json'],
    ],
    method: [
      'Hugging Face 每日论文走公开 API，每 6 小时检查一次。',
      'arXiv 走官方 RSS 新论文列表，每 6 小时检查一次。',
      '只收标题、作者、点赞数和摘要开头，全文请到原站看。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
    dateFmt: 'zh-CN',
    cats: { 'cs.AI': '人工智能 cs.AI', 'cs.CL': '自然语言 cs.CL', 'cs.LG': '机器学习 cs.LG' },
    desc: 'Hugging Face 每日论文点赞榜，和 arXiv cs.AI、cs.CL、cs.LG 当天全部新论文。可下载 JSON 和 CSV。',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const HOT_PER_DAY = 30;
const DAY_TABS = 7;

function dayLabel(date, lang) {
  const d = new Date(date + 'T12:00:00Z');
  const wd = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { weekday: 'short', timeZone: 'UTC' }).format(d);
  return lang === 'zh' ? `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${wd}` : `${wd} ${d.getUTCDate()} ${new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(d)}`;
}

function authorsLine(p, L) {
  const shown = p.authors.slice(0, 3).join(', ');
  const rest = p.authors_total - Math.min(3, p.authors.length);
  return esc(shown) + (rest > 0 ? esc(L.etAl(rest)) : '');
}

const UP = `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M6 2.2 10 8.6H2Z" fill="currentColor"/></svg>`;

function links(p) {
  const out = [`<a href="${esc(p.url)}" rel="noopener">HF</a>`];
  if (p.arxiv) out.push(`<a href="${esc(p.arxiv)}" rel="noopener">arXiv</a>`);
  if (p.github) out.push(`<a href="${esc(p.github)}" rel="nofollow noopener">GitHub</a>`);
  return out.join('');
}

function dayPanel(day, L, lang, k) {
  const list = day.papers.slice(0, HOT_PER_DAY);
  const max = Math.max(1, ...list.map((p) => p.upvotes));
  const top = list.slice(0, 3).map((p, i) => `<article class="top card">
<div class="rank">${i + 1}</div>
<h3><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a></h3>
<p class="by">${p.org ? `<b>${esc(p.org)}</b> · ` : ''}${authorsLine(p, L)}</p>
<p class="sum">${esc(p.summary)}</p>
<div class="foot"><span class="up">${UP}${p.upvotes}</span><span class="lk">${links(p)}</span></div>
</article>`).join('');
  const rest = list.slice(3).map((p, i) => `<li><span class="n">${i + 4}</span><span class="t"><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a><span class="by">${p.org ? esc(p.org) + ' · ' : ''}${authorsLine(p, L)}</span></span><span class="bar" style="--w:${((p.upvotes / max) * 100).toFixed(1)}%"><i></i><b>${p.upvotes}</b></span><span class="lk">${links(p)}</span></li>`).join('');
  return `<div class="day" data-day="${day.date}"${k ? ' hidden' : ''}><div class="tops">${top}</div>${rest ? `<ol class="rest card">${rest}</ol>` : ''}</div>`;
}

const JS = `(()=>{const L=document.documentElement.lang;
document.querySelectorAll('time[datetime]').forEach(t=>{const d=new Date(t.getAttribute('datetime'));if(isNaN(d))return;t.title=t.textContent;t.textContent=new Intl.DateTimeFormat(L,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'}).format(d)});
const tabs=document.querySelector('.tabs');if(tabs){const ind=tabs.querySelector('.tind');const put=b=>{ind.style.width=b.offsetWidth+'px';ind.style.transform='translateX('+b.offsetLeft+'px)'};
const cur=()=>tabs.querySelector('[aria-selected=true]');put(cur());addEventListener('resize',()=>put(cur()));
tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b===cur())return;cur().setAttribute('aria-selected','false');b.setAttribute('aria-selected','true');put(b);
document.querySelectorAll('.day').forEach(d=>{const on=d.dataset.day===b.dataset.day;d.hidden=!on;if(on){d.classList.remove('swap');void d.offsetWidth;d.classList.add('swap')}})})}
const box=document.querySelector('.ax');if(box){const rows=[...box.querySelectorAll('li')],q=document.querySelector('#axq'),cnt=document.querySelector('.axn'),none=document.querySelector('.axnone');let cat='';
const run=()=>{const s=(q.value||'').trim().toLowerCase();let n=0;rows.forEach(r=>{const ok=(!cat||r.dataset.c.split(' ').includes(cat))&&(!s||r.dataset.s.includes(s));r.hidden=!ok;if(ok)n++});cnt.textContent=n;none.hidden=n>0};
q.addEventListener('input',run);document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x===b));cat=b.dataset.c;run()}))}})();`;

const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--aa-rule-2)}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--aa-ink-2);margin:0;max-width:40em}
.pmeta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.sub{display:flex;gap:4px;font-size:13.5px;flex-wrap:wrap}
.sub a{color:var(--aa-ink-2);padding:6px 12px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);transition:color .2s,border-color .2s,transform .2s var(--aa-ease)}
.sub a:hover{color:var(--aa-ink);border-color:var(--aa-rule-2);transform:translateY(-1px);text-decoration:none}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
section{padding:18px 0 6px}
.shead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 24px;margin:0 0 6px}
h2{font:600 22px/1.2 var(--aa-serif);margin:0}
.note{color:var(--aa-ink-3);font-size:13px;margin:0 0 14px;max-width:60em}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.tabs{position:relative;display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;font-size:13.5px;padding-bottom:6px}
.tabs button{font:inherit;color:var(--aa-ink-3);background:none;border:0;padding:6px 10px;cursor:pointer;white-space:nowrap;transition:color .2s}
.tabs button:hover,.tabs button[aria-selected=true]{color:var(--aa-ink)}
.tabs button[aria-selected=true]{font-weight:600}
.tind{position:absolute;left:0;bottom:2px;height:2px;border-radius:2px;background:var(--aa-ink);transition:transform .45s var(--aa-ease),width .45s var(--aa-ease)}
.tops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.top{position:relative;padding:18px 20px 14px;display:flex;flex-direction:column;gap:8px;min-width:0;transition:transform .35s var(--aa-ease),border-color .35s var(--aa-ease)}
.top:hover{transform:translateY(-3px);border-color:var(--aa-rule-2)}
.rank{font:600 44px/1 var(--aa-serif);color:var(--aa-rule-2);letter-spacing:-.03em}
.top h3{font:600 18px/1.3 var(--aa-serif);margin:0}
.by{color:var(--aa-ink-3);font-size:12.5px;margin:0}
.by b{color:var(--aa-ink-2);font-weight:600}
.sum{color:var(--aa-ink-2);font-size:13.5px;margin:0;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.foot{margin-top:auto;padding-top:8px;border-top:1px solid var(--aa-rule);display:flex;align-items:center;justify-content:space-between;gap:10px}
.up{display:inline-flex;align-items:center;gap:5px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--aa-s-b)}
.lk{display:flex;gap:2px;font-size:12px}
.lk a{color:var(--aa-ink-3);padding:2px 7px;border-radius:999px;border:1px solid var(--aa-rule)}
.lk a:hover{color:var(--aa-ink);border-color:var(--aa-rule-2);text-decoration:none}
.rest{list-style:none;margin:14px 0 0;padding:4px 18px;max-height:520px;overflow:auto;scrollbar-width:thin}
.rest li{display:grid;grid-template-columns:28px minmax(0,1fr) 150px auto;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--aa-rule)}
.rest li:last-child{border-bottom:0}
.rest .n{color:var(--aa-ink-3);font:600 15px var(--aa-serif);text-align:right}
.rest .t{min-width:0;display:flex;flex-direction:column;gap:2px}
.rest .t a{font-weight:550}
.bar{position:relative;height:20px;display:flex;align-items:center}
.bar i{position:absolute;left:0;top:5px;bottom:5px;width:var(--w);border-radius:3px;background:color-mix(in srgb,var(--aa-s-b) 55%,transparent);transform-origin:0 50%;animation:grow 1s var(--aa-ease) both;animation-delay:.25s}
.bar b{position:relative;margin-left:calc(var(--w) + 8px);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--aa-ink-2)}
@keyframes grow{from{transform:scaleX(0)}}
.day.swap .top,.day.swap .rest{animation:rise .55s var(--aa-ease) both}.day.swap .top:nth-child(2){animation-delay:50ms}.day.swap .top:nth-child(3){animation-delay:100ms}.day.swap .rest{animation-delay:140ms}
.tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px}
.chips{display:flex;gap:4px;flex-wrap:wrap}
.chips button{font:inherit;font-size:13px;color:var(--aa-ink-2);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:5px 12px;cursor:pointer;transition:color .2s,border-color .2s,background-color .2s}
.chips button:hover{color:var(--aa-ink);border-color:var(--aa-rule-2)}
.chips button[aria-pressed=true]{background:var(--aa-ink);color:var(--aa-bg);border-color:var(--aa-ink)}
#axq{flex:1;min-width:180px;max-width:320px;font:inherit;font-size:13.5px;color:var(--aa-ink);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:6px 14px;outline:none;transition:border-color .2s}
#axq:focus{border-color:var(--aa-ink-3)}
.axc{color:var(--aa-ink-3);font-size:13px;font-variant-numeric:tabular-nums}
.ax{list-style:none;margin:0;padding:4px 18px;max-height:620px;overflow:auto;scrollbar-width:thin}
.ax li{padding:10px 0;border-bottom:1px solid var(--aa-rule)}
.ax li:last-child{border-bottom:0}
.ax .t{font-weight:550}
.ax .m{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;color:var(--aa-ink-3);font-size:12.5px;margin-top:2px}
.ax .c{font:11.5px var(--aa-mono);color:var(--aa-ink-3)}
.ax .hf{font-size:11.5px;color:var(--aa-s-b);border:1px solid color-mix(in srgb,var(--aa-s-b) 50%,transparent);border-radius:999px;padding:0 7px}
.ax .s{color:var(--aa-ink-2);font-size:13px;margin:3px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.axnone{color:var(--aa-ink-3);padding:20px 0;margin:0}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--aa-sans);color:var(--aa-ink-3);margin-left:8px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--aa-ink-3);border-bottom:1.5px solid var(--aa-ink-3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--aa-ease)}
.fold[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.fold .fin{padding:0 18px 16px}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
table.data code{font:12.5px var(--aa-mono);word-break:break-all}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:900px){.tops{grid-template-columns:1fr}.top .sum{-webkit-line-clamp:3}}
@media (max-width:760px){.pmeta{align-items:flex-start}.rest{padding:4px 12px}.rest li{grid-template-columns:24px minmax(0,1fr);row-gap:4px}.rest .bar,.rest .lk{grid-column:2}.ax{padding:4px 12px}table.data tr{display:block;padding:8px 0;border-top:1px solid var(--aa-rule)}table.data td{display:block;padding:2px 0;border:0}}
@media (prefers-reduced-motion:reduce){.rise,.bar i,.day.swap .top,.day.swap .rest{animation:none}.top,.tind{transition:none}}`;

export function renderPage(data, lang) {
  const L = S[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? SITE_URL : SITE_URL + 'zh/';
  const days = data.hf_daily.filter((d) => d.papers.length).slice(0, DAY_TABS);
  const tabs = days.map((d, k) => `<button type="button" role="tab" data-day="${d.date}" aria-selected="${k === 0}">${esc(dayLabel(d.date, lang))}</button>`).join('');
  const panels = days.map((d, k) => dayPanel(d, L, lang, k)).join('');
  const hfIds = new Map();
  for (const d of data.hf_daily) for (const p of d.papers) if (!hfIds.has(p.id)) hfIds.set(p.id, p);

  const ax = data.arxiv;
  const cats = ['cs.CL', 'cs.AI', 'cs.LG'];
  const axRows = (ax?.papers || []).map((p) => {
    const mine = p.categories.filter((c) => cats.includes(c));
    const hf = hfIds.get(p.id);
    const search = (p.title + ' ' + p.authors.join(' ')).toLowerCase();
    return `<li data-c="${mine.join(' ')}" data-s="${esc(search)}"><a class="t" href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a><div class="m"><span>${authorsLine(p, L)}</span><span class="c">${esc(p.categories.slice(0, 3).join(' · '))}</span>${hf ? `<a class="hf" href="${esc(hf.url)}" rel="noopener">${L.onHf} ${hf.upvotes}</a>` : ''}</div>${p.summary ? `<p class="s">${esc(p.summary)}</p>` : ''}</li>`;
  }).join('');
  const chips = [['', L.all], ...cats.map((c) => [c, L.cats[c]])].map(([c, n], k) => `<button type="button" data-c="${c}" aria-pressed="${k === 0}">${esc(n)}</button>`).join('');
  const dataRows = L.dataRows.map(([label, path]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a></td></tr>`).join('');
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'Daily AI papers' : '每日 AI 论文',
    description: L.desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/papers.json' }],
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE_URL}">
<link rel="alternate" hreflang="zh-CN" href="${SITE_URL}zh/">
<link rel="alternate" type="application/json" href="${SITE_URL}v1/papers.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${L.h1}"><a href="#hot">${L.navHot}</a><a href="#new">${L.navNew}</a><a href="#data">${L.navData}</a></nav><p class="meta">${L.updated} <time datetime="${data.generated_at}">${data.generated_at.slice(0, 16).replace('T', ' ')} UTC</time></p></div></div>
<section id="hot" class="rise" style="--i:2"><div class="shead"><h2>${L.hot}</h2><div class="tabs" role="tablist">${tabs}<span class="tind" aria-hidden="true"></span></div></div><p class="note">${L.hotNote}</p>${panels}</section>
${ax ? `<section id="new"><div class="shead"><h2>${L.newH}</h2></div><p class="note">${esc(L.newNote(ax.papers.length, ax.announced))}</p>
<div class="tools"><div class="chips">${chips}</div><input id="axq" type="search" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><span class="axc"><span class="axn">${ax.papers.length}</span></span></div>
<div class="card"><ul class="ax">${axRows}</ul><p class="axnone" hidden>${L.none}</p></div></section>` : ''}
<section id="data"><details class="fold card" data-anim><summary><span>${L.dataH}<small>JSON · CSV</small></span><span class="chev"></span></summary><div class="fin"><table class="data">${dataRows}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul></div></details></section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}
