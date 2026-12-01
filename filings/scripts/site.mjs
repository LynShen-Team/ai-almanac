// Static page, one per language. The newest batch is in the HTML; search and filters load v1/filings.json.
import { SITE_URL, REPO_URL, NOTICE_URL } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'China generative AI filings · AI Almanac',
    h1: 'China generative AI filings',
    lede: 'Every generative AI service filed (备案) or registered (登记) with the Cyberspace Administration of China, from its published lists. Each entry links to the official file.',
    updated: 'Updated',
    filed: 'Filed models',
    registered: 'Registered apps',
    latest: 'Latest batch',
    plus: (a, b) => `+${a} filed · +${b} registered`,
    perBatch: 'Per batch',
    search: 'Search name, company or number',
    all: 'All',
    kFiling: 'Filed',
    kReg: 'Registered',
    anyRegion: 'All regions',
    anyBatch: 'All batches',
    cName: 'Name',
    cOrg: 'Company',
    cRegion: 'Region',
    cId: 'Number',
    cDate: 'Date',
    cBatch: 'Batch',
    file: 'PDF',
    shown: (n, t) => `${n} of ${t}`,
    more: 'Show more',
    none: 'Nothing matches.',
    late: 'late',
    device: 'on-device',
    companion: 'companion',
    unverified: 'number cut off in the official PDF',
    regions: 'By region',
    what: 'Filed models are model services filed with the national office. Registered apps call a filed model through its API and are registered with a local office.',
    dataH: 'Data',
    dataRows: [
      ['All records and batches (JSON)', 'v1/filings.json'],
      ['All records (CSV)', 'v1/filings.csv'],
      ['JSON Schema', 'v1/filings.schema.json'],
    ],
    method: [
      'Read from the attachments of the CAC announcement, one file per batch. Checked weekly; a new batch is added the week it appears.',
      'Names, companies and numbers are as printed. 17 numbers are cut off in the PDFs themselves and are marked.',
    ],
    sourceLine: 'Official source',
    license: 'Code MIT · Data CC BY 4.0',
    repo: 'Source on GitHub',
  },
  zh: {
    lang: 'zh-CN',
    title: '生成式 AI 备案清单 · AI 年鉴',
    h1: '生成式 AI 备案清单',
    lede: '国家网信办公布的生成式人工智能服务备案和登记信息，可搜索。每条都附官方附件。',
    updated: '更新于',
    filed: '累计备案',
    registered: '累计登记',
    latest: '最新一批',
    plus: (a, b) => `新增备案 ${a} · 登记 ${b}`,
    perBatch: '每批新增',
    search: '搜名称、单位或编号',
    all: '全部',
    kFiling: '备案',
    kReg: '登记',
    anyRegion: '全部属地',
    anyBatch: '全部批次',
    cName: '名称',
    cOrg: '单位',
    cRegion: '属地',
    cId: '编号',
    cDate: '时间',
    cBatch: '批次',
    file: 'PDF',
    shown: (n, t) => `${n} / ${t}`,
    more: '再显示一些',
    none: '没有匹配的条目。',
    late: '补登',
    device: '手机端侧',
    companion: '拟人化互动',
    unverified: '官方 PDF 中编号不完整',
    regions: '按属地',
    what: '备案：在国家网信办备案的模型服务。登记：通过 API 调用已备案模型的应用或功能，由地方网信办登记。',
    dataH: '数据',
    dataRows: [
      ['全部条目和批次（JSON）', 'v1/filings.json'],
      ['全部条目（CSV）', 'v1/filings.csv'],
      ['JSON Schema', 'v1/filings.schema.json'],
    ],
    method: [
      '读取网信办公告的附件，每批一个文件。每周检查一次，新一批公布后当周收录。',
      '名称、单位、编号照官方文件原样。有 17 个编号在官方 PDF 里就不完整，已标出。',
    ],
    sourceLine: '官方来源',
    license: '代码 MIT · 数据 CC BY 4.0',
    repo: 'GitHub 源码',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => n.toLocaleString('en-US');

const CSS = `
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}a:hover{text-decoration-color:currentColor}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
code{font:12px/1.4 var(--aa-mono)}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--aa-ink-2);margin:0;max-width:42em}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.top{display:grid;grid-template-columns:1fr 1fr 1.2fr 2fr;gap:14px;margin-bottom:22px}
.stat{padding:16px 18px;display:flex;flex-direction:column;gap:4px;min-width:0}
.stat .k{font-size:13px;color:var(--aa-ink-3)}
.stat b{font:600 clamp(30px,3.6vw,44px)/1 var(--aa-serif);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat .s{font-size:12.5px;color:var(--aa-ink-2)}
.stat .p{font:600 19px/1.2 var(--aa-serif)}
.bars{padding:14px 18px 10px}
.bars .k{font-size:13px;color:var(--aa-ink-3);display:flex;justify-content:space-between;gap:10px}
.bars .k i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 4px 0 10px;vertical-align:0}
.bars svg{display:block;width:100%;height:96px;margin-top:6px;overflow:visible}
.bars rect{transform-box:fill-box;transform-origin:50% 100%;animation:grow .8s var(--aa-ease) both;animation-delay:calc(var(--i) * 45ms + 200ms)}
@keyframes grow{from{transform:scaleY(0)}}
.bars .ax{display:flex;justify-content:space-between;font:11px var(--aa-mono);color:var(--aa-ink-3);margin-top:4px}
.more[hidden]{display:none}
.tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
.q{flex:1 1 260px;min-width:0;font:inherit;font-size:15px;padding:10px 14px;border-radius:10px;border:1px solid var(--aa-rule-2);background:var(--aa-card);color:var(--aa-ink);outline:none;transition:border-color .2s,box-shadow .2s}
.q:focus{border-color:var(--aa-ink-3);box-shadow:0 0 0 3px color-mix(in srgb,var(--aa-ink) 8%,transparent)}
.seg{display:inline-flex;border:1px solid var(--aa-rule-2);border-radius:999px;padding:2px;background:var(--aa-card)}
.seg button{font:inherit;font-size:13px;border:0;background:none;color:var(--aa-ink-2);padding:6px 12px;border-radius:999px;cursor:pointer;transition:background-color .2s,color .2s}
.seg button[aria-pressed=true]{background:var(--aa-ink);color:var(--aa-bg)}
select{font:inherit;font-size:13px;color:var(--aa-ink);background:var(--aa-card);border:1px solid var(--aa-rule-2);border-radius:999px;padding:7px 12px;max-width:100%}
.count{font-size:13px;color:var(--aa-ink-3);margin-left:auto;font-variant-numeric:tabular-nums}
.tbl{max-height:640px;overflow:auto;border-radius:14px;scrollbar-width:thin;overscroll-behavior:contain}
table.t{border-collapse:collapse;width:100%;font-size:14px;min-width:820px}
.t thead th{position:sticky;top:0;z-index:1;background:var(--aa-card);text-align:left;font-weight:500;font-size:12.5px;color:var(--aa-ink-3);padding:10px 12px;border-bottom:1px solid var(--aa-rule)}
.t td{padding:9px 12px;border-bottom:1px solid var(--aa-rule);vertical-align:top}
.t tbody tr{transition:background-color .15s}.t tbody tr:hover{background:var(--aa-hover)}
.t .nm{font-weight:600}
.t .nm small{display:inline-block;font-weight:400;font-size:11.5px;margin-left:6px;padding:0 6px;border-radius:999px;border:1px solid var(--aa-rule-2);color:var(--aa-ink-2)}
.t .k{font-size:11.5px;color:var(--aa-ink-3);display:block;margin-top:2px}
.t .o{color:var(--aa-ink-2)}
.t .d,.t .b{white-space:nowrap;color:var(--aa-ink-2);font-variant-numeric:tabular-nums;font-size:13px}
.t .id code{color:var(--aa-ink-2);word-break:break-all}
.t .id .w{color:var(--aa-st2);font-size:11.5px;display:block}
.t a.f{color:var(--aa-ink-3);text-decoration:none;font-size:12.5px}.t a.f:hover{color:var(--aa-ink)}
.more{display:block;margin:10px auto 0;font:inherit;font-size:13.5px;border:1px solid var(--aa-rule-2);background:var(--aa-card);color:var(--aa-ink-2);border-radius:999px;padding:7px 16px;cursor:pointer}
.more:hover{color:var(--aa-ink)}
.empty{padding:18px;color:var(--aa-ink-2)}
.note{color:var(--aa-ink-3);font-size:13px;margin:10px 0 0}
.folds{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;padding-top:22px}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--aa-sans);color:var(--aa-ink-3);margin-left:8px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--aa-ink-3);border-bottom:1.5px solid var(--aa-ink-3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--aa-ease);flex:none}
.fold[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.fin{padding:0 18px 16px}
.rg{list-style:none;margin:0;padding:0;columns:2;column-gap:24px;font-size:13.5px}
.rg li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--aa-rule);break-inside:avoid}
.rg b{font-weight:600;font-variant-numeric:tabular-nums}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
table.data code{word-break:break-all}
table.data a{text-decoration:none}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:980px){.top{grid-template-columns:1fr 1fr}.bars,.top>.stat:nth-child(3){grid-column:1/-1}}
@media (max-width:760px){.folds{grid-template-columns:1fr}.rg{columns:1}}
@media (max-width:640px){
.t thead{display:none}table.t{min-width:0}.t tr{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:10px 14px;border-bottom:1px solid var(--aa-rule)}.t td{padding:0;border:0}
.t .nm{grid-column:1/-1}.t .o{grid-column:1/-1;font-size:13px}.t .rgn{font-size:12.5px;color:var(--aa-ink-3)}.t .id{grid-column:1/-1}.t .b{display:none}
.tbl{max-height:70vh}
}
@media (prefers-reduced-motion:reduce){.rise,.bars rect{animation:none}}
`;

function row(r, L) {
  const tag = r.scene === 'device' ? L.device : r.scene === 'companion' ? L.companion : '';
  return `<tr><td class="nm">${esc(r.name)}${tag ? `<small>${tag}</small>` : ''}<span class="k">${r.kind === 'filing' ? L.kFiling : L.kReg} · #${r.seq}</span></td><td class="o">${esc(r.org)}</td><td class="rgn">${esc(r.region)}</td><td class="id"><code>${esc(r.id)}</code>${r.unverified.length ? `<span class="w">${L.unverified}</span>` : ''}</td><td class="d">${esc(r.date || '')}${r.late ? ` · ${L.late}` : ''}</td><td class="b">${esc(r.period)}</td><td><a class="f" href="${esc(r.source)}" rel="nofollow noopener">${L.file}</a></td></tr>`;
}

// Client: load the full list once, then filter by text, kind, region and batch; show 200 rows at a time.
const JS = (L) => `(()=>{const tb=document.getElementById('rows'),cnt=document.getElementById('cnt'),more=document.getElementById('more'),q=document.getElementById('q'),rs=document.getElementById('region'),bs=document.getElementById('batch'),segs=[...document.querySelectorAll('.seg button')];
let all=null,kind='',limit=200;const L=${JSON.stringify({ kFiling: L.kFiling, kReg: L.kReg, device: L.device, companion: L.companion, unverified: L.unverified, late: L.late, file: L.file, none: L.none })};
const shown=${L.shown.toString()};const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const row=${row.toString().replace(/\n\s*/g, '')};
const norm=s=>String(s||'').toLowerCase().replace(/[\\s\\-·（）()“”"]/g,'');
function draw(){if(!all)return;const t=norm(q.value),rg=rs.value,b=bs.value;const hit=all.filter(r=>(!kind||r.kind===kind)&&(!rg||r.region===rg)&&(!b||r.batch===b)&&(!t||r._h.includes(t)));
tb.innerHTML=hit.length?hit.slice(0,limit).map(r=>row(r,L)).join(''):'<tr><td colspan="7" class="empty">'+L.none+'</td></tr>';cnt.textContent=shown(Math.min(limit,hit.length),hit.length);more.hidden=hit.length<=limit}
function load(){if(all)return Promise.resolve();return fetch('${'${base}'}v1/filings.json').then(r=>r.json()).then(d=>{all=d.records;for(const r of all)r._h=norm(r.name+' '+r.org+' '+r.id+' '+r.region)})}
const go=()=>{limit=200;load().then(draw)};let tm;q.addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(go,120)});rs.addEventListener('change',go);bs.addEventListener('change',go);
segs.forEach(s=>s.addEventListener('click',()=>{kind=s.dataset.k;segs.forEach(x=>x.setAttribute('aria-pressed',x===s));go()}));more.addEventListener('click',()=>{limit+=200;draw()});
if(location.hash.length>1){q.value=decodeURIComponent(location.hash.slice(1));go()}})();`;

export function renderPage(data, lang) {
  const L = S[lang];
  const zh = lang === 'zh';
  const url = zh ? SITE_URL + 'zh/' : SITE_URL;
  const base = zh ? '../' : '';
  const latest = data.batches[0];
  const latestRows = data.records.filter((r) => r.batch === latest.batch);
  const regions = new Map();
  for (const r of data.records) regions.set(r.region, (regions.get(r.region) || 0) + 1);
  const regionList = [...regions].sort((a, b) => b[1] - a[1]);

  // Per-batch bars, oldest to newest: filed (dark) stacked on registered (light).
  const bs = [...data.batches].reverse();
  const max = Math.max(...bs.map((b) => b.filing + b.registration));
  const W = 100 / bs.length;
  const bars = bs
    .map((b, i) => {
      const hf = (b.filing / max) * 80;
      const hr = (b.registration / max) * 80;
      return `<g><title>${esc(b.period)}: ${b.filing} / ${b.registration}</title><rect style="--i:${i}" x="${i * W + W * 0.15}%" y="${86 - hf - hr}" width="${W * 0.7}%" height="${hr}" rx="1.5" fill="var(--aa-s-b)" opacity=".55"/><rect style="--i:${i}" x="${i * W + W * 0.15}%" y="${86 - hf}" width="${W * 0.7}%" height="${hf}" rx="1.5" fill="var(--aa-s-a)"/></g>`;
    })
    .join('');
  const ticks = `<span class="ax"><span>${bs[0].batch}</span><span>${bs[bs.length - 1].batch}</span></span>`;

  const desc = zh
    ? `国家网信办已公布的 ${fmt(data.totals.filing)} 款生成式人工智能服务备案和 ${fmt(data.totals.registration)} 款登记信息，可按名称、单位、属地、批次搜索，每条附官方附件。可下载 JSON 和 CSV。`
    : `All ${fmt(data.totals.filing)} generative AI services filed and ${fmt(data.totals.registration)} registered with the Cyberspace Administration of China, searchable by name, company, region and batch, each linked to the official file. JSON and CSV.`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: zh ? '生成式人工智能服务备案和登记信息' : 'China generative AI service filings and registrations',
    description: desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/filings.json' },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE_URL + 'v1/filings.csv' },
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
<link rel="alternate" type="application/json" href="${SITE_URL}v1/filings.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='2.5' y='1.5' width='11' height='13' rx='1.5' fill='none' stroke='%23736b61' stroke-width='1.4'/%3E%3Cpath d='M5 5.5h6M5 8h6M5 10.5h4' stroke='%23008a9e' stroke-width='1.4'/%3E%3C/svg%3E">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><p class="meta rise" style="--i:1">${L.updated} ${data.generated_at.slice(0, 10)}</p></div>
<div class="top">
<div class="stat card rise" style="--i:1"><span class="k">${L.filed}</span><b>${fmt(data.totals.filing)}</b></div>
<div class="stat card rise" style="--i:2"><span class="k">${L.registered}</span><b>${fmt(data.totals.registration)}</b></div>
<div class="stat card rise" style="--i:3"><span class="k">${L.latest}</span><span class="p">${esc(latest.period)}</span><span class="s">${L.plus(latest.filing, latest.registration)}</span></div>
<div class="bars card rise" style="--i:4"><span class="k"><span>${L.perBatch}</span><span><i style="background:var(--aa-s-a)"></i>${L.kFiling}<i style="background:var(--aa-s-b);opacity:.55"></i>${L.kReg}</span></span><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>${ticks}</div>
</div>
<section id="list">
<div class="tools"><input class="q" id="q" type="search" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><span class="seg" role="group"><button type="button" data-k="" aria-pressed="true">${L.all}</button><button type="button" data-k="filing" aria-pressed="false">${L.kFiling}</button><button type="button" data-k="registration" aria-pressed="false">${L.kReg}</button></span>
<select id="region" aria-label="${esc(L.cRegion)}"><option value="">${L.anyRegion}</option>${regionList.map(([r, n]) => `<option value="${esc(r)}">${esc(r)} (${n})</option>`).join('')}</select>
<select id="batch" aria-label="${esc(L.cBatch)}"><option value="">${L.anyBatch}</option>${data.batches.map((b) => `<option value="${b.batch}">${esc(b.period)}</option>`).join('')}</select>
<span class="count" id="cnt">${L.shown(latestRows.length, latestRows.length)} · ${esc(latest.period)}</span></div>
<div class="tbl card"><table class="t"><thead><tr><th>${L.cName}</th><th>${L.cOrg}</th><th>${L.cRegion}</th><th>${L.cId}</th><th>${L.cDate}</th><th>${L.cBatch}</th><th></th></tr></thead><tbody id="rows">${latestRows.map((r) => row(r, L)).join('')}</tbody></table></div>
<button type="button" class="more" id="more" hidden>${L.more}</button>
<p class="note">${L.what}</p>
</section>
<section class="folds">
<details class="fold card" data-anim><summary><span>${L.regions}<small>${regionList.length}</small></span><span class="chev"></span></summary><div class="fin"><ul class="rg">${regionList.map(([r, n]) => `<li><span>${esc(r)}</span><b>${n}</b></li>`).join('')}</ul></div></details>
<details class="fold card" data-anim open><summary><span>${L.dataH}<small>JSON · CSV</small></span><span class="chev"></span></summary><div class="fin"><table class="data">${L.dataRows.map(([l, p]) => `<tr><td>${l}</td><td><a href="${base}${p}"><code>${SITE_URL}${p}</code></a></td></tr>`).join('')}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul><p class="note">${L.sourceLine}: <a href="${NOTICE_URL}" rel="nofollow noopener">cac.gov.cn</a></p></div></details>
</section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.repo}</a></div></footer>
<script>${JS(L).replace('${base}', base)}</script>
</body>
</html>
`;
}
