// Static page for the open-source section, one per language.
import { SITE_URL, REPO_URL } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'Open-source AI · AI Almanac',
    h1: 'Open source',
    lede: 'AI repositories gaining the most GitHub stars, trending and new models on Hugging Face, and what just landed in the Ollama library.',
    updated: 'Updated',
    nav: ['GitHub', 'Hugging Face', 'Ollama', 'Data'],
    ghH: 'Rising on GitHub',
    ghNote: (n, d) => `${n} AI repositories found through the GitHub search API, star counts stored once a day (latest ${d}). Growth is today’s count minus the stored count.`,
    tabs: { d1: 'Today', d7: 'This week', d30: 'This month', fresh: 'New repos' },
    since: (d) => `vs ${d}`,
    pending: (d) => `Star counts are stored once a day starting ${d}. This list fills in once a snapshot that old exists.`,
    freshNote: 'Created in the last 30 days, by stars.',
    stars: 'stars',
    days: (n) => (n <= 1 ? 'today' : `${n} days old`),
    hfH: 'Hugging Face',
    hfTrend: 'Trending models',
    hfNew: 'New from model makers',
    hfNewNote: (n) => `Models created in the last 60 days by ${n} official organisations, most liked first. Quantised copies left out.`,
    likes: 'likes',
    dl: 'downloads / 30 d',
    olH: 'New in Ollama',
    olNote: 'Newest models in the Ollama library.',
    pulls: 'pulls',
    dataH: 'Use the data',
    dataRows: [
      ['Everything on this page (JSON)', 'v1/opensource.json'],
      ['GitHub repositories with star growth (CSV)', 'v1/github-stars.csv'],
      ['JSON Schema', 'v1/opensource.schema.json'],
    ],
    method: [
      'GitHub: search API by topic, once a day. The trending page is not read.',
      'Hugging Face: public Hub API, every 6 hours.',
      'Ollama: the public library page, every 6 hours.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
    desc: 'Which AI repositories gained the most GitHub stars today, this week and this month; trending and new models on Hugging Face; new models in Ollama. Free JSON and CSV.',
    fmt: 'en-US',
  },
  zh: {
    lang: 'zh-CN',
    title: '开源动态 · AI 年鉴',
    h1: '开源动态',
    lede: 'GitHub 上涨星最快的 AI 仓库，Hugging Face 热门和新发布的模型，Ollama 新上架的模型。',
    updated: '更新于',
    nav: ['GitHub', 'Hugging Face', 'Ollama', '数据'],
    ghH: 'GitHub 涨星榜',
    ghNote: (n, d) => `通过 GitHub 搜索 API 找到的 ${n} 个 AI 仓库，每天记一次星数（最近一次 ${d}）。涨星数 = 今天的星数 − 当天记下的星数。`,
    tabs: { d1: '今天', d7: '本周', d30: '本月', fresh: '新仓库' },
    since: (d) => `对比 ${d}`,
    pending: (d) => `星数从 ${d} 开始每天记录，记满这么多天后这里才有数。`,
    freshNote: '近 30 天新建的仓库，按星数排。',
    stars: '星',
    days: (n) => (n <= 1 ? '今天新建' : `建了 ${n} 天`),
    hfH: 'Hugging Face',
    hfTrend: '热门模型',
    hfNew: '厂商新发布',
    hfNewNote: (n) => `${n} 家官方组织近 60 天发布的模型，按点赞排，不含量化版。`,
    likes: '赞',
    dl: '近 30 天下载',
    olH: 'Ollama 新上架',
    olNote: 'Ollama 模型库里最新的模型。',
    pulls: '次拉取',
    dataH: '使用数据',
    dataRows: [
      ['本页全部数据（JSON）', 'v1/opensource.json'],
      ['GitHub 仓库和涨星数（CSV）', 'v1/github-stars.csv'],
      ['JSON Schema', 'v1/opensource.schema.json'],
    ],
    method: [
      'GitHub：按主题用搜索 API 查，每天一次。不读 trending 页面。',
      'Hugging Face：公开 Hub API，每 6 小时一次。',
      'Ollama：公开的模型库页面，每 6 小时一次。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
    desc: '今天、本周、本月 GitHub 涨星最多的 AI 仓库；Hugging Face 热门和新模型；Ollama 新上架模型。可下载 JSON 和 CSV。',
    fmt: 'zh-CN',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TOP = 30;

function num(n, lang) {
  if (n === null || n === undefined) return '—';
  return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : 'en-US', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
}
const STAR = `<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 1.6l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.2l-3.9 2.2.9-4.3-3.2-3 4.3-.5z" fill="currentColor"/></svg>`;

function repoList(rows, key, L, lang) {
  const max = Math.max(1, ...rows.map((r) => r[key] || 0));
  return `<ol class="gh card">${rows
    .map((r, i) => {
      const [owner, name] = r.repo.split('/');
      const g = key === 'stars' ? null : r[key];
      const w = ((key === 'stars' ? r.stars : g) / max) * 100;
      return `<li><span class="n">${i + 1}</span><span class="t"><a href="${esc(r.url)}" rel="noopener"><span class="o">${esc(owner)} /</span> ${esc(name)}</a>${r.description ? `<span class="d">${esc(r.description)}</span>` : ''}<span class="m">${r.language ? `<span>${esc(r.language)}</span>` : ''}<span>${STAR} ${num(r.stars, lang)}</span>${key === 'stars' && r.created_at ? `<span>${L.days(Math.max(1, Math.round((Date.now() - Date.parse(r.created_at)) / 86400000)))}</span>` : ''}</span></span><span class="g" style="--w:${w.toFixed(1)}%"><i></i><b>${g === null ? num(r.stars, lang) : '+' + num(g, lang)}</b></span></li>`;
    })
    .join('')}</ol>`;
}

const JS = `(()=>{const L=document.documentElement.lang;
document.querySelectorAll('time[datetime]').forEach(t=>{const d=new Date(t.getAttribute('datetime'));if(isNaN(d))return;t.title=t.textContent;t.textContent=new Intl.DateTimeFormat(L,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'}).format(d)});
document.querySelectorAll('.tabs').forEach(tabs=>{const ind=tabs.querySelector('.tind'),box=tabs.closest('section');const put=b=>{ind.style.width=b.offsetWidth+'px';ind.style.transform='translateX('+b.offsetLeft+'px)'};
const cur=()=>tabs.querySelector('[aria-selected=true]');put(cur());addEventListener('resize',()=>put(cur()));if(document.fonts)document.fonts.ready.then(()=>put(cur()));
tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b===cur())return;cur().setAttribute('aria-selected','false');b.setAttribute('aria-selected','true');put(b);
box.querySelectorAll('[data-panel]').forEach(p=>{const on=p.dataset.panel===b.dataset.panel;p.hidden=!on;if(on){p.classList.remove('swap');void p.offsetWidth;p.classList.add('swap')}})})})})();`;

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
h3{font:600 17px/1.2 var(--aa-serif);margin:0 0 4px}
.note{color:var(--aa-ink-3);font-size:13px;margin:0 0 14px;max-width:60em}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.tabs{position:relative;display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;font-size:13.5px;padding-bottom:6px}
.tabs button{font:inherit;color:var(--aa-ink-3);background:none;border:0;padding:6px 10px;cursor:pointer;white-space:nowrap;transition:color .2s}
.tabs button:hover,.tabs button[aria-selected=true]{color:var(--aa-ink)}
.tabs button[aria-selected=true]{font-weight:600}
.tabs button small{font-size:11.5px;color:var(--aa-ink-3);font-weight:400;margin-left:4px}
.tind{position:absolute;left:0;bottom:2px;height:2px;border-radius:2px;background:var(--aa-ink);transition:transform .45s var(--aa-ease),width .45s var(--aa-ease)}
.gh{list-style:none;margin:0;padding:4px 18px;max-height:640px;overflow:auto;scrollbar-width:thin}
.gh li{display:grid;grid-template-columns:28px minmax(0,1fr) 170px;gap:14px;align-items:center;padding:11px 0;border-bottom:1px solid var(--aa-rule)}
.gh li:last-child{border-bottom:0}
.gh .n{color:var(--aa-ink-3);font:600 15px var(--aa-serif);text-align:right}
.gh li:nth-child(-n+3) .n{color:var(--aa-ink);font-size:20px}
.gh .t{min-width:0;display:flex;flex-direction:column;gap:2px}
.gh .t>a{font-weight:600;font-size:15px}
.gh .o{color:var(--aa-ink-3);font-weight:400}
.gh .d{color:var(--aa-ink-2);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gh .m{display:flex;gap:12px;color:var(--aa-ink-3);font-size:12px;font-variant-numeric:tabular-nums}
.gh .m span{display:inline-flex;align-items:center;gap:4px}
.g{position:relative;height:22px;display:flex;align-items:center}
.g i{position:absolute;left:0;top:6px;bottom:6px;width:var(--w);max-width:100%;border-radius:3px;background:color-mix(in srgb,var(--aa-s-a) 45%,transparent);transform-origin:0 50%;animation:grow 1s var(--aa-ease) both;animation-delay:.2s}
.g b{position:relative;margin-left:auto;padding-left:8px;font-size:14px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--aa-s-a);background:linear-gradient(90deg,transparent,var(--aa-card) 8px)}
@keyframes grow{from{transform:scaleX(0)}}
.pending{padding:28px 22px;color:var(--aa-ink-2);margin:0}
[data-panel].swap{animation:rise .5s var(--aa-ease) both}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.mlist{list-style:none;margin:0;padding:0}
.col{padding:16px 18px 8px}
.mlist li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:9px 0;border-top:1px solid var(--aa-rule)}
.mlist a{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mlist a .o{color:var(--aa-ink-3);font-weight:400}
.mlist .v{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.mlist .s{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 12px;color:var(--aa-ink-3);font-size:12px}
.mscroll{max-height:520px;overflow:auto;scrollbar-width:thin}
.ol{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.olc{padding:14px 16px;display:flex;flex-direction:column;gap:6px;min-width:0;transition:transform .35s var(--aa-ease),border-color .35s var(--aa-ease)}
.olc:hover{transform:translateY(-3px);border-color:var(--aa-rule-2)}
.olc a{font:600 16px/1.25 var(--aa-serif)}
.olc p{margin:0;color:var(--aa-ink-2);font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.chips{display:flex;flex-wrap:wrap;gap:4px}
.chip{font-size:11.5px;padding:1px 8px;border-radius:999px;border:1px solid var(--aa-rule-2);color:var(--aa-ink-2)}
.chip.sz{font-family:var(--aa-mono);border-color:var(--aa-rule)}
.olc .s{margin-top:auto;display:flex;justify-content:space-between;color:var(--aa-ink-3);font-size:12px;font-variant-numeric:tabular-nums}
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
@media (max-width:900px){.two{grid-template-columns:1fr}}
@media (max-width:760px){.pmeta{align-items:flex-start}.gh{padding:4px 12px}.gh li{grid-template-columns:22px minmax(0,1fr) 72px;gap:10px}.gh .d{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.g i{display:none}table.data tr{display:block;padding:8px 0;border-top:1px solid var(--aa-rule)}table.data td{display:block;padding:2px 0;border:0}}
@media (prefers-reduced-motion:reduce){.rise,.g i,[data-panel].swap{animation:none}.olc,.tind{transition:none}}`;

function hfItem(m, L, lang, kind) {
  const [owner, ...rest] = m.id.split('/');
  const v = kind === 'trend' ? `${num(m.likes, lang)} ${L.likes}` : (m.created_at || '').slice(0, 10);
  const meta = [m.pipeline_tag, kind === 'trend' ? `${num(m.downloads, lang)} ${L.dl}` : `${num(m.likes, lang)} ${L.likes}`, m.license].filter(Boolean);
  return `<li><a href="${esc(m.url)}" rel="noopener" title="${esc(m.id)}"><span class="o">${esc(owner)} /</span> ${esc(rest.join('/'))}</a><span class="v">${esc(v)}</span><span class="s">${meta.map((x) => `<span>${esc(x)}</span>`).join('')}</span></li>`;
}

export function renderPage(data, lang) {
  const L = S[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? SITE_URL : SITE_URL + 'zh/';
  const gh = data.github;
  const repos = gh.repos;
  const since30 = Date.now() - 30 * 86400000;
  const panels = [
    ['d1', 'gain_1d'],
    ['d7', 'gain_7d'],
    ['d30', 'gain_30d'],
  ].map(([k, key]) => {
    const has = gh.compared_with[k];
    const rows = has ? repos.filter((r) => r[key] !== null && r[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, TOP) : [];
    return { k, label: L.tabs[k], small: has ? L.since(has.slice(5)) : '', html: has && rows.length ? repoList(rows, key, L, lang) : `<p class="pending card">${esc(L.pending(gh.latest || ''))}</p>` , has: !!has };
  });
  const fresh = repos.filter((r) => r.created_at && Date.parse(r.created_at) >= since30).sort((a, b) => b.stars - a.stars).slice(0, TOP);
  panels.push({ k: 'fresh', label: L.tabs.fresh, small: '', html: `<p class="note">${L.freshNote}</p>${repoList(fresh, 'stars', L, lang)}`, has: true });
  const first = panels.find((p) => p.has).k;
  const tabs = panels.map((p) => `<button type="button" role="tab" data-panel="${p.k}" aria-selected="${p.k === first}">${esc(p.label)}${p.small ? `<small>${esc(p.small)}</small>` : ''}</button>`).join('');
  const ghPanels = panels.map((p) => `<div data-panel="${p.k}"${p.k === first ? '' : ' hidden'}>${p.html}</div>`).join('');

  const hf = data.huggingface;
  const trend = hf.trending.slice(0, 20).map((m) => hfItem(m, L, lang, 'trend')).join('');
  const fresh60 = hf.new.filter((m) => !/(gguf|awq|gptq|[-_]fp8|[-_]int[48]|[-_]mlx|bnb|[-_]nvfp4)/i.test(m.id)).sort((a, b) => b.likes - a.likes || b.created_at.localeCompare(a.created_at)).slice(0, 30).map((m) => hfItem(m, L, lang, 'new')).join('');
  const ol = data.ollama.models
    .slice()
    .sort((a, b) => a.newest_rank - b.newest_rank)
    .slice(0, 12)
    .map((m) => `<div class="olc card"><a href="${esc(m.url)}" rel="noopener">${esc(m.name)}</a>${m.description ? `<p>${esc(m.description)}</p>` : ''}<div class="chips">${m.capabilities.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${m.sizes.slice(0, 4).map((c) => `<span class="chip sz">${esc(c)}</span>`).join('')}</div><div class="s"><span>${esc((m.updated_at || m.first_seen).slice(0, 10))}</span><span>${m.pulls === null ? '' : `${num(m.pulls, lang)} ${L.pulls}`}</span></div></div>`)
    .join('');
  const dataRows = L.dataRows.map(([label, path]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a></td></tr>`).join('');
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'Open-source AI: GitHub star growth, Hugging Face and Ollama models' : '开源 AI 动态：GitHub 涨星、Hugging Face 和 Ollama 模型',
    description: L.desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/opensource.json' }],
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
<link rel="alternate" type="application/json" href="${SITE_URL}v1/opensource.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${L.h1}"><a href="#github">${L.nav[0]}</a><a href="#hf">${L.nav[1]}</a><a href="#ollama">${L.nav[2]}</a><a href="#data">${L.nav[3]}</a></nav><p class="meta">${L.updated} <time datetime="${data.generated_at}">${data.generated_at.slice(0, 16).replace('T', ' ')} UTC</time></p></div></div>
<section id="github" class="rise" style="--i:2"><div class="shead"><h2>${L.ghH}</h2><div class="tabs" role="tablist">${tabs}<span class="tind" aria-hidden="true"></span></div></div><p class="note">${esc(L.ghNote(repos.length, gh.latest || '—'))}</p>${ghPanels}</section>
<section id="hf"><div class="shead"><h2>${L.hfH}</h2></div><div class="two"><div class="card col"><h3>${L.hfTrend}</h3><ul class="mlist mscroll">${trend}</ul></div><div class="card col"><h3>${L.hfNew}</h3><p class="note">${esc(L.hfNewNote(hf.orgs.length))}</p><ul class="mlist mscroll">${fresh60}</ul></div></div></section>
<section id="ollama"><div class="shead"><h2>${L.olH}</h2></div><p class="note">${L.olNote}</p><div class="ol">${ol}</div></section>
<section id="data"><details class="fold card" data-anim><summary><span>${L.dataH}<small>JSON · CSV</small></span><span class="chev"></span></summary><div class="fin"><table class="data">${dataRows}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul></div></details></section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}
