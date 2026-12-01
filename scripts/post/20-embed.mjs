// Badges and embeddable cards, built from the finished data files.
//   /badges/v1/price/<provider>/<model>.svg     input / output price per 1M tokens
//   /badges/v1/status/<provider>.svg            incident ongoing or not
//   /badges/v1/uptime/<provider>.svg            uptime over the status window
//   /badges/v1/plan/<vendor>/<product>/<plan>.svg monthly price
//   each also as .json in the shields.io endpoint format
//   /embed/v1/card.html?price=…|status=…|plan=…  small card for an iframe, data from /embed/v1/cards.json
//   /embed/v1/embed.js                          turns <div data-ai-almanac="price" data-key="…"> into that iframe
//   /embed/ and /embed/zh/                      how to use all of the above
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { readJson, mainRow, money, isCurrent, esc } from './_lib.mjs';
import { THEME_CSS, THEME_HEAD_JS, DETAILS_JS, topBar } from '../home.mjs';

const COLORS = { label: '#565048', price: '#007a8c', ok: '#3d8a55', warn: '#b8641f', bad: '#9a2a2c', none: '#8a8276' };

// Verdana 11px advance widths (the shields.io metric), close enough for layout; textLength fixes the rest.
const W = { ' ': 3.9, '.': 3.9, ',': 3.9, ':': 3.9, '/': 4.9, '$': 7, '%': 12.3, '·': 4.3, '(': 4.9, ')': 4.9, '-': 4.9, '¥': 7, '€': 7, i: 3.1, l: 3.1, j: 3.4, f: 3.9, t: 4.4, r: 4.7, I: 4.3, m: 10.7, w: 9, M: 9.5, W: 11 };
function textWidth(s) {
  let w = 0;
  for (const ch of s) {
    if (W[ch] !== undefined) w += W[ch];
    else if (/[0-9]/.test(ch)) w += 7;
    else if (/[a-z]/.test(ch)) w += 6.6;
    else if (/[A-Z]/.test(ch)) w += 7.6;
    else if (ch.charCodeAt(0) > 0x2e80) w += 11;
    else w += 7;
  }
  return Math.ceil(w);
}

export function badgeSvg(label, message, color) {
  const lw = textWidth(label) + 12;
  const mw = textWidth(message) + 12;
  const w = lw + mw;
  const t = (x, s, tw) => `<text x="${x * 10}" y="140" transform="scale(.1)" textLength="${tw * 10}">${esc(s)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(label)}: ${esc(message)}"><title>${esc(label)}: ${esc(message)}</title><clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath><g clip-path="url(#r)"><rect width="${lw}" height="20" fill="${COLORS.label}"/><rect x="${lw}" width="${mw}" height="20" fill="${color}"/></g><g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="110">${t(lw / 2, label, lw - 12)}${t(lw + mw / 2, message, mw - 12)}</g></svg>\n`;
}

const shields = (label, message, color) => JSON.stringify({ schemaVersion: 1, label, message, color: color.replace('#', '') }) + '\n';

function put(dist, rel, body) {
  const f = join(dist, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, body);
}

const pct = (x) => (Math.floor(x * 10000) / 100).toFixed(2) + '%';
const uptimeColor = (a) => (a >= 0.995 ? COLORS.ok : a >= 0.98 ? COLORS.warn : COLORS.bad);
const short = (x) => (x === null || x === undefined ? null : Math.round(x * 10000) / 10000);

export default async function embed({ dist, baseUrl: base }) {
  const prices = readJson(dist, 'prices/v1/models.json');
  const plans = readJson(dist, 'plans/v1/plans.json');
  const status = readJson(dist, 'status/v1/incidents.json');
  const cards = { generated_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), price: {}, status: {}, plan: {} };
  const index = { price: [], status: [], plan: [] };
  let n = 0;

  if (prices) {
    const pname = new Map(prices.providers.map((p) => [p.id, p]));
    for (const m of prices.models) {
      const r = mainRow(m);
      if (!r || r.input === null || r.output === null) continue;
      const msg = `${money(r.input, r.currency)} / ${money(r.output, r.currency)} per 1M`;
      put(dist, `badges/v1/price/${m.key}.svg`, badgeSvg(m.name, msg, COLORS.price));
      put(dist, `badges/v1/price/${m.key}.json`, shields(m.name, msg, COLORS.price));
      const p = pname.get(m.provider);
      cards.price[m.key] = { n: m.name, p: p?.name || m.provider, pz: p?.name_zh || null, cur: r.currency, in: short(r.input), out: short(r.output), cr: short(r.cache_read), ctx: m.context_window, src: r.source, chk: m.verified, st: m.status };
      if (isCurrent(m)) index.price.push([m.key, `${p?.name || m.provider} · ${m.name}`]);
      n += 2;
    }
  }

  if (status) {
    const since = Date.parse(status.generated_at) - 864e5;
    for (const p of status.providers) {
      const ongoing = status.incidents.filter((i) => i.provider === p.id && i.ongoing);
      const has = !!p.status_page && p.window;
      const label = `${p.name.replace(/^[^\x00-\x7f]+\s+/, '')} status`;
      const msg = !has ? 'no data' : ongoing.length ? 'incident' : 'no incident';
      const col = !has ? COLORS.none : ongoing.length ? COLORS.warn : COLORS.ok;
      put(dist, `badges/v1/status/${p.id}.svg`, badgeSvg(label, msg, col));
      put(dist, `badges/v1/status/${p.id}.json`, shields(label, msg, col));
      if (has) {
        const ul = `${p.name.replace(/^[^\x00-\x7f]+\s+/, '')} uptime ${status.window_days}d`;
        put(dist, `badges/v1/uptime/${p.id}.svg`, badgeSvg(ul, pct(p.window.availability), uptimeColor(p.window.availability)));
        put(dist, `badges/v1/uptime/${p.id}.json`, shields(ul, pct(p.window.availability), uptimeColor(p.window.availability)));
        n += 2;
      }
      const latest = status.incidents.filter((i) => i.provider === p.id).sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
      cards.status[p.id] = {
        n: p.name,
        page: p.status_page,
        on: ongoing.map((i) => ({ t: i.title, u: i.url, s: i.started_at })),
        d24: status.incidents.filter((i) => i.provider === p.id && Date.parse(i.started_at) >= since).length,
        av: has ? p.window.availability : null,
        days: status.window_days,
        daily: (p.daily || []).slice(-30).map((d) => (d.availability === null || d.availability === undefined ? null : Math.round(d.availability * 10000) / 10000)),
        last: latest ? { t: latest.title, u: latest.url, s: latest.started_at } : null,
        chk: status.generated_at,
      };
      index.status.push([p.id, p.name]);
      n += 2;
    }
  }

  if (plans) {
    for (const p of plans.plans) {
      const r = p.prices[0];
      if (!r || typeof r.monthly !== 'number') continue;
      const label = `${p.product_name} ${p.plan_name}`;
      const msg = `${money(r.monthly, r.currency)}/mo${r.per_seat ? ' per seat' : ''}`;
      put(dist, `badges/v1/plan/${p.key}.svg`, badgeSvg(label, msg, COLORS.price));
      put(dist, `badges/v1/plan/${p.key}.json`, shields(label, msg, COLORS.price));
      cards.plan[p.key] = { n: label, nz: `${p.product_name_zh} ${p.plan_name_zh}`, v: p.vendor_name, cur: r.currency, mo: r.monthly, yr: r.annual, seat: r.per_seat, src: r.source, chk: r.verified };
      index.plan.push([p.key, label]);
      n += 2;
    }
  }

  put(dist, 'embed/v1/cards.json', JSON.stringify(cards) + '\n');
  put(dist, 'embed/v1/card.html', CARD_HTML);
  put(dist, 'embed/v1/embed.js', EMBED_JS(base));
  for (const lang of ['en', 'zh']) put(dist, lang === 'zh' ? 'embed/zh/index.html' : 'embed/index.html', docsPage(lang, base, index));
  console.log(`embed: ${n} badge files, ${Object.keys(cards.price).length + Object.keys(cards.status).length + Object.keys(cards.plan).length} cards, docs at /embed/`);
}

// ------------------------------------------------------------------ card (inside the iframe)
// Self-contained: one HTML file, inline CSS and JS, reads cards.json next to it. Follows the reader's light or
// dark setting unless ?theme= is given. Reports its height to embed.js.
const CARD_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>AI Almanac card</title>
<style>
:root{--bg:#fbf9f4;--ink:#24201b;--ink2:#565048;--ink3:#736b61;--rule:#e3ddd1;--a:#008a9e;--ok:#3d9a5b;--st1:#e2bd4f;--st2:#d4622a;--st3:#9a2a2c;--nd:#e3ddd1;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#2a2724;--ink:#ede6da;--ink2:#c4bcae;--ink3:#9d9486;--rule:#3a3631;--a:#239aa8;--ok:#43a063;--st1:#e6c86a;--st2:#e0823e;--st3:#b3302c;--nd:#3a3631;color-scheme:dark}}
:root[data-theme=dark]{--bg:#2a2724;--ink:#ede6da;--ink2:#c4bcae;--ink3:#9d9486;--rule:#3a3631;--a:#239aa8;--ok:#43a063;--st1:#e6c86a;--st2:#e0823e;--st3:#b3302c;--nd:#3a3631;color-scheme:dark}
*{box-sizing:border-box}html,body{margin:0;background:transparent}
body{font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",Roboto,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
.c{background:var(--bg);border:1px solid var(--rule);border-radius:12px;padding:14px 16px 12px;max-width:420px}
.k{font-size:12px;color:var(--ink3);margin:0}
h1{font:600 19px/1.2 "Source Serif 4","Songti SC","STSong","Noto Serif SC",Georgia,serif;margin:2px 0 10px;letter-spacing:-.01em}
.nums{display:flex;gap:22px;margin:0 0 10px}
.nums div{display:flex;flex-direction:column}
.nums b{font:600 22px/1.1 "Source Serif 4",Georgia,serif;font-variant-numeric:tabular-nums}
.nums span{font-size:12px;color:var(--ink3)}
.f{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--rule);padding-top:8px;font-size:11.5px;color:var(--ink3)}
.f a{color:inherit}.f a:hover{color:var(--ink)}.f>a{white-space:nowrap}
.st{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14px}
.dot{width:9px;height:9px;border-radius:50%;background:var(--ok);flex:none}
.dot.on{background:var(--st2)}.dot.nd{background:var(--nd)}
.st a{color:inherit}
.bars{display:flex;gap:2px;height:22px;margin:0 0 4px}
.bars i{flex:1;border-radius:2px;background:var(--ok)}
.bars i.a{background:var(--st1)}.bars i.b{background:var(--st2)}.bars i.c{background:var(--st3)}.bars i.n{background:var(--nd)}
.sub{display:flex;justify-content:space-between;font-size:11.5px;color:var(--ink3);margin:0 0 10px}
.miss{color:var(--ink3);font-size:13px}
</style></head><body><div class="c" id="c"><p class="miss">…</p></div>
<script>
(function(){
var q=new URLSearchParams(location.search),zh=q.get('lang')==='zh',th=q.get('theme');
if(th==='dark'||th==='light')document.documentElement.dataset.theme=th;
if(zh)document.documentElement.lang='zh-CN';
var T=zh?{inp:'输入',out:'输出',cr:'缓存读取',per:'每百万 token',src:'来源',chk:'核对',none:'没有找到这一项',ok:'过去 24 小时没有事故',on:'事故进行中',inc:function(n){return '过去 24 小时 '+n+' 起事故'},up:function(d){return d+' 天可用率'},nodata:'暂无官方状态页数据',mo:'每月',yr:'每年',seat:'每人',ago:'30 天前',today:'今天',page:'状态页',site:'AI 年鉴'}
:{inp:'Input',out:'Output',cr:'Cache read',per:'per 1M tokens',src:'Source',chk:'checked',none:'Not found',ok:'No incidents in the last 24 hours',on:'Incident ongoing',inc:function(n){return n+(n===1?' incident':' incidents')+' in the last 24 hours'},up:function(d){return d+'-day uptime'},nodata:'No official status page data',mo:'per month',yr:'per year',seat:'per seat',ago:'30 days ago',today:'today',page:'Status page',site:'AI Almanac'};
var SYM={USD:'$',CNY:'¥',EUR:'€'};
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function m(v,c){return v==null?'—':(SYM[c]||c+' ')+(+v.toFixed(4))}
function host(u){try{return new URL(u).host.replace(/^www\\./,'')}catch(x){return u}}
var site=new URL('../../',location.href).href;
function foot(src,chk,href){return '<div class="f"><span>'+(src?T.src+' <a href="'+e(src)+'" target="_blank" rel="noopener">'+e(host(src))+'</a> · ':'')+T.chk+' '+e(String(chk).slice(0,10))+'</span><a href="'+e(href)+'" target="_blank" rel="noopener">'+T.site+'</a></div>'}
function size(){var h=document.getElementById('c').getBoundingClientRect().height+2;try{parent.postMessage({aiAlmanac:'height',id:q.get('id'),h:Math.ceil(h)},'*')}catch(x){}}
fetch('cards.json').then(function(r){return r.json()}).then(function(d){
var c=document.getElementById('c'),k,x,h='';
if((k=q.get('price'))!==null){x=d.price[k];if(x){h='<p class="k">'+e(zh&&x.pz?x.pz:x.p)+'</p><h1>'+e(x.n)+'</h1><div class="nums"><div><b>'+m(x.in,x.cur)+'</b><span>'+T.inp+'</span></div><div><b>'+m(x.out,x.cur)+'</b><span>'+T.out+'</span></div>'+(x.cr!=null?'<div><b>'+m(x.cr,x.cur)+'</b><span>'+T.cr+'</span></div>':'')+'</div><p class="k" style="margin:-4px 0 10px">'+T.per+'</p>'+foot(x.src,x.chk,site+(zh?'prices/zh/':'prices/')+'?q='+encodeURIComponent(k.split('/')[1]))}}
else if((k=q.get('status'))!==null){x=d.status[k];if(x){
var st=x.av==null?'<p class="st"><span class="dot nd"></span>'+T.nodata+'</p>':x.on.length?'<p class="st"><span class="dot on"></span><a href="'+e(x.on[0].u)+'" target="_blank" rel="noopener">'+T.on+': '+e(x.on[0].t)+'</a></p>':'<p class="st"><span class="dot"></span>'+(x.d24?T.inc(x.d24):T.ok)+'</p>';
var bars=x.daily.length?'<div class="bars" aria-hidden="true">'+x.daily.map(function(a){return '<i class="'+(a==null?'n':a>=1?'':a>=.99?'a':a>=.95?'b':'c')+'"></i>'}).join('')+'</div><div class="sub"><span>'+T.ago+'</span><span>'+(x.av!=null?T.up(x.days)+' '+(Math.floor(x.av*10000)/100).toFixed(2)+'%':'')+'</span><span>'+T.today+'</span></div>':'';
h='<p class="k">'+(zh?'服务状态':'API status')+'</p><h1>'+e(x.n)+'</h1>'+st+bars+foot(x.page,x.chk,site+(zh?'status/zh/':'status/'))}}
else if((k=q.get('plan'))!==null){x=d.plan[k];if(x){h='<p class="k">'+e(x.v)+'</p><h1>'+e(zh?x.nz:x.n)+'</h1><div class="nums"><div><b>'+m(x.mo,x.cur)+'</b><span>'+T.mo+(x.seat?' · '+T.seat:'')+'</span></div>'+(x.yr!=null?'<div><b>'+m(x.yr,x.cur)+'</b><span>'+T.yr+'</span></div>':'')+'</div>'+foot(x.src,x.chk,site+(zh?'plans/zh/':'plans/'))}}
c.innerHTML=h||'<p class="miss">'+T.none+'</p>';size();
}).catch(function(){document.getElementById('c').innerHTML='<p class="miss">'+T.none+'</p>';size()});
addEventListener('resize',size);
})();
</script></body></html>
`;

// ------------------------------------------------------------------ embed.js (on the host page)
const EMBED_JS = (base) => `/* AI Almanac embed: <div data-ai-almanac="price|status|plan" data-key="…" data-lang="en|zh" data-theme="light|dark"></div> */
(function(){
var src=(document.currentScript&&document.currentScript.src)||'${base}embed/v1/embed.js';
var card=new URL('card.html',src).href,n=0;
function mount(el){if(el.__aa)return;el.__aa=1;var kind=el.getAttribute('data-ai-almanac'),key=el.getAttribute('data-key');if(!kind||!key)return;
var id='aa'+(++n),q=new URLSearchParams();q.set(kind,key);q.set('id',id);
['lang','theme'].forEach(function(a){var v=el.getAttribute('data-'+a);if(v)q.set(a,v)});
var f=document.createElement('iframe');f.src=card+'?'+q;f.title='AI Almanac';f.loading='lazy';f.setAttribute('data-aa',id);
f.style.cssText='border:0;width:100%;max-width:420px;height:150px;display:block;color-scheme:normal;background:transparent';
f.setAttribute('allowtransparency','true');el.appendChild(f)}
addEventListener('message',function(e){var d=e.data;if(!d||d.aiAlmanac!=='height')return;var f=document.querySelector('iframe[data-aa="'+d.id+'"]');if(f)f.style.height=d.h+'px'});
function scan(){[].forEach.call(document.querySelectorAll('[data-ai-almanac]'),mount)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
})();
`;

// ------------------------------------------------------------------ docs page
const D = {
  en: {
    title: 'Badges and widgets · AI Almanac',
    h1: 'Badges and widgets',
    lede: 'Put a live price or status into a README, a doc or a web page. Free, no key. Keep the link back to the source.',
    kinds: { price: 'API price', status: 'Status', uptime: 'Uptime', plan: 'Plan' },
    pick: 'Item',
    badge: 'Badge',
    card: 'Card',
    copy: 'Copy',
    copied: 'Copied',
    urls: 'URL patterns',
    notes: 'Notes',
    noteList: [
      'Badges are static SVG files, rebuilt with the site: prices daily, status every 30 minutes.',
      'Every badge also has a .json twin in the shields.io endpoint format, if you prefer shields.io styles.',
      'Cards follow the reader’s light or dark setting. Add data-theme="light" or "dark" to fix one, data-lang="zh" for Chinese.',
      'Data is CC BY 4.0. The card already carries the source link; with a badge, link it to this site.',
    ],
    cols: ['What', 'URL'],
    rows: [
      ['Price badge', 'badges/v1/price/{provider}/{model}.svg'],
      ['Status badge', 'badges/v1/status/{provider}.svg'],
      ['Uptime badge', 'badges/v1/uptime/{provider}.svg'],
      ['Plan badge', 'badges/v1/plan/{vendor}/{product}/{plan}.svg'],
      ['shields.io endpoint', 'badges/v1/…/{id}.json'],
      ['Card (iframe)', 'embed/v1/card.html?price={provider}/{model}'],
      ['Card data', 'embed/v1/cards.json'],
      ['Script', 'embed/v1/embed.js'],
    ],
    other: 'zh/',
  },
  zh: {
    title: '徽章与小组件 · AI 年鉴',
    h1: '徽章与小组件',
    lede: '把实时价格或服务状态放进 README、文档或网页。免费，不用密钥。请保留来源链接。',
    kinds: { price: 'API 价格', status: '状态', uptime: '可用率', plan: '会员套餐' },
    pick: '选择',
    badge: '徽章',
    card: '卡片',
    copy: '复制',
    copied: '已复制',
    urls: '地址规则',
    notes: '说明',
    noteList: [
      '徽章是静态 SVG，随网站一起重建：价格每天，状态每 30 分钟。',
      '每个徽章都有同名 .json，符合 shields.io endpoint 格式，想用 shields.io 的样式可以直接接。',
      '卡片跟随读者的浅色或深色设置。加 data-theme="light" 或 "dark" 可固定，data-lang="zh" 显示中文。',
      '数据采用 CC BY 4.0。卡片自带来源链接；用徽章时请链接回本站。',
    ],
    cols: ['类型', '地址'],
    rows: [
      ['价格徽章', 'badges/v1/price/{厂商}/{模型}.svg'],
      ['状态徽章', 'badges/v1/status/{厂商}.svg'],
      ['可用率徽章', 'badges/v1/uptime/{厂商}.svg'],
      ['套餐徽章', 'badges/v1/plan/{厂商}/{产品}/{套餐}.svg'],
      ['shields.io endpoint', 'badges/v1/…/{id}.json'],
      ['卡片（iframe）', 'embed/v1/card.html?price={厂商}/{模型}'],
      ['卡片数据', 'embed/v1/cards.json'],
      ['脚本', 'embed/v1/embed.js'],
    ],
    other: '../',
  },
};

const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
.wrap{width:min(980px,100% - 2 * var(--aa-gutter));margin-inline:auto;padding:clamp(32px,6vh,64px) 0 64px}
h1{font:600 clamp(34px,5vw,52px)/1.05 var(--aa-serif);letter-spacing:-.02em;margin:0 0 12px}
.lede{color:var(--aa-ink-2);margin:0 0 28px;font-size:16.5px;max-width:36em}
h2{font:600 20px/1.2 var(--aa-serif);margin:40px 0 12px}
.box{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:16px;box-shadow:var(--aa-shadow);padding:18px 20px 20px}
.ctl{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:0 0 18px}
.seg{display:inline-flex;background:var(--aa-bg-2);border-radius:999px;padding:3px;gap:2px}
.seg button{border:0;background:none;font:inherit;font-size:14px;color:var(--aa-ink-2);padding:6px 14px;border-radius:999px;cursor:pointer;transition:background-color .2s var(--aa-ease),color .2s}
.seg button[aria-pressed=true]{background:var(--aa-card);color:var(--aa-ink);box-shadow:0 1px 2px rgb(40 30 15 / 12%)}
select{font:inherit;font-size:14px;color:var(--aa-ink);background:var(--aa-card);border:1px solid var(--aa-rule-2);border-radius:10px;padding:7px 10px;min-width:0;flex:1 1 260px;max-width:420px}
.pv{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,420px);gap:20px;align-items:start}
.pv .k{font-size:12.5px;color:var(--aa-ink-3);margin:0 0 8px}
.pv img{display:block;height:20px;max-width:100%}
.pv iframe{border:0;width:100%;height:150px;display:block;transition:height .3s var(--aa-ease)}
.code{margin-top:18px;border-top:1px solid var(--aa-rule)}
.row{display:grid;grid-template-columns:92px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--aa-rule)}
.row span{font-size:13px;color:var(--aa-ink-3)}
.row code{font:12.5px/1.5 var(--aa-mono);color:var(--aa-ink);white-space:pre;overflow-x:auto;display:block;padding:2px 0}
.row button{border:1px solid var(--aa-rule-2);background:none;color:var(--aa-ink-2);font:inherit;font-size:12.5px;border-radius:999px;padding:4px 12px;cursor:pointer;transition:background-color .2s,color .2s}
.row button:hover{background:var(--aa-hover);color:var(--aa-ink)}
.row.hide{display:none}
table{width:100%;border-collapse:collapse;font-size:14px}
td,th{text-align:left;padding:8px 0;border-bottom:1px solid var(--aa-rule);vertical-align:top}
th{font-weight:500;color:var(--aa-ink-3);font-size:12.5px}
td code{font:13px var(--aa-mono);word-break:break-all}
td:first-child{width:180px;padding-right:12px}
ul.n{margin:0;padding-left:18px;color:var(--aa-ink-2)}ul.n li{margin:4px 0}
@media (max-width:760px){.pv{grid-template-columns:1fr}.row{grid-template-columns:1fr auto}.row span{grid-column:1/-1}td:first-child{width:auto}}`;

function docsPage(lang, base, index) {
  const t = D[lang];
  const root = lang === 'zh' ? '../../' : '../';
  const boot = JSON.stringify({ index, base, root, lang, t: { copy: t.copy, copied: t.copied } }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}"><head>
<script>${THEME_HEAD_JS}</script>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.lede)}">
<link rel="canonical" href="${base}embed/${lang === 'zh' ? 'zh/' : ''}">
<link rel="alternate" hreflang="en" href="${base}embed/"><link rel="alternate" hreflang="zh-CN" href="${base}embed/zh/">
<meta name="color-scheme" content="light dark">
<link rel="preload" href="${root}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>
<style>${THEME_CSS(root)}${PAGE_CSS}</style>
</head><body>
${topBar(lang, 'embed')}
<main class="wrap">
<h1>${esc(t.h1)}</h1>
<p class="lede">${esc(t.lede)}</p>
<div class="box">
<div class="ctl"><div class="seg" role="group">${Object.entries(t.kinds).map(([k, v], i) => `<button type="button" data-k="${k}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('')}</div>
<select id="pick" aria-label="${esc(t.pick)}"></select></div>
<div class="pv"><div><p class="k">${esc(t.badge)}</p><a id="blink" href="${base}" target="_blank" rel="noopener"><img id="badge" alt=""></a></div><div id="cardcol"><p class="k">${esc(t.card)}</p><iframe id="card" title="AI Almanac" loading="lazy"></iframe></div></div>
<div class="code">
<div class="row"><span>Markdown</span><code id="c-md"></code><button type="button">${esc(t.copy)}</button></div>
<div class="row"><span>HTML</span><code id="c-html"></code><button type="button">${esc(t.copy)}</button></div>
<div class="row" data-card><span>iframe</span><code id="c-iframe"></code><button type="button">${esc(t.copy)}</button></div>
<div class="row" data-card><span>Script</span><code id="c-js"></code><button type="button">${esc(t.copy)}</button></div>
</div>
</div>
<h2>${esc(t.urls)}</h2>
<table><thead><tr><th>${esc(t.cols[0])}</th><th>${esc(t.cols[1])}</th></tr></thead><tbody>
${t.rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td><code>${esc(base + b)}</code></td></tr>`).join('\n')}
</tbody></table>
<h2>${esc(t.notes)}</h2>
<ul class="n">${t.noteList.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
</main>
<script type="application/json" id="boot">${boot}</script>
<script>${DOCS_JS}</script>
<script>${DETAILS_JS}</script>
</body></html>
`;
}

const DOCS_JS = `(function(){
var B=JSON.parse(document.getElementById('boot').textContent),I=B.index,base=B.base,root=B.root,zh=B.lang==='zh';
var kind='price',sel=document.getElementById('pick'),img=document.getElementById('badge'),fr=document.getElementById('card'),col=document.getElementById('cardcol');
var page={price:'prices/',status:'status/',uptime:'status/',plan:'plans/'};
function list(k){return k==='uptime'?I.status:I[k]}
function fill(){sel.innerHTML=list(kind).map(function(x){return '<option value="'+x[0]+'">'+x[1].replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>'}).join('');show()}
function set(id,s){document.getElementById(id).textContent=s}
function show(){var key=sel.value;if(!key)return;
var svg=base+'badges/v1/'+kind+'/'+key+'.svg',href=base+page[kind]+(zh?'zh/':'');
img.src=root+'badges/v1/'+kind+'/'+key+'.svg';document.getElementById('blink').href=href;
set('c-md','[!['+(sel.options[sel.selectedIndex].text)+']('+svg+')]('+href+')');
set('c-html','<a href="'+href+'"><img src="'+svg+'" alt="'+sel.options[sel.selectedIndex].text.replace(/"/g,'&quot;')+'"></a>');
var ck=kind==='uptime'?'status':kind,hasCard=true;
[].forEach.call(document.querySelectorAll('[data-card]'),function(r){r.classList.toggle('hide',!hasCard)});
var q=ck+'='+encodeURIComponent(key).replace(/%2F/g,'/')+(zh?'&lang=zh':'');
fr.src=root+'embed/v1/card.html?'+q+'&id=docs';
set('c-iframe','<iframe src="'+base+'embed/v1/card.html?'+q+'" width="420" height="150" style="border:0;max-width:100%" loading="lazy" title="AI Almanac"></iframe>');
set('c-js','<div data-ai-almanac="'+ck+'" data-key="'+key+'"'+(zh?' data-lang="zh"':'')+'></div>\\n<script src="'+base+'embed/v1/embed.js" async><\\/script>');}
[].forEach.call(document.querySelectorAll('.seg button'),function(b){b.addEventListener('click',function(){kind=b.getAttribute('data-k');[].forEach.call(document.querySelectorAll('.seg button'),function(x){x.setAttribute('aria-pressed',x===b)});fill()})});
sel.addEventListener('change',show);
addEventListener('message',function(e){var d=e.data;if(d&&d.aiAlmanac==='height'&&d.id==='docs')fr.style.height=d.h+'px'});
[].forEach.call(document.querySelectorAll('.row button'),function(b){b.addEventListener('click',function(){var s=b.previousElementSibling.textContent;(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(function(){b.textContent=B.t.copied;setTimeout(function(){b.textContent=B.t.copy},1400)},function(){var r=document.createRange();r.selectNodeContents(b.previousElementSibling);getSelection().removeAllRanges();getSelection().addRange(r)})})});
fill();
})();`;
