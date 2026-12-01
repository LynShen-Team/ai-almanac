// Static page for the capabilities section: a filterable model matrix, a provider table (API compatibility and data
// policy), and rate limits per provider. Every value links to the official page it was read from.
import { SITE_URL, REPO_URL, MODEL_FIELDS } from './lib.mjs';

const S = {
  en: {
    lang: 'en',
    title: 'Model capabilities and rate limits · AI Almanac',
    h1: 'Capabilities',
    lede: 'What each model and API supports, how providers treat your data, and published rate limits. Official documentation only; every value links to its source.',
    updated: 'Checked',
    nav: ['Models', 'APIs and data', 'Rate limits', 'Data'],
    legend: [['y', 'Yes'], ['n', 'No'], ['u', 'Not confirmed in official docs']],
    mH: 'Model matrix',
    need: 'Must have',
    all: 'All providers',
    search: 'Search models',
    none: 'No model matches.',
    count: (n) => `${n} models`,
    cols: { context_window: 'Context', max_output_tokens: 'Max output', knowledge_cutoff: 'Knowledge', tools: 'Tools', structured_output: 'Structured', vision: 'Vision', audio_in: 'Audio in', audio_out: 'Audio out', prompt_caching: 'Caching', batch: 'Batch', streaming: 'Stream', reasoning: 'Reasoning' },
    so: { json_schema: 'Schema', json_mode: 'JSON', none: 'No' },
    pH: 'APIs and data policy',
    pNote: 'API traffic defaults, not consumer apps. ZDR = zero data retention.',
    pcols: ['Provider', 'OpenAI format', 'Anthropic format', 'Batch API', 'Prompt caching', 'Structured output', 'Trains on API data', 'Retention', 'ZDR'],
    cache: { auto: 'Automatic', explicit: 'Explicit', both: 'Auto + explicit', none: 'No' },
    zdr: { yes: 'Yes', on_request: 'On request', no: 'No' },
    train: { true: 'Yes', false: 'No' },
    days: (n) => (n === 0 ? 'Not stored' : `${n} days`),
    rH: 'Rate limits',
    rNote: 'As published by each provider. Limits often depend on spend tier; some providers show them only after sign-in.',
    rNone: 'Not published (shown only in the console after sign-in), or the page could not be read.',
    rSrc: 'Source',
    perModel: 'Model',
    allModels: 'All models',
    dataH: 'Use the data',
    dataRows: [
      ['Everything, with a source URL on every value (JSON)', 'v1/capabilities.json'],
      ['Models, one row each (CSV)', 'v1/models.csv'],
      ['Rate limits, one row per tier and model (CSV)', 'v1/rate-limits.csv'],
      ['JSON Schema', 'v1/capabilities.schema.json'],
    ],
    method: [
      'Read by hand from each provider’s own documentation, terms and privacy pages. No third-party sites.',
      'A value that the official docs do not state, or that could not be read, is left blank and marked “?”.',
      'Corrections by pull request: edit capabilities/data/<provider>.yaml with the official link.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
    desc: 'Which LLM APIs support tool calling, structured output, vision, audio, prompt caching and batch; context window, max output and knowledge cutoff; data training, retention and ZDR; RPM and TPM rate limits. Official sources only.',
  },
  zh: {
    lang: 'zh-CN',
    title: '模型能力与速率限制 · AI 年鉴',
    h1: '能力与限制',
    lede: '各家模型和 API 支持什么、怎么对待你的数据、速率限制是多少。只收官方文档，每格都链到出处。',
    updated: '核对于',
    nav: ['模型', '接口与数据', '速率限制', '数据'],
    legend: [['y', '支持'], ['n', '不支持'], ['u', '官方文档没写明']],
    mH: '模型能力矩阵',
    need: '必须支持',
    all: '全部厂商',
    search: '搜模型',
    none: '没有符合条件的模型。',
    count: (n) => `${n} 个模型`,
    cols: { context_window: '上下文', max_output_tokens: '最大输出', knowledge_cutoff: '知识截止', tools: '工具调用', structured_output: '结构化', vision: '视觉', audio_in: '音频入', audio_out: '音频出', prompt_caching: '缓存', batch: '批处理', streaming: '流式', reasoning: '推理' },
    so: { json_schema: 'Schema', json_mode: 'JSON', none: '否' },
    pH: '接口与数据政策',
    pNote: '指 API 调用的默认做法，不是消费端 App。ZDR = 零数据保留。',
    pcols: ['厂商', 'OpenAI 格式', 'Anthropic 格式', '批处理 API', '提示缓存', '结构化输出', '拿 API 数据训练', '保留多久', 'ZDR'],
    cache: { auto: '自动', explicit: '手动标记', both: '自动 + 手动', none: '不支持' },
    zdr: { yes: '有', on_request: '可申请', no: '没有' },
    train: { true: '会', false: '不会' },
    days: (n) => (n === 0 ? '不存储' : `${n} 天`),
    rH: '速率限制',
    rNote: '照各家公布的数字。多数按消费档位给限额；有的只在登录后的控制台里显示。',
    rNone: '没有公开（只在登录后的控制台显示），或页面读不到。',
    rSrc: '来源',
    perModel: '模型',
    allModels: '所有模型',
    dataH: '使用数据',
    dataRows: [
      ['全部数据，每个值带来源链接（JSON）', 'v1/capabilities.json'],
      ['模型表，每个模型一行（CSV）', 'v1/models.csv'],
      ['速率限制，每档每个模型一行（CSV）', 'v1/rate-limits.csv'],
      ['JSON Schema', 'v1/capabilities.schema.json'],
    ],
    method: [
      '逐条从各家自己的文档、条款和隐私政策里核对，不用第三方网站。',
      '官方没写明或读不到的格子留空，标“?”。',
      '发现错误请提 PR：改 capabilities/data/<厂商>.yaml，附官方链接。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
    desc: '各家大模型 API 是否支持工具调用、结构化输出、视觉、音频、提示缓存、批处理；上下文、最大输出、知识截止；会不会拿数据训练、保留多久、有没有 ZDR；RPM、TPM 速率限制。只收官方来源。',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function size(n) {
  if (typeof n !== 'number') return String(n);
  if (n % 1024 === 0 && n % 1000 !== 0) return n >= 1048576 ? `${+(n / 1048576).toFixed(2)}M` : `${n / 1024}K`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(1)}K`;
  return String(n);
}
const big = (n) => (typeof n === 'number' ? size(n) : '—');

// One linked cell: value text, class, title.
function link(c, text, cls, extra = '') {
  return `<a class="v ${cls}" href="${esc(c.src)}" rel="noopener nofollow"${c.note || extra ? ` title="${esc([extra, c.note].filter(Boolean).join(' · '))}"` : ''}>${text}</a>`;
}
const UNK = `<span class="v u" title="?">?</span>`;
const YES = '<i class="y" aria-label="yes"></i>';
const NO = '<i class="n" aria-label="no"></i>';

function modelCell(m, f, L) {
  const c = m[f];
  if (!c) return UNK;
  if (typeof c.v === 'boolean') return link(c, c.v ? YES : NO, c.v ? 'is-y' : 'is-n');
  if (f === 'structured_output') return link(c, esc(L.so[c.v] || c.v), c.v === 'none' ? 'is-n' : 'is-t');
  if (f === 'knowledge_cutoff') return link(c, esc(c.v), 'is-t');
  return link(c, esc(size(c.v)), 'is-t');
}

const FILTERS = ['tools', 'structured_output', 'vision', 'audio_in', 'prompt_caching', 'batch', 'reasoning'];

const JS = `(()=>{const rows=[...document.querySelectorAll('#mx tbody tr')],q=document.querySelector('#mq'),n=document.querySelector('.mn'),none=document.querySelector('.mnone');const need=new Set();let prov='';
const run=()=>{const s=(q.value||'').trim().toLowerCase();let k=0;rows.forEach(r=>{const has=r.dataset.y.split(' ');const ok=(!prov||r.dataset.p===prov)&&(!s||r.dataset.s.includes(s))&&[...need].every(f=>has.includes(f));r.hidden=!ok;if(ok)k++});n.textContent=k;none.hidden=k>0;
const t=document.querySelector('#mx');t.classList.remove('swap');void t.offsetWidth;t.classList.add('swap')};
q.addEventListener('input',run);
document.querySelectorAll('.need button').forEach(b=>b.addEventListener('click',()=>{const f=b.dataset.f,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);on?need.add(f):need.delete(f);run()}));
document.querySelectorAll('.prov button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.prov button').forEach(x=>x.setAttribute('aria-pressed',x===b));prov=b.dataset.p;run()}));
document.querySelectorAll('[data-goto]').forEach(a=>a.addEventListener('click',e=>{const d=document.getElementById('rl-'+a.dataset.goto);if(d&&!d.open){d.querySelector('summary').click()}}))})();`;

const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--aa-rule-2)}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--aa-ink-2);margin:0;max-width:42em}
.pmeta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.sub{display:flex;gap:4px;font-size:13.5px;flex-wrap:wrap}
.sub a{color:var(--aa-ink-2);padding:6px 12px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);transition:color .2s,border-color .2s,transform .2s var(--aa-ease)}
.sub a:hover{color:var(--aa-ink);border-color:var(--aa-rule-2);transform:translateY(-1px);text-decoration:none}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
section{padding:18px 0 6px}
.shead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 24px;margin:0 0 8px}
h2{font:600 22px/1.2 var(--aa-serif);margin:0}
.note{color:var(--aa-ink-3);font-size:13px;margin:0 0 12px;max-width:62em}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.legend{display:flex;gap:14px;font-size:12.5px;color:var(--aa-ink-2);flex-wrap:wrap}
.legend span{display:inline-flex;align-items:center;gap:6px}
i.y,i.n{display:inline-block;width:9px;height:9px;border-radius:50%;vertical-align:middle}
i.y{background:var(--aa-ink)}
i.n{width:10px;height:1.5px;border-radius:1px;background:var(--aa-ink-3)}
.v.u,.legend .u{color:var(--aa-rule-2);font-weight:600}
.tools{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}
.trow{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
.trow>b{font-size:12.5px;font-weight:500;color:var(--aa-ink-3);min-width:64px}
.chips{display:flex;gap:4px;flex-wrap:wrap}
.chips button{font:inherit;font-size:13px;color:var(--aa-ink-2);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:4px 11px;cursor:pointer;transition:color .2s,border-color .2s,background-color .2s}
.chips button:hover{color:var(--aa-ink);border-color:var(--aa-rule-2)}
.chips button[aria-pressed=true]{background:var(--aa-ink);color:var(--aa-bg);border-color:var(--aa-ink)}
#mq{font:inherit;font-size:13.5px;color:var(--aa-ink);background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:999px;padding:5px 14px;outline:none;width:220px}
#mq:focus{border-color:var(--aa-ink-3)}
.mc{color:var(--aa-ink-3);font-size:13px;font-variant-numeric:tabular-nums}
.tw{overflow:auto;max-height:680px;scrollbar-width:thin;border-radius:14px}
table.mx{border-collapse:separate;border-spacing:0;width:100%;font-size:13px;font-variant-numeric:tabular-nums}
.mx th,.mx td{padding:8px 10px;border-bottom:1px solid var(--aa-rule);text-align:center;white-space:nowrap}
.mx thead th{position:sticky;top:0;z-index:2;background:var(--aa-card);font-weight:500;color:var(--aa-ink-3);font-size:12px;border-bottom-color:var(--aa-rule-2)}
.mx th:first-child,.mx td:first-child{position:sticky;left:0;z-index:1;background:var(--aa-card);text-align:left;padding-left:16px}
.mx thead th:first-child{z-index:3}
.mx tbody tr{transition:background-color .2s}
.mx tbody tr:hover td{background:var(--aa-hover)}
.mx td:first-child b{display:block;font-weight:600;color:var(--aa-ink)}
.mx td:first-child small{color:var(--aa-ink-3);font-size:11.5px}
.mx tr.pfirst td{border-top:1px solid var(--aa-rule-2)}
.mx .v{display:inline-block;min-width:22px;padding:2px 4px;border-radius:6px}
.mx a.v:hover{background:var(--aa-hover);text-decoration:none}
.mx .is-t{color:var(--aa-ink)}
table.mx.swap tbody{animation:fade .4s var(--aa-ease) both}
@keyframes fade{from{opacity:.3}}
.mnone{padding:22px 16px;margin:0;color:var(--aa-ink-3)}
table.pt{border-collapse:collapse;width:100%;font-size:13.5px}
.pt th,.pt td{padding:10px 12px;border-bottom:1px solid var(--aa-rule);text-align:left;white-space:nowrap}
.pt th{font-weight:500;color:var(--aa-ink-3);font-size:12px}
.pt td:first-child{font-weight:600;padding-left:16px}
.pt .v{display:inline-flex;align-items:center;gap:6px}
.pt .warn{color:var(--aa-st2)}
.pt .good{color:var(--aa-ok)}
.rl{display:grid;gap:10px}
.rl details{overflow:hidden}
.rl summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 18px;font:600 16px/1.2 var(--aa-serif)}
.rl summary::-webkit-details-marker{display:none}
.rl summary small{font:400 12.5px var(--aa-sans);color:var(--aa-ink-3);margin-left:10px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--aa-ink-3);border-bottom:1.5px solid var(--aa-ink-3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--aa-ease);flex:none}
details[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.rin{padding:0 18px 16px}
.rin p{margin:0 0 10px;color:var(--aa-ink-3);font-size:12.5px}
.rt{overflow-x:auto}
table.rtab{border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;min-width:100%}
.rtab th,.rtab td{padding:7px 12px 7px 0;border-top:1px solid var(--aa-rule);text-align:left;vertical-align:top;white-space:nowrap}
.rtab th{font-weight:500;color:var(--aa-ink-3)}
.rtab th small{display:block;font-weight:400}
.rtab td span{display:block}
.rtab td em{font-style:normal;color:var(--aa-ink-3);white-space:normal;display:block;max-width:24em}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--aa-sans);color:var(--aa-ink-3);margin-left:8px}
.fold .fin{padding:0 18px 16px}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
table.data code{font:12.5px var(--aa-mono);word-break:break-all}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:760px){.pmeta{align-items:flex-start}#mq{width:100%}.trow>b{min-width:0;width:100%}table.data tr{display:block;padding:8px 0;border-top:1px solid var(--aa-rule)}table.data td{display:block;padding:2px 0;border:0}}
@media (prefers-reduced-motion:reduce){.rise,table.mx.swap tbody{animation:none}}`;

function limitText(l) {
  const parts = [];
  if (l.rpm != null) parts.push(`RPM ${size(l.rpm)}`);
  if (l.rps != null) parts.push(`RPS ${size(l.rps)}`);
  if (l.rpd != null) parts.push(`RPD ${size(l.rpd)}`);
  if (l.tpm != null) parts.push(`TPM ${size(l.tpm)}`);
  if (l.itpm != null) parts.push(`ITPM ${size(l.itpm)}`);
  if (l.otpm != null) parts.push(`OTPM ${size(l.otpm)}`);
  if (l.tpd != null) parts.push(`TPD ${size(l.tpd)}`);
  return parts;
}

function rateBlock(p, L, k) {
  const r = p.rate_limits;
  const tiers = r?.tiers || [];
  const hasNumbers = tiers.some((t) => t.limits.some((l) => limitText(l).length));
  const zh = L.lang === 'zh-CN';
  const sub = hasNumbers ? (zh ? `${tiers.length} 档` : `${tiers.length} ${tiers.length === 1 ? 'tier' : 'tiers'}`) : zh ? '没有公开数字' : 'no published numbers';
  let body;
  if (!r) body = `<p>${L.rNone}</p>`;
  else {
    const models = [...new Set(tiers.flatMap((t) => t.limits.map((l) => l.model)))];
    const head = `<tr><th>${L.perModel}</th>${tiers.map((t) => `<th>${esc(t.tier)}${t.qualification ? `<small>${esc(t.qualification)}</small>` : ''}</th>`).join('')}</tr>`;
    const rows = models
      .map((m) => `<tr><td>${m === '*' ? L.allModels : esc(m)}</td>${tiers
        .map((t) => {
          const l = t.limits.find((x) => x.model === m);
          if (!l) return '<td>—</td>';
          return `<td>${limitText(l).map((x) => `<span>${x}</span>`).join('')}${l.note ? `<em>${esc(l.note)}</em>` : ''}</td>`;
        })
        .join('')}</tr>`)
      .join('');
    body = `${r.unit_note ? `<p>${esc(r.unit_note)}</p>` : ''}<div class="rt"><table class="rtab"><thead>${head}</thead><tbody>${rows}</tbody></table></div><p style="margin:10px 0 0">${L.rSrc}: <a href="${esc(r.source)}" rel="noopener nofollow">${esc(r.source.replace(/^https:\/\//, ''))}</a></p>`;
  }
  return `<details class="card" id="rl-${p.id}" data-anim${k === 0 ? ' open' : ''}><summary><span>${esc(p.name)}<small>${sub}</small></span><span class="chev"></span></summary><div class="rin">${body}</div></details>`;
}

export function renderPage(data, lang) {
  const L = S[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? SITE_URL : SITE_URL + 'zh/';
  const P = data.providers;

  // --- matrix
  const head = `<tr><th>${lang === 'zh' ? '模型' : 'Model'}</th>${MODEL_FIELDS.map((f) => `<th>${esc(L.cols[f])}</th>`).join('')}</tr>`;
  let nModels = 0;
  const body = P.flatMap((p) =>
    p.models.map((m, i) => {
      nModels++;
      const yes = FILTERS.filter((f) => m[f] && (typeof m[f].v === 'boolean' ? m[f].v : m[f].v !== 'none'));
      return `<tr${i === 0 ? ' class="pfirst"' : ''} data-p="${p.id}" data-y="${yes.join(' ')}" data-s="${esc(`${p.name} ${m.name} ${m.id}`.toLowerCase())}"><td><a href="${esc(m.src)}" rel="noopener nofollow"><b>${esc(m.name)}</b></a><small>${esc(p.name)} · <code>${esc(m.id)}</code></small></td>${MODEL_FIELDS.map((f) => `<td>${modelCell(m, f, L)}</td>`).join('')}</tr>`;
    }),
  ).join('');
  const need = FILTERS.map((f) => `<button type="button" data-f="${f}" aria-pressed="false">${esc(L.cols[f])}</button>`).join('');
  const prov = [['', L.all], ...P.map((p) => [p.id, p.name.replace(/\s*\(.*\)$/, '')])].map(([id, n], k) => `<button type="button" data-p="${id}" aria-pressed="${k === 0}">${esc(n)}</button>`).join('');

  // --- providers: API and data policy
  const pc = (c, kind) => {
    if (!c) return UNK;
    if (kind === 'bool') return link(c, c.v ? YES : NO, '');
    if (kind === 'cache') return link(c, esc(L.cache[c.v] || c.v), '');
    if (kind === 'so') return link(c, esc(L.so[c.v] || c.v), '');
    if (kind === 'train') return link(c, esc(L.train[c.v]), c.v ? 'warn' : 'good');
    if (kind === 'ret') return link(c, esc(typeof c.v === 'number' ? L.days(c.v) : lang === 'zh' ? '未给天数' : 'no fixed period'), '', typeof c.v === 'string' ? c.v : '');
    if (kind === 'zdr') return link(c, esc(L.zdr[c.v] || c.v), c.v === 'no' ? 'warn' : c.v === 'yes' ? 'good' : '');
    return link(c, esc(c.v), '');
  };
  const prows = P.map((p) => `<tr><td><a href="${esc(p.docs)}" rel="noopener nofollow">${esc(p.name)}</a></td><td>${pc(p.api?.openai_compatible, 'bool')}</td><td>${pc(p.api?.anthropic_compatible, 'bool')}</td><td>${pc(p.api?.batch_api, 'bool')}</td><td>${pc(p.api?.prompt_caching, 'cache')}</td><td>${pc(p.api?.structured_output, 'so')}</td><td>${pc(p.data_policy?.trains_on_api_data, 'train')}</td><td>${pc(p.data_policy?.retention_days, 'ret')}</td><td>${pc(p.data_policy?.zdr, 'zdr')}</td></tr>`).join('');

  // --- rate limits: providers with numbers first
  const rl = [...P].sort((a, b) => (b.rate_limits?.tiers?.some((t) => t.limits.some((l) => limitText(l).length)) ? 1 : 0) - (a.rate_limits?.tiers?.some((t) => t.limits.some((l) => limitText(l).length)) ? 1 : 0)).map((p, k) => rateBlock(p, L, k)).join('');

  const legend = `<div class="legend">${L.legend.map(([k, t]) => `<span>${k === 'y' ? YES : k === 'n' ? NO : '<b class="u">?</b>'}${esc(t)}</span>`).join('')}</div>`;
  const dataRows = L.dataRows.map(([label, path]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a></td></tr>`).join('');
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'LLM API capabilities, data policies and rate limits' : '大模型 API 能力、数据政策与速率限制',
    description: L.desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: data.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/capabilities.json' }],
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
<link rel="alternate" type="application/json" href="${SITE_URL}v1/capabilities.json">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${L.h1}"><a href="#models">${L.nav[0]}</a><a href="#apis">${L.nav[1]}</a><a href="#limits">${L.nav[2]}</a><a href="#data">${L.nav[3]}</a></nav><p class="meta">${L.updated} ${esc(data.generated_at.slice(0, 10))}</p></div></div>
<section id="models" class="rise" style="--i:2"><div class="shead"><h2>${L.mH}</h2>${legend}</div>
<div class="tools"><div class="trow"><b>${L.need}</b><div class="chips need">${need}</div></div><div class="trow"><div class="chips prov">${prov}</div></div><div class="trow"><input id="mq" type="search" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><span class="mc"><span class="mn">${nModels}</span> / ${esc(L.count(nModels))}</span></div></div>
<div class="card tw"><table class="mx" id="mx"><thead>${head}</thead><tbody>${body}</tbody></table><p class="mnone" hidden>${L.none}</p></div></section>
<section id="apis"><div class="shead"><h2>${L.pH}</h2></div><p class="note">${L.pNote}</p><div class="card tw"><table class="pt"><thead><tr>${L.pcols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${prows}</tbody></table></div></section>
<section id="limits"><div class="shead"><h2>${L.rH}</h2></div><p class="note">${L.rNote}</p><div class="rl">${rl}</div></section>
<section id="data"><details class="fold card" data-anim><summary><span>${L.dataH}<small>JSON · CSV</small></span><span class="chev"></span></summary><div class="fin"><table class="data">${dataRows}</table><ul class="method">${L.method.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div></details></section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${JS}</script>
</body>
</html>
`;
}
