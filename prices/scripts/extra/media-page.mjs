// /prices/media.html: image, video, speech, embedding, rerank and music prices from media.json.
import { esc, num, SYMBOL, hostOf, logo, writePages, header, SEARCH_SVG } from './shell.mjs';

const KINDS = ['image', 'video', 'tts', 'asr', 'embedding', 'rerank', 'music'];

const STR = {
  en: {
    title: 'Image, video and speech API prices · Loop',
    desc: (n, v) => `Official API prices of ${n} image, video, speech, embedding and rerank models from ${v} vendors, each in the vendor's own unit with a source link.`,
    h1: 'Image, video and speech',
    lede: (n, v) => `${n} models from ${v} vendors. Official list prices in each vendor’s own unit; open a row for every option.`,
    back: 'API prices',
    kinds: { image: 'Image', video: 'Video', tts: 'Speech', asr: 'Transcription', embedding: 'Embedding', rerank: 'Rerank', music: 'Music' },
    units: { image: 'image', second: 'sec', video: 'clip', minute: 'min', hour: 'hour', '1m_chars': '1M chars', '1m_tokens': '1M tokens', '1k_requests': '1K requests' },
    meters: { input_text: 'text in', input_image: 'image in', input_audio: 'audio in', input_video: 'video in', output_image: 'image out', output_audio: 'audio out', output_video: 'video out' },
    audioOn: 'with audio',
    audioOff: 'no audio',
    sec: (d) => `${d}s`,
    from: 'From',
    option: 'Option',
    price: 'Price',
    source: 'Source',
    checked: (d) => `checked ${d}`,
    pricing: 'Pricing page',
    search: 'Filter models',
    cur: { orig: 'Original', USD: 'USD', CNY: 'CNY' },
    conv: (d) => `≈ converted at the ECB rate of ${d}; not an official price.`,
    data: 'Data',
    none: 'No model matches.',
    options: (n) => `${n} options`,
  },
  zh: {
    title: '生图、视频、语音 API 价格 · Loop',
    desc: (n, v) => `${v} 家厂商 ${n} 个生图、视频、语音、向量和重排模型的官方 API 价格，按各家自己的计费单位，附官网来源。`,
    h1: '生图、视频与语音',
    lede: (n, v) => `${v} 家厂商 ${n} 个模型。官方标价，按各家自己的计费单位；点开一行看全部档位。`,
    back: 'API 价格',
    kinds: { image: '图像', video: '视频', tts: '语音合成', asr: '语音识别', embedding: '向量', rerank: '重排', music: '音乐' },
    units: { image: '张', second: '秒', video: '条', minute: '分钟', hour: '小时', '1m_chars': '百万字符', '1m_tokens': '百万 token', '1k_requests': '千次' },
    meters: { input_text: '文本输入', input_image: '图像输入', input_audio: '音频输入', input_video: '视频输入', output_image: '图像输出', output_audio: '音频输出', output_video: '视频输出' },
    audioOn: '含音频',
    audioOff: '无音频',
    sec: (d) => `${d} 秒`,
    from: '起价',
    option: '档位',
    price: '价格',
    source: '来源',
    checked: (d) => `${d} 核对`,
    pricing: '价格页',
    search: '筛选模型',
    cur: { orig: '原币', USD: 'USD', CNY: 'CNY' },
    conv: (d) => `≈ 按欧洲央行 ${d} 汇率换算，不是官方价。`,
    data: '数据',
    none: '没有符合条件的模型。',
    options: (n) => `${n} 档`,
  },
};

// The unit people compare each type by, best first.
const PREFERRED = {
  image: ['image'],
  video: ['second', 'video'],
  tts: ['1m_chars', 'second', 'minute'],
  asr: ['minute', 'hour', 'second'],
  embedding: ['1m_tokens'],
  rerank: ['1m_tokens', '1k_requests'],
  music: ['second', 'video', '1k_requests'],
};

const usdOf = (r) => (r.currency === 'USD' ? r.price : r.converted.USD?.price ?? null);

// Cheapest standard row in the type's usual unit: the "from" price.
function fromRow(m) {
  const rows = m.prices.filter((r) => r.tier === 'standard' && !r.meter?.startsWith('input'));
  const pool = rows.length ? rows : m.prices;
  const count = {};
  for (const r of pool) count[r.unit] = (count[r.unit] || 0) + 1;
  const unit = (PREFERRED[m.modality] || []).find((u) => count[u]) || Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  return pool.filter((r) => r.unit === unit).sort((a, b) => (usdOf(a) ?? Infinity) - (usdOf(b) ?? Infinity))[0] || null;
}

function spec(r, S) {
  const parts = [];
  if (r.mode) parts.push(r.mode);
  if (r.meter) parts.push(S.meters[r.meter]);
  if (r.resolution) parts.push(r.resolution);
  if (r.size && r.size !== r.resolution) parts.push(r.size);
  if (r.quality) parts.push(r.quality);
  if (r.duration) parts.push(S.sec(r.duration));
  if (r.audio === true) parts.push(S.audioOn);
  if (r.audio === false) parts.push(S.audioOff);
  if (r.tier && r.tier !== 'standard') parts.push(r.tier);
  return parts.join(' · ');
}

// The published price plus pre-rendered conversions; the currency switch shows one of them.
function price(r, S) {
  const unit = ` / ${S.units[r.unit]}`;
  const views = [`<span class="pv" data-cur="orig">${SYMBOL[r.currency]}${num(r.price)}${unit}</span>`];
  for (const c of ['USD', 'CNY']) {
    const v = c === r.currency ? `${SYMBOL[c]}${num(r.price)}` : r.converted[c] ? `≈${SYMBOL[c]}${num(r.converted[c].price)}` : '';
    views.push(`<span class="pv" data-cur="${c}" hidden>${v}${unit}</span>`);
  }
  return views.join('');
}

function model(m, S, lang, base, vname) {
  const r = fromRow(m);
  const rows = [...m.prices, ...m.upcoming]
    .map(
      (x) => `<tr><td>${esc(spec(x, S) || '—')}${x.from ? ` <span class="mut">${esc(x.from)}</span>` : ''}${x.note ? `<div class="mut nt">${esc(x.note)}</div>` : ''}</td><td class="n">${price(x, S)}</td><td><a href="${esc(x.source)}" rel="noopener" target="_blank">${esc(hostOf(x.source))}</a></td></tr>`,
    )
    .join('');
  const hay = [m.name, m.id, m.provider, vname].join(' ').toLowerCase();
  return `<details class="mr" data-hay="${esc(hay)}"><summary>
<span class="mn">${logo(m.provider, base, 20)}<span><b>${esc(m.name)}</b>${m.status === 'preview' ? ` <span class="tg">${lang === 'zh' ? '预览' : 'Preview'}</span>` : ''}<code>${esc(m.id)}</code></span></span>
<span class="mv">${esc(vname)}</span>
<span class="mp">${r ? price(r, S) : '—'}</span>
<span class="ms">${r ? esc(spec(r, S)) : ''}<span class="mut"> · ${S.options(m.prices.length)}</span></span>
<svg class="ch" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
</summary><div class="det"><div class="dtw"><table class="dt"><thead><tr><th>${S.option}</th><th class="n">${S.price}</th><th>${S.source}</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="mut meta">${m.notes ? `${esc(m.notes)} · ` : ''}<a href="${esc(m.sources.pricing)}" rel="noopener" target="_blank">${S.pricing}</a> · ${S.checked(m.verified)} · <code>${esc(m.key)}</code></p></div></details>`;
}

const CSS = `.kinds{margin-bottom:4px}
.mk{margin-bottom:26px}
.mk h2{font:600 22px/1.2 var(--aa-serif);margin:0 0 10px;display:flex;align-items:baseline;gap:10px}
.mk h2 span{font:13px var(--aa-sans);color:var(--aa-ink-3)}
.mr{border-top:1px solid var(--aa-rule)}
.mr:first-child{border-top:0}
.mr summary{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1fr) minmax(130px,auto) minmax(0,1.6fr) 16px;gap:14px;align-items:center;padding:11px 16px;cursor:pointer;list-style:none}
.mr summary::-webkit-details-marker{display:none}
.mr summary:hover{background:var(--aa-hover)}
.mr[open] summary{background:var(--aa-hover)}
.mn{display:flex;gap:10px;align-items:center;min-width:0}
.mn b{font-weight:600}
.mn code{display:block;color:var(--aa-ink-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mv{color:var(--aa-ink-2);font-size:14px}
.mp{text-align:right;font:600 15px/1.3 var(--aa-serif);white-space:nowrap}
.ms{color:var(--aa-ink-2);font-size:13px}
.ch{color:var(--aa-ink-3);transition:transform .3s var(--aa-ease)}
.mr[open] .ch{transform:rotate(180deg)}
.det{padding:4px 16px 14px 46px;background:var(--aa-hover)}
.det .dt{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:10px;border-collapse:separate;border-spacing:0}
.nt{font-size:12px}
.meta{font-size:12.5px;margin:8px 0 0}
.tg{font-size:11px;padding:0 6px;border-radius:999px;background:var(--aa-bg-2);color:var(--aa-ink-2);font-weight:400}
.empty{padding:28px;text-align:center;color:var(--aa-ink-3)}
@media (max-width:720px){.mr summary{grid-template-columns:minmax(0,1fr) auto 16px;padding:10px 12px}.mv,.ms{display:none}.det{padding:4px 10px 12px}.det .dt th:nth-child(3),.det .dt td:nth-child(3){display:none}}`;

const JS = `(function(){
var d=document,secs=[].slice.call(d.querySelectorAll('.mk')),q=d.getElementById('q'),cur='orig';
function show(k){secs.forEach(function(s){s.hidden=k&&s.id!==k});[].forEach.call(d.querySelectorAll('.kinds button'),function(b){b.setAttribute('aria-pressed',b.dataset.k===k)});try{history.replaceState(null,'','?type='+k+location.hash)}catch(e){}}
var p=new URLSearchParams(location.search).get('type');show(secs.some(function(s){return s.id===p})?p:secs[0].id);
d.querySelector('.kinds').addEventListener('click',function(e){var b=e.target.closest('button');if(b)show(b.dataset.k)});
q.addEventListener('input',function(){var w=q.value.toLowerCase().split(/\\s+/).filter(Boolean);secs.forEach(function(s){var n=0;[].forEach.call(s.querySelectorAll('.mr'),function(r){var ok=w.every(function(x){return r.dataset.hay.indexOf(x)>=0});r.hidden=!ok;if(ok)n++});s.querySelector('.empty').hidden=n>0})});
d.querySelector('.curs').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;cur=b.dataset.c;[].forEach.call(d.querySelectorAll('.curs button'),function(x){x.setAttribute('aria-pressed',x===b)});[].forEach.call(d.querySelectorAll('.pv'),function(s){s.hidden=s.dataset.cur!==cur});d.getElementById('fx').hidden=cur==='orig'});
})();`;

export function renderMediaPages({ media, dist, siteUrl }) {
  const names = (lang) => Object.fromEntries(media.providers.map((p) => [p.id, lang === 'zh' && p.name_zh ? p.name_zh : p.name]));
  const current = media.models.filter((m) => m.status !== 'legacy' && m.status !== 'deprecated');
  const kinds = KINDS.filter((k) => current.some((m) => m.modality === k));
  writePages({
    dist,
    siteUrl,
    name: 'media',
    build: (lang, base) => {
      const S = STR[lang];
      const vn = names(lang);
      const sections = kinds
        .map((k) => {
          const list = current.filter((m) => m.modality === k);
          return `<section class="mk" id="${k}"><h2>${esc(S.kinds[k])}<span>${list.length}</span></h2><div class="box">${list.map((m) => model(m, S, lang, base, vn[m.provider])).join('\n')}<p class="empty" hidden>${S.none}</p></div></section>`;
        })
        .join('\n');
      const body = `${header({ lang, base, name: 'media', h1: S.h1, lede: S.lede(current.length, media.providers.length), back: S.back })}
<main class="wrap">
<div class="bar"><div class="seg kinds" role="group">${kinds.map((k) => `<button type="button" data-k="${k}" aria-pressed="false">${esc(S.kinds[k])}</button>`).join('')}</div></div>
<div class="bar"><label class="q"><span hidden>${S.search}</span>${SEARCH_SVG}<input id="q" type="search" placeholder="${S.search}" autocomplete="off" spellcheck="false"></label><div class="seg curs" role="group">${['orig', 'USD', 'CNY'].map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === 'orig'}">${S.cur[c]}</button>`).join('')}</div><span class="mut" id="fx" hidden>${esc(S.conv(media.fx.date))}</span></div>
${sections}
<p class="foot">${S.data}: <a href="${base}v1/media.json">media.json</a> · <a href="${base}v1/media.csv">media.csv</a> · <a href="${base}v1/media.schema.json">schema</a></p>
</main>`;
      return { title: S.title, desc: S.desc(current.length, media.providers.length), css: CSS, body, js: JS };
    },
  });
}
