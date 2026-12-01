// Static page, one per language, rendered from the built dataset. Countdowns are written at build time and
// recomputed in the reader's own time zone by a few lines of script; everything is readable without script.
import { SITE_URL, REPO_URL } from './lib.mjs';
import { what } from './feeds.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'Model deprecations · AI Almanac',
    h1: 'Model deprecations',
    lede: 'When each LLM API model shuts down, and what to move to. From the vendors’ own deprecation pages.',
    updated: 'Updated',
    nav: [['next', 'Next'], ['cal', 'Calendar'], ['list', 'All upcoming'], ['data', 'Subscribe']],
    days: (n) => (n === 0 ? 'today' : n === 1 ? '1 day' : `${n} days`),
    left: (n) => (n === 0 ? 'Shuts down today' : n === 1 ? 'Tomorrow' : `In ${n} days`),
    unitBig: (n) => (n === 1 ? 'day' : 'days'),
    todayBig: 'today',
    ago: (n) => (n === 1 ? '1 day ago' : `${n} days ago`),
    models: (n) => (n === 1 ? '1 model' : `${n} models`),
    items: (n) => (n === 1 ? '1 item' : `${n} items`),
    more: (n) => `+${n}`,
    useInstead: 'Move to',
    earliest: 'not before',
    earliestTip: 'The vendor gives the earliest possible date; the exact date comes later.',
    feature: 'API feature',
    tba: 'Date to be announced',
    calendar: 'Next six months',
    upcoming: 'All upcoming',
    all: 'All',
    withFeatures: 'Include API features',
    source: 'Notice',
    past: 'Already shut down',
    pastNote: 'Last 12 months.',
    subscribe: 'Subscribe and data',
    subRows: [
      ['Calendar (iCalendar), add to Google, Apple or Outlook calendar', 'v1/deprecations.ics', true],
      ['Atom feed of new notices', 'v1/feed.xml'],
      ['All records (JSON)', 'v1/deprecations.json'],
      ['All records (CSV)', 'v1/deprecations.csv'],
      ['JSON Schema', 'v1/deprecations.schema.json'],
    ],
    method: [
      'OpenAI, Anthropic and Google pages are read once a day; a page that cannot be read opens an issue.',
      'Vendors without a structured page are entered by hand from their official notices, each with its link.',
      'Dates are the vendors’ own, in UTC. “Not before” dates can move later.',
    ],
    sources: 'Sources',
    vendorCol: 'Vendor',
    nothing: 'No shutdowns announced.',
    week: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    monthFmt: (y, m) => new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    dateFmt: (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', weekday: 'short', timeZone: 'UTC' }),
    license: 'Code MIT · Data CC BY 4.0',
    repo: 'Source on GitHub',
  },
  zh: {
    lang: 'zh-CN',
    title: '模型停用日历 · AI 年鉴',
    h1: '模型停用日历',
    lede: '各家大模型 API 什么时候下线、该换成哪个。只取厂商官方的停用公告。',
    updated: '更新于',
    nav: [['next', '最近'], ['cal', '日历'], ['list', '全部'], ['data', '订阅']],
    days: (n) => (n === 0 ? '今天' : `${n} 天`),
    left: (n) => (n === 0 ? '今天停用' : n === 1 ? '明天停用' : `还有 ${n} 天`),
    unitBig: () => '天后',
    todayBig: '今天',
    ago: (n) => `${n} 天前`,
    models: (n) => `${n} 个模型`,
    items: (n) => `${n} 项`,
    more: (n) => `+${n}`,
    useInstead: '改用',
    earliest: '最早',
    earliestTip: '厂商给的是最早可能的日期，具体日期会另行通知。',
    feature: '接口/功能',
    tba: '日期待定',
    calendar: '未来六个月',
    upcoming: '即将停用',
    all: '全部',
    withFeatures: '包括接口和功能',
    source: '公告',
    past: '已经停用',
    pastNote: '近 12 个月。',
    subscribe: '订阅和数据',
    subRows: [
      ['日历订阅（iCalendar），可加到 Google、苹果、Outlook 日历', 'v1/deprecations.zh.ics', true],
      ['新公告订阅（Atom）', 'v1/feed.zh.xml'],
      ['全部记录（JSON）', 'v1/deprecations.json'],
      ['全部记录（CSV）', 'v1/deprecations.csv'],
      ['JSON Schema', 'v1/deprecations.schema.json'],
    ],
    method: [
      'OpenAI、Anthropic、Google 的停用页面每天自动读一次；读不到会自动开 issue。',
      '没有结构化页面的厂商，按官方公告手工录入，每条都附公告链接。',
      '日期用厂商公布的日期（UTC）。标“最早”的日期以后可能推迟。',
    ],
    sources: '来源',
    vendorCol: '厂商',
    nothing: '目前没有公布的停用计划。',
    week: ['一', '二', '三', '四', '五', '六', '日'],
    monthFmt: (y, m) => `${y} 年 ${m} 月`,
    dateFmt: (d) => {
      const t = new Date(d + 'T00:00:00Z');
      return `${t.getUTCFullYear()} 年 ${t.getUTCMonth() + 1} 月 ${t.getUTCDate()} 日 · 周${'日一二三四五六'[t.getUTCDay()]}`;
    },
    license: '代码 MIT · 数据 CC BY 4.0',
    repo: 'GitHub 源码',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ARROW = `<svg class="ar" width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const EXT = `<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.5 2.5 3 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEV = `<span class="chev" aria-hidden="true"></span>`;

const CSS = `
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px;transition:text-decoration-color .2s}a:hover{text-decoration-color:currentColor}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
code,.mono{font:12.5px/1.5 var(--aa-mono)}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--aa-ink-2);margin:0;max-width:40em}
.pmeta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.sub{display:flex;gap:4px;font-size:13.5px;flex-wrap:wrap}
.sub a{color:var(--aa-ink-2);text-decoration:none;padding:6px 12px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);transition:color .2s,border-color .2s,transform .2s var(--aa-ease)}
.sub a:hover{color:var(--aa-ink);border-color:var(--aa-rule-2);transform:translateY(-1px)}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
section{padding:18px 0 6px}
.shead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 24px;margin:0 0 12px}
h2{font:600 22px/1.2 var(--aa-serif);margin:0}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.small{color:var(--aa-ink-3);font-size:12.5px}
/* next three dates */
.next{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:14px}
.nx{padding:18px 20px 16px;display:flex;flex-direction:column;gap:12px;min-width:0;text-decoration:none;color:inherit;transition:transform .35s var(--aa-ease),border-color .35s var(--aa-ease)}
.nx[hidden]{display:none}
.nx:hover{transform:translateY(-3px);border-color:var(--aa-rule-2)}
.nx .when{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.nx .big{font:600 clamp(44px,5.4vw,68px)/.9 var(--aa-serif);letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:var(--aa-ink)}
.nx:first-child .big{font-size:clamp(56px,7vw,92px);color:var(--aa-s-b)}
.nx .unit{font:600 17px var(--aa-serif);color:var(--aa-ink-2)}
.nx .date{color:var(--aa-ink-3);font-size:13px;margin-left:auto;font-variant-numeric:tabular-nums}
.nx ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--aa-rule)}
.nx li{padding:9px 0;border-bottom:1px solid var(--aa-rule);display:grid;gap:4px}
.nx li:last-child{border-bottom:0}
.nx .who{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}
.nx .who .small{font-weight:400;margin-left:auto}
.nx .ids{display:flex;flex-wrap:wrap;gap:4px 10px;color:var(--aa-ink-2)}
.nx .to{font-size:13px;color:var(--aa-ink-2);display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.nx .to code{color:var(--aa-ink)}
.vi{width:16px;height:16px;flex:none;border-radius:3px}
/* calendar */
.cal{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px;padding:16px 18px}
.mo h3{font:600 15px/1.2 var(--aa-serif);margin:0 0 8px}
.mo .g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;font-size:11.5px;text-align:center;font-variant-numeric:tabular-nums}
.mo .g b{font-weight:500;color:var(--aa-ink-3);padding-bottom:2px}
.mo .g span,.mo .g a{aspect-ratio:1;display:grid;place-items:center;border-radius:50%;color:var(--aa-ink-3);text-decoration:none}
.mo .g .wk{color:var(--aa-ink-2)}
.mo .g a{position:relative;color:var(--aa-bg);background:var(--aa-s-b);font-weight:600;cursor:pointer;transition:transform .2s var(--aa-ease)}
.mo .g a.soft{background:transparent;color:var(--aa-s-b);box-shadow:inset 0 0 0 1.5px var(--aa-s-b)}
.mo .g a:hover{transform:scale(1.18)}
.mo .g .now{box-shadow:inset 0 0 0 1.5px var(--aa-ink);color:var(--aa-ink);font-weight:600}
.mo .g .gone{opacity:.35}
.legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12.5px;color:var(--aa-ink-2)}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:11px;height:11px;border-radius:50%;background:var(--aa-s-b)}
.legend i.soft{background:none;box-shadow:inset 0 0 0 1.5px var(--aa-s-b)}
.legend i.now{background:none;box-shadow:inset 0 0 0 1.5px var(--aa-ink)}
.tip{position:fixed;z-index:70;pointer-events:none;padding:7px 10px;border-radius:8px;background:var(--aa-ink);color:var(--aa-bg);font-size:12px;line-height:1.45;white-space:pre;opacity:0;transform:translate(-50%,calc(-100% - 8px));transition:opacity .15s}
.tip.on{opacity:1}
/* list */
.tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.chip{font:inherit;font-size:13px;color:var(--aa-ink-2);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:5px 12px;cursor:pointer;display:inline-flex;gap:6px;align-items:center;transition:color .2s,border-color .2s,background-color .2s}
.chip:hover{color:var(--aa-ink);border-color:var(--aa-rule-2)}
.chip[aria-pressed=true]{background:var(--aa-ink);border-color:var(--aa-ink);color:var(--aa-bg)}
.chip small{opacity:.7;font-variant-numeric:tabular-nums}
.tog{font-size:13px;color:var(--aa-ink-2);display:inline-flex;gap:6px;align-items:center;margin-left:8px;cursor:pointer}
.tl{max-height:640px;overflow:auto;scrollbar-width:thin;border-radius:14px;overscroll-behavior:contain}
.grp>.gh{position:sticky;top:0;z-index:2;display:flex;align-items:baseline;gap:12px;padding:10px 18px;background:var(--aa-card);border-bottom:1px solid var(--aa-rule);font-variant-numeric:tabular-nums}
.grp>.gh b{font:600 15px var(--aa-serif)}
.grp>.gh .cdl{margin-left:auto;font-size:13px;color:var(--aa-ink-2);font-weight:600}
.grp>.gh .cdl.soon{color:var(--aa-s-b)}
.row{display:grid;grid-template-columns:150px minmax(0,1.5fr) minmax(0,1fr) auto;gap:6px 18px;align-items:baseline;padding:9px 18px;border-bottom:1px solid var(--aa-rule);font-size:14px;transition:background-color .2s}
.row:hover{background:var(--aa-hover)}
.row .v{display:flex;align-items:center;gap:8px;color:var(--aa-ink-2);font-size:13.5px;min-width:0}
.row .m{min-width:0;display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}
.row .m .lab{font-size:13.5px}
.row .n{display:block;width:100%;color:var(--aa-ink-3);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .r{color:var(--aa-ink-2);font-size:13px;display:flex;gap:6px;align-items:baseline;min-width:0;flex-wrap:wrap}
.row .r code{color:var(--aa-ink)}
.row .s{display:flex;gap:8px;align-items:center;justify-content:flex-end;white-space:nowrap;font-size:12.5px}
.row .s a{color:var(--aa-ink-3);text-decoration:none;display:inline-flex;gap:3px;align-items:center}
.row .s a:hover{color:var(--aa-ink)}
.tag{font-size:11.5px;padding:1px 7px;border-radius:999px;border:1px solid var(--aa-rule-2);color:var(--aa-ink-2);white-space:nowrap}
.tag.e{border-color:var(--aa-s-b);color:var(--aa-s-b)}
.row[hidden],.grp[hidden]{display:none}
.empty{padding:16px 18px;color:var(--aa-ink-2);margin:0}
.ar{flex:none;color:var(--aa-ink-3);transform:translateY(1px)}
/* folds */
.folds{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;padding-top:18px}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--aa-sans);color:var(--aa-ink-3);margin-left:8px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--aa-ink-3);border-bottom:1.5px solid var(--aa-ink-3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--aa-ease);flex:none}
.fold[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.fold .fin{padding:0 18px 16px}
.fold .row{padding-inline:0;grid-template-columns:96px minmax(0,1.2fr) minmax(0,1fr)}
.fold .row .s{display:none}
.fold .pl{max-height:420px;overflow:auto;scrollbar-width:thin;border-top:1px solid var(--aa-rule)}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
table.data code{word-break:break-all}
table.data a{text-decoration:none}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
.srcs{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;margin-top:10px;color:var(--aa-ink-2)}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}footer a{text-decoration:none}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
.mo .g a{animation:pop .5s var(--aa-ease) both;animation-delay:calc(var(--d,0) * 40ms + 300ms)}
@keyframes pop{from{transform:scale(0);opacity:0}}
@media (max-width:1080px){.cal{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:860px){.next{grid-template-columns:1fr}.folds{grid-template-columns:1fr}}
@media (max-width:640px){
.cal{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px;padding:14px}
.pmeta{align-items:flex-start}
.row{grid-template-columns:1fr auto;grid-template-areas:"v s" "m m" "r r";padding:10px 14px}
.row .v{grid-area:v}.row .m{grid-area:m}.row .r{grid-area:r}.row .s{grid-area:s}
.fold .row{grid-template-columns:1fr;grid-template-areas:none}.fold .row>*{grid-area:auto}
.grp>.gh{padding:10px 14px}
table.data tr{display:block;padding:8px 0;border-top:1px solid var(--aa-rule)}table.data td{display:block;padding:2px 0;border:0}
}
@media (prefers-reduced-motion:reduce){.rise,.mo .g a{animation:none}.nx,.mo .g a{transition:none}}
`;

// Countdowns in the reader's own calendar day, count-up on the big numbers, the vendor filter, the calendar tooltip.
const JS = (L) => `(()=>{const zh=document.documentElement.lang.startsWith('zh');
const t=new Date(),T=Date.UTC(t.getFullYear(),t.getMonth(),t.getDate());const dl=d=>Math.round((Date.parse(d+'T00:00:00Z')-T)/864e5);
const left=${L.left.toString()},ago=${L.ago.toString()};
document.querySelectorAll('.cdl[data-date]').forEach(e=>{const n=dl(e.dataset.date);if(n>=0){e.textContent=left(n);e.classList.toggle('soon',n<=30)}else{e.textContent=ago(-n);e.classList.remove('soon')}});
const still=!matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.big[data-date]').forEach((e,i)=>{const n0=dl(e.dataset.date);if(n0<0){const c=e.closest('.nx');if(c&&c.parentElement.querySelectorAll('.nx:not([hidden])').length>1)c.hidden=true;return}const n=n0;if(n===0){e.textContent=${JSON.stringify(L.todayBig)};e.nextElementSibling&&(e.nextElementSibling.hidden=true);return}
if(!still){e.textContent=n;return}const t0=performance.now()+i*120,dur=900;e.textContent='0';const f=k=>{const p=Math.min(1,Math.max(0,(k-t0)/dur));e.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)});
const list=document.getElementById('tl');if(list){let v='',feat=false;const chips=[...document.querySelectorAll('.chip[data-v]')],tog=document.getElementById('feat');
const apply=()=>{list.querySelectorAll('.row').forEach(r=>{r.hidden=(v&&r.dataset.v!==v)||(!feat&&r.dataset.k==='feature')});list.querySelectorAll('.grp').forEach(g=>{g.hidden=!g.querySelector('.row:not([hidden])')});const e=document.getElementById('none');if(e)e.hidden=!!list.querySelector('.grp:not([hidden])')};
chips.forEach(c=>c.addEventListener('click',()=>{v=c.dataset.v;chips.forEach(x=>x.setAttribute('aria-pressed',x===c));apply()}));tog&&tog.addEventListener('change',()=>{feat=tog.checked;apply()});apply();
document.querySelectorAll('.mo a[href^="#d-"]').forEach(a=>a.addEventListener('click',e=>{const g=document.getElementById(a.getAttribute('href').slice(1));if(!g)return;e.preventDefault();if(g.hidden){v='';feat=true;tog&&(tog.checked=true);chips.forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===''));apply()}
document.getElementById('list').scrollIntoView({behavior:still?'smooth':'auto'});list.scrollTo({top:g.offsetTop-list.offsetTop,behavior:still?'smooth':'auto'});g.animate&&still&&g.animate([{background:'var(--aa-hover)'},{background:'transparent'}],{duration:1400})}))}
const tip=document.createElement('div');tip.className='tip';tip.setAttribute('role','tooltip');document.body.appendChild(tip);
document.addEventListener('pointerover',e=>{const a=e.target.closest('.mo a[data-tip]');if(!a){tip.classList.remove('on');return}const r=a.getBoundingClientRect();tip.textContent=a.dataset.tip;tip.style.left=(r.left+r.width/2)+'px';tip.style.top=r.top+'px';tip.classList.add('on')});
addEventListener('scroll',()=>tip.classList.remove('on'),{passive:true});})();`;

export function renderPage(data, lang) {
  const L = S[lang];
  const zh = lang === 'zh';
  const url = zh ? SITE_URL + 'zh/' : SITE_URL;
  const base = zh ? '../' : '';
  const icons = zh ? '../../prices/icons/' : '../prices/icons/';
  const V = new Map(data.vendors.map((v) => [v.id, v]));
  const vn = (id) => esc(zh ? V.get(id)?.name_zh : V.get(id)?.name);
  const icon = (id) => `<img class="vi" src="${icons}${id}.svg" alt="" width="16" height="16" loading="lazy" onerror="this.style.visibility='hidden'">`;
  const ids = (r, max = 99) => {
    if (!r.models.length) return `<span class="lab">${esc(r.label)}</span>`;
    const shown = r.models.slice(0, max).map((m) => `<code>${esc(m)}</code>`).join(' ');
    return shown + (r.models.length > max ? `<span class="small">${L.more(r.models.length - max)}</span>` : '');
  };
  const repl = (r) =>
    r.replacement.length
      ? `${ARROW} ${r.replacement.map((m) => `<code>${esc(m)}</code>`).join(zh ? ' 或 ' : ' or ')}${r.replacement_text ? `<span class="small">${esc(r.replacement_text)}</span>` : ''}`
      : r.replacement_text
        ? `${ARROW}<span>${esc(r.replacement_text)}</span>`
        : '';
  const tags = (r) => `${r.precision === 'earliest' ? `<span class="tag e" title="${esc(L.earliestTip)}">${L.earliest}</span>` : ''}${r.kind === 'feature' ? `<span class="tag">${L.feature}</span>` : ''}`;
  const row = (r) =>
    `<div class="row" data-v="${r.vendor}" data-k="${r.kind}"><span class="v">${icon(r.vendor)}${vn(r.vendor)}</span> <span class="m">${ids(r)}${r.note ? ` <span class="n" title="${esc(r.note)}">${esc(r.note)}</span>` : ''}</span> <span class="r">${repl(r)}</span> <span class="s">${tags(r)} <a href="${esc(r.source)}" rel="nofollow noopener">${L.source}${EXT}</a></span></div>`;

  const upcoming = data.records.filter((r) => r.status === 'upcoming');
  const tba = data.records.filter((r) => r.status === 'tba' && r.state !== 'retired');
  const past = data.records.filter((r) => r.status === 'past' && r.days_left >= -365);
  const byDate = new Map();
  for (const r of upcoming) {
    if (!byDate.has(r.shutdown)) byDate.set(r.shutdown, []);
    byDate.get(r.shutdown).push(r);
  }

  // --- next three dates (models first; a day with only API features still shows)
  const modelDates = [...byDate].filter(([, rs]) => rs.some((r) => r.kind === 'model'));
  const next = modelDates.slice(0, 3).map(([date, rs], k) => {
    const models = rs.filter((r) => r.kind === 'model');
    const byV = new Map();
    for (const r of models) {
      if (!byV.has(r.vendor)) byV.set(r.vendor, []);
      byV.get(r.vendor).push(r);
    }
    const items = [...byV].map(([v, list]) => {
      const all = list.flatMap((r) => r.models);
      const reps = [...new Set(list.flatMap((r) => r.replacement))];
      const shownIds = all.slice(0, k === 0 ? 6 : 3).map((m) => `<code>${esc(m)}</code>`).join(' ');
      return `<li><span class="who">${icon(v)}${vn(v)} <span class="small">${L.models(all.length)}</span></span> <span class="ids">${shownIds}${all.length > (k === 0 ? 6 : 3) ? `<span class="small">${L.more(all.length - (k === 0 ? 6 : 3))}</span>` : ''}</span>${reps.length ? ` <span class="to">${L.useInstead} ${reps.slice(0, 3).map((m) => `<code>${esc(m)}</code>`).join(' ')}</span>` : ''}</li>`;
    });
    const n = rs[0].days_left;
    const soft = rs.every((r) => r.precision === 'earliest');
    return `<a class="nx card rise" style="--i:${k + 1}" href="#d-${date}"><span class="when"><span class="big" data-date="${date}">${n === 0 ? L.todayBig : n}</span> ${n === 0 ? '' : `<span class="unit">${L.unitBig(n)}</span>`} <span class="date">${soft ? `${L.earliest} ` : ''}${esc(L.dateFmt(date))}</span></span><ul>${items.join('')}</ul></a>`;
  });

  // --- six month calendar
  const t0 = new Date(data.today + 'T00:00:00Z');
  const months = [];
  for (let i = 0; i < 6; i++) {
    const y = t0.getUTCFullYear() + Math.floor((t0.getUTCMonth() + i) / 12);
    const m = ((t0.getUTCMonth() + i) % 12) + 1;
    const first = new Date(Date.UTC(y, m - 1, 1));
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;
    let cells = L.week.map((w) => `<b>${w}</b>`).join('') + '<span></span>'.repeat(lead);
    let dot = 0;
    for (let d = 1; d <= daysIn; d++) {
      const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const rs = byDate.get(key);
      const wk = (lead + d - 1) % 7 < 5 ? ' wk' : '';
      if (rs) {
        const counts = new Map();
        for (const r of rs) counts.set(r.vendor, (counts.get(r.vendor) || 0) + Math.max(1, r.models.length));
        const tipText = `${L.dateFmt(key)}\n` + [...counts].map(([v, c]) => `${zh ? V.get(v)?.name_zh : V.get(v)?.name}  ${zh ? L.items(c) : L.items(c)}`).join('\n');
        const soft = rs.every((r) => r.precision === 'earliest') ? ' soft' : '';
        cells += `<a class="${soft.trim()}" href="#d-${key}" style="--d:${dot++ + i * 2}" data-tip="${esc(tipText)}" aria-label="${esc(tipText.replace(/\n/g, ', '))}">${d}</a>`;
      } else cells += `<span class="${key === data.today ? 'now' : key < data.today ? 'gone' : wk.trim()}">${d}</span>`;
    }
    months.push(`<div class="mo"><h3>${esc(L.monthFmt(y, m))}</h3><div class="g">${cells}</div></div>`);
  }

  // --- full upcoming list, grouped by day
  const groups = [...byDate]
    .map(([date, rs]) => {
      const n = rs[0].days_left;
      return `<div class="grp" id="d-${date}"><div class="gh"><b>${esc(L.dateFmt(date))}</b> ${rs.every((r) => r.precision === 'earliest') ? `<span class="tag e" title="${esc(L.earliestTip)}">${L.earliest}</span>` : ''} <span class="cdl${n <= 30 ? ' soon' : ''}" data-date="${date}">${L.left(n)}</span></div>${rs.map(row).join('')}</div>`;
    })
    .join('');
  const tbaGroup = tba.length ? `<div class="grp" id="d-tba"><div class="gh"><b>${L.tba}</b></div>${tba.map(row).join('')}</div>` : '';
  const vendorsWith = data.vendors.filter((v) => upcoming.some((r) => r.vendor === v.id) || tba.some((r) => r.vendor === v.id));
  const chips =
    `<button type="button" class="chip" data-v="" aria-pressed="true">${L.all}</button>` +
    vendorsWith.map((v) => `<button type="button" class="chip" data-v="${v.id}" aria-pressed="false">${icon(v.id)}${vn(v.id)}<small>${upcoming.filter((r) => r.vendor === v.id && r.kind === 'model').length}</small></button>`).join('');

  const pastRows = past
    .map((r) => `<div class="row" data-v="${r.vendor}" data-k="${r.kind}"><span class="small">${r.shutdown}</span><span class="m"><span class="v">${icon(r.vendor)}${vn(r.vendor)}</span>${ids(r, 4)}</span><span class="r">${repl(r)}</span></div>`)
    .join('');
  const subRows = L.subRows
    .map(([label, path, cal]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a>${cal ? `<br><a class="small" href="${SITE_URL.replace(/^https:/, 'webcal:')}${path}">webcal://</a>` : ''}</td></tr>`)
    .join('');
  const srcs = data.vendors.map((v) => `<a href="${esc(v.page)}" rel="nofollow noopener">${vn(v.id)}</a>`).join('');

  const nextUp = upcoming.find((r) => r.kind === 'model');
  const desc = zh
    ? `OpenAI、Anthropic、Google 等大模型 API 的停用日期和替代模型，按日期排列，带倒计时。可订阅日历（ICS）和 Atom，提供 JSON 和 CSV。`
    : `Shutdown dates and recommended replacements for OpenAI, Anthropic, Google and other LLM API models, soonest first, with countdowns. Calendar (ICS) and Atom feeds, JSON and CSV.`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: zh ? '大模型停用和下线日期（官方来源）' : 'LLM model deprecations and shutdown dates (official sources)',
    description: desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/deprecations.json' },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE_URL + 'v1/deprecations.csv' },
      { '@type': 'DataDownload', encodingFormat: 'text/calendar', contentUrl: SITE_URL + 'v1/deprecations.ics' },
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
<link rel="alternate" type="application/atom+xml" title="${esc(L.title)}" href="${SITE_URL}v1/feed${zh ? '.zh' : ''}.xml">
<link rel="alternate" type="text/calendar" title="${esc(L.title)}" href="${SITE_URL}v1/deprecations${zh ? '.zh' : ''}.ics">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='1.5' y='2.5' width='13' height='12' rx='2' fill='none' stroke='%23736b61' stroke-width='1.5'/%3E%3Ccircle cx='10.5' cy='10' r='2' fill='%23c9702a'/%3E%3C/svg%3E">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${esc(L.h1)}">${L.nav.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav><p class="meta">${L.updated} ${data.today}</p></div></div>
<section id="next">${next.length ? `<div class="next">${next.join('')}</div>` : `<p class="card empty">${L.nothing}</p>`}</section>
<section id="cal"><div class="shead"><h2>${L.calendar}</h2><div class="legend"><span><i></i>${zh ? '停用日' : 'Shutdown'}</span><span><i class="soft"></i>${zh ? '最早可能停用' : 'Earliest possible'}</span><span><i class="now"></i>${zh ? '今天' : 'Today'}</span></div></div><div class="cal card">${months.join('')}</div></section>
<section id="list"><div class="shead"><h2>${L.upcoming}<span class="small"> · ${L.models(upcoming.filter((r) => r.kind === 'model').length)}</span></h2><div class="tools">${chips}<label class="tog"><input type="checkbox" id="feat">${L.withFeatures}</label></div></div>
<div class="tl card" id="tl">${groups}${tbaGroup}<p class="empty" id="none" hidden>${L.nothing}</p></div></section>
<section id="data" class="folds">
<details class="fold card" data-anim><summary><span>${L.past}<small>${L.items(past.length)} · ${L.pastNote}</small></span>${CHEV}</summary><div class="fin"><div class="pl">${pastRows}</div></div></details>
<details class="fold card" data-anim open><summary><span>${L.subscribe}<small>ICS · Atom · JSON · CSV</small></span>${CHEV}</summary><div class="fin"><table class="data">${subRows}</table><ul class="method">${L.method.map((m) => `<li>${m}</li>`).join('')}</ul><div class="srcs"><span>${L.sources}:</span>${srcs}</div></div></details>
</section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.repo}</a></div></footer>
<script>${JS(L)}</script>
</body>
</html>
`;
}
