// Static page, one per language: what takes effect next, then every item by month, filterable by jurisdiction.
import { SITE_URL, REPO_URL } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'AI policy · Loop',
    h1: 'AI policy',
    lede: 'Laws, rules and official actions on AI in China, the EU and the US. Official sources only, each with its link.',
    updated: 'Updated',
    next: 'Taking effect',
    inDays: (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`),
    all: 'All',
    J: { cn: 'China', eu: 'EU', us: 'US' },
    K: { law: 'Law', regulation: 'Regulation', 'executive-order': 'Executive order', guidance: 'Guidance', standard: 'Standard', consultation: 'Draft for comment', 'export-control': 'Export control', milestone: 'Takes effect' },
    D: { published: 'published', adopted: 'adopted', signed: 'signed', effective: 'in force', applies: 'applies' },
    effective: 'effective',
    source: 'Official text',
    month: (m) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    dataH: 'Data',
    dataRows: [['All items (JSON)', 'v1/policy.json'], ['All items (CSV)', 'v1/policy.csv'], ['JSON Schema', 'v1/policy.schema.json']],
    method: ['Only government websites and official journals. Summaries are ours; follow the link for the text.', 'Items from the last 12 months also appear on the Latest page.'],
    license: 'Code MIT · Data CC BY 4.0',
    repo: 'Source on GitHub',
  },
  zh: {
    lang: 'zh-CN',
    title: 'AI 政策法规 · Loop',
    h1: 'AI 政策法规',
    lede: '中国、欧盟、美国关于人工智能的法律、规章和官方动作。只收官方来源，每条附原文链接。',
    updated: '更新于',
    next: '即将生效',
    inDays: (n) => (n === 0 ? '今天' : n === 1 ? '明天' : `${n} 天后`),
    all: '全部',
    J: { cn: '中国', eu: '欧盟', us: '美国' },
    K: { law: '法律', regulation: '规章', 'executive-order': '行政令', guidance: '指南', standard: '标准', consultation: '征求意见', 'export-control': '出口管制', milestone: '生效节点' },
    D: { published: '发布', adopted: '通过', signed: '签署', effective: '施行', applies: '适用' },
    effective: '施行',
    source: '原文',
    month: (m) => `${m.slice(0, 4)} 年 ${Number(m.slice(5))} 月`,
    dataH: '数据',
    dataRows: [['全部条目（JSON）', 'v1/policy.json'], ['全部条目（CSV）', 'v1/policy.csv'], ['JSON Schema', 'v1/policy.schema.json']],
    method: ['只用政府网站和官方公报。摘要是我们写的，原文请看链接。', '近 12 个月的条目也会出现在「最新动态」里。'],
    license: '代码 MIT · 数据 CC BY 4.0',
    repo: 'GitHub 源码',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAY = 86400000;

const CSS = `
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.6 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}a:hover{text-decoration-color:currentColor}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
h2{font:600 22px/1.2 var(--aa-serif);margin:0 0 12px}
.lede{color:var(--aa-ink-2);margin:0;max-width:42em}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.next{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:26px}
.nx{padding:16px 18px;display:flex;flex-direction:column;gap:8px;text-decoration:none;color:inherit;transition:transform .35s var(--aa-ease),border-color .35s}
.nx[hidden]{display:none}
.nx:hover{transform:translateY(-3px);border-color:var(--aa-rule-2)}
.nx .when{display:flex;align-items:baseline;gap:8px}
.nx .when b{font:600 30px/1 var(--aa-serif);color:var(--aa-s-b);font-variant-numeric:tabular-nums}
.nx .when span{font-size:13px;color:var(--aa-ink-3)}
.nx .t{font-weight:600;line-height:1.4}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.chip{font:inherit;font-size:13px;color:var(--aa-ink-2);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:5px 14px;cursor:pointer;transition:color .2s,border-color .2s,background-color .2s}
.chip:hover{color:var(--aa-ink);border-color:var(--aa-rule-2)}
.chip[aria-pressed=true]{background:var(--aa-ink);border-color:var(--aa-ink);color:var(--aa-bg)}
.chip small{opacity:.7;margin-left:4px}
.feed{max-height:780px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;padding:0 20px}
.mo{display:grid;grid-template-columns:130px minmax(0,1fr);gap:0 24px;padding:14px 0}.mo+.mo{border-top:1px solid var(--aa-rule)}
.mo>h3{font:600 15px/1.4 var(--aa-serif);margin:4px 0 0;color:var(--aa-ink-2);position:sticky;top:12px;align-self:start}
.it{display:grid;grid-template-columns:62px minmax(0,1fr);gap:4px 16px;padding:10px 0;scroll-margin-top:calc(var(--aa-bar-h) + 16px)}
.it+.it{border-top:1px dashed var(--aa-rule)}
.it .d{font:13px/1.6 var(--aa-mono);color:var(--aa-ink-3)}
.it .tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px}
.tag{font-size:11.5px;padding:1px 8px;border-radius:999px;border:1px solid var(--aa-rule-2);color:var(--aa-ink-2);white-space:nowrap}
.tag.j{border-color:transparent;background:var(--aa-ink);color:var(--aa-bg)}
.tag.e{border-color:var(--aa-s-b);color:var(--aa-s-b)}
.it h4{font-size:16px;font-weight:600;margin:0;line-height:1.45}
.it .o{font-size:12.5px;color:var(--aa-ink-3);margin:2px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.it p.s{margin:6px 0 4px;color:var(--aa-ink-2);font-size:14px;max-width:52em}
.it .src{font-size:13px;color:var(--aa-ink-3)}
.it[hidden],.mo[hidden]{display:none}
.it:target{animation:hl 1.6s var(--aa-ease)}
@keyframes hl{from{background:var(--aa-hover)}}
.data{margin-top:26px}
.data summary{list-style:none;cursor:pointer;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.data summary::-webkit-details-marker{display:none}
.data .fin{padding:0 18px 16px}
table.dt{border-collapse:collapse;width:100%;font-size:13.5px}
table.dt td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule)}
table.dt code{font:12.5px var(--aa-mono);word-break:break-all}table.dt a{text-decoration:none}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:860px){.next{grid-template-columns:1fr}.mo{grid-template-columns:1fr}.mo>h3{position:static;margin-bottom:4px}.feed{padding:0 14px;max-height:75vh}}
@media (max-width:520px){.it{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.rise,.it:target{animation:none}.nx{transition:none}}
`;

const JS = `(()=>{const cs=[...document.querySelectorAll('.chip[data-j]')];cs.forEach(c=>c.addEventListener('click',()=>{const j=c.dataset.j;cs.forEach(x=>x.setAttribute('aria-pressed',x===c));
document.querySelectorAll('.it').forEach(i=>i.hidden=!!j&&i.dataset.j!==j);document.querySelectorAll('.mo').forEach(m=>m.hidden=!m.querySelector('.it:not([hidden])'))}));
const t=new Date(),T=Date.UTC(t.getFullYear(),t.getMonth(),t.getDate());document.querySelectorAll('[data-eff]').forEach(e=>{const n=Math.round((Date.parse(e.dataset.eff+'T00:00:00Z')-T)/864e5);if(n<0)e.closest('.nx').hidden=true;else if(n>0)e.textContent=n})})();`;

export function renderPage(data, lang) {
  const L = S[lang];
  const zh = lang === 'zh';
  const url = zh ? SITE_URL + 'zh/' : SITE_URL;
  const base = zh ? '../' : '';
  const today = data.generated_at.slice(0, 10);
  const title = (it) => (zh ? it.title_zh : it.title_en);
  const upcoming = data.items
    .filter((it) => it.effective && it.effective >= today)
    .sort((a, b) => a.effective.localeCompare(b.effective))
    .slice(0, 3);
  const next = upcoming
    .map((it, k) => {
      const n = Math.round((Date.parse(it.effective) - Date.parse(today)) / DAY);
      return `<a class="nx card rise" style="--i:${k + 1}" href="#${it.id}"><span class="when"><b data-eff="${it.effective}">${n === 0 ? (zh ? '今天' : 'Today') : n}</b><span>${n === 0 ? '' : `${zh ? '天后' : n === 1 ? 'day' : 'days'} · `}${it.effective}</span></span><span class="tags"><span class="tag j">${L.J[it.jurisdiction]}</span> <span class="tag">${L.K[it.kind]}</span></span><span class="t">${esc(title(it))}</span></a>`;
    })
    .join('');
  const months = new Map();
  for (const it of data.items) {
    const m = it.date.slice(0, 7);
    if (!months.has(m)) months.set(m, []);
    months.get(m).push(it);
  }
  const list = [...months]
    .map(([m, its]) => {
      const rows = its
        .map((it) => {
          const orig = it.title_original !== title(it) ? `<p class="o" title="${esc(it.title_original)}">${esc(it.title_original)}</p>` : '';
          const eff = it.effective && it.effective !== it.date ? ` <span class="tag e">${L.effective} ${it.effective}</span>` : '';
          return `<article class="it" id="${it.id}" data-j="${it.jurisdiction}"><span class="d">${it.date.slice(5)}</span><div><div class="tags"><span class="tag j">${L.J[it.jurisdiction]}</span> <span class="tag">${L.K[it.kind]}</span>${eff} <span class="src">${esc(it.issuer)} · ${L.D[it.date_kind]}</span></div><h4>${esc(title(it))}</h4>${orig}<p class="s">${esc(zh ? it.summary_zh : it.summary_en)}</p><a class="src" href="${esc(it.url)}" rel="nofollow noopener">${L.source} ↗</a></div></article>`;
        })
        .join('');
      return `<section class="mo"><h3>${esc(L.month(m))}</h3><div>${rows}</div></section>`;
    })
    .join('');
  const count = (j) => data.items.filter((it) => it.jurisdiction === j).length;
  const chips = `<button type="button" class="chip" data-j="" aria-pressed="true">${L.all}<small>${data.items.length}</small></button>` + ['cn', 'eu', 'us'].map((j) => `<button type="button" class="chip" data-j="${j}" aria-pressed="false">${L.J[j]}<small>${count(j)}</small></button>`).join('');
  const desc = zh ? '中国、欧盟、美国的人工智能法律法规和监管动态，只收政府网站和官方公报，每条有日期、摘要和原文链接。可下载 JSON 和 CSV。' : 'AI laws, regulations and official actions in China, the EU and the US, from government sites and official journals only, each with date, summary and link. JSON and CSV.';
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
<link rel="alternate" type="application/json" href="${SITE_URL}v1/policy.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><p class="meta rise" style="--i:1">${L.updated} ${today}</p></div>
${next ? `<h2 class="rise">${L.next}</h2><div class="next">${next}</div>` : ''}
<div class="chips rise" style="--i:2">${chips}</div>
<div class="feed card rise" style="--i:3">${list}</div>
<details class="data card" data-anim><summary>${L.dataH}</summary><div class="fin"><table class="dt">${L.dataRows.map(([l, p]) => `<tr><td>${l}</td><td><a href="${base}${p}"><code>${SITE_URL}${p}</code></a></td></tr>`).join('')}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul></div></details>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.repo}</a></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}
