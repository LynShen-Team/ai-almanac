// Build the monthly cost calculator into calc/dist/ (index.html and zh/index.html). It has no data of its own: it
// reads the built prices dataset and inlines the current models' main prices (~30 KB), so the page needs no fetch.
// Works as a section (add { id: 'calc', … } to SECTIONS) or through scripts/post/30-calc.mjs until then.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..');
const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/calc/').replace(/\/?$/, '/');
const DIST = join(ROOT, 'dist');

const src = [join(REPO, 'dist', 'prices', 'v1', 'models.json'), join(REPO, 'prices', 'dist', 'v1', 'models.json')].find(existsSync);
if (!src) {
  console.error('calc: build prices first (no prices/v1/models.json found)');
  process.exit(1);
}
const ds = JSON.parse(readFileSync(src, 'utf8'));
const pname = new Map(ds.providers.map((p) => [p.id, p]));
const r4 = (x) => (x === null || x === undefined ? null : Math.round(x * 1e4) / 1e4);
// The main price is prices[0] when it is standard tier without a region, as on the prices page.
const models = ds.models
  .filter((m) => (m.status === 'active' || m.status === 'preview') && m.prices[0] && m.prices[0].tier === 'standard' && !m.prices[0].region && m.prices[0].input !== null && m.prices[0].output !== null)
  .map((m) => {
    const r = m.prices[0];
    const p = pname.get(m.provider);
    const conv = (cur) => (r.currency === cur ? null : r.converted[cur]);
    const pick = (o) => (o ? [r4(o.input), r4(o.output), r4(o.cache_read)] : null);
    return {
      k: m.key,
      n: m.name,
      p: m.provider,
      pn: p?.name || m.provider,
      pz: p?.name_zh || null,
      c: r.currency,
      v: [r4(r.input), r4(r.output), r4(r.cache_read)],
      USD: pick(conv('USD')),
      CNY: pick(conv('CNY')),
      s: r.source,
      d: m.verified,
    };
  });
const data = { generated_at: ds.generated_at, fx: ds.fx, models };

const STR = {
  en: {
    title: 'Monthly cost calculator · AI Almanac',
    h1: 'Monthly cost',
    lede: 'Your daily traffic on several models, at each model’s official main price. 30 days.',
    desc: 'Compare the monthly cost of LLM APIs for your traffic: requests a day, input, cached and output tokens, on several models at their official prices.',
    req: 'Requests a day',
    inp: 'Input tokens per request',
    cache: 'of which cached',
    out: 'Output tokens per request',
    add: 'Add a model',
    remove: 'Remove',
    perDay: 'a day',
    share: 'Copy link',
    copied: 'Link copied',
    legend: ['Input', 'Cached input', 'Output'],
    nil: 'no price',
    note: (fx) => `Main price of each model (standard tier, first row). Batch, long-context bands, regional prices and discounts are not included. ≈ marks amounts converted at the ECB rate of ${fx.date}.`,
    prices: 'All prices',
  },
  zh: {
    title: '每月成本计算器 · AI 年鉴',
    h1: '每月成本',
    lede: '同一份每日用量放到几个模型上，按各模型的官方主价格算，每月按 30 天。',
    desc: '按你的用量比较大模型 API 每月成本：每天请求数、输入、缓存和输出 token，多个模型按官方价格计算。',
    req: '每天请求数',
    inp: '每次输入 token',
    cache: '其中命中缓存',
    out: '每次输出 token',
    add: '添加模型',
    remove: '移除',
    perDay: '每天',
    share: '复制链接',
    copied: '链接已复制',
    legend: ['输入', '缓存输入', '输出'],
    nil: '无价格',
    note: (fx) => `按各模型主价格（标准档、第一行）计算，不含批量、长上下文分段、地区价格和折扣。≈ 表示按欧洲央行 ${fx.date} 汇率换算。`,
    prices: '全部价格',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const css = readFileSync(join(ROOT, 'site', 'calc.css'), 'utf8');
const js = readFileSync(join(ROOT, 'site', 'calc.js'), 'utf8');
new Function(js)();
const core = globalThis.__calcCore;

function page(lang) {
  const t = STR[lang];
  const zh = lang === 'zh';
  const base = zh ? '../' : '';
  const url = SITE_URL + (zh ? 'zh/' : '');
  const strings = { ...t, note: undefined, title: undefined, desc: undefined, lede: undefined };
  const boot = JSON.stringify({ lang, data, t: strings }).replace(/</g, '\\u003c');
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: t.h1, description: t.desc, url, applicationCategory: 'FinanceApplication', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' } }).replace(/</g, '\\u003c');
  const field = (id, label, value) => `<label class="calc__f"><span>${esc(label)}</span><input id="${id}" type="number" inputmode="numeric" min="0" step="1" value="${value}"></label>`;
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(SITE_URL)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(SITE_URL)}zh/">
<meta name="color-scheme" content="light dark">
<style>${css}</style>
<script type="application/ld+json">${ld}</script>
</head>
<body>
<main class="calc wrap" id="cost">
<div class="calc__head">
<div><h1>${esc(t.h1)}</h1><p class="calc__lede">${esc(t.lede)}</p></div>
<div class="seg" role="group" aria-label="Currency"><button type="button" data-cur="USD" aria-pressed="${!zh}">USD</button><button type="button" data-cur="CNY" aria-pressed="${zh}">CNY</button></div>
</div>
<div class="calc__grid">
<div class="calc__in">
${field('f-r', t.req, 1000)}
${field('f-i', t.inp, 2000)}
${field('f-c', t.cache, 0)}
${field('f-o', t.out, 500)}
<button type="button" class="calc__share" id="share"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6.5 9.5 9.5 6.5M7 4.5l1.2-1.2a2.6 2.6 0 0 1 3.7 3.7L10.7 8.2M9 11.5l-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7L5.3 7.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg><span aria-live="polite">${esc(t.share)}</span></button>
</div>
<div class="calc__out">
<ol class="calc__list" id="list" style="height:${core.defaults(lang, data).models.length * core.ROW_H}px">${core.listHtml(core.defaults(lang, data), data, t, lang, zh ? '../../' : '../')}</ol>
<div class="calc__foot">
<label class="calc__add"><span class="sr">${esc(t.add)}</span><input id="add" list="calc-models" placeholder="+ ${esc(t.add)}" autocomplete="off"></label>
<datalist id="calc-models"></datalist>
<p class="calc__legend">${t.legend.map((x, j) => `<span><i class="p${j}"></i>${esc(x)}</span>`).join('')}</p>
</div>
</div>
</div>
<p class="calc__note">${esc(t.note(ds.fx))} <a href="${base}../prices/${zh ? 'zh/' : ''}">${esc(t.prices)}</a></p>
</main>
<script type="application/json" id="boot">${boot}</script>
<script>${js}</script>
</body>
</html>
`;
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), page('en'));
writeFileSync(join(DIST, 'zh', 'index.html'), page('zh'));
console.log(`calc: ${models.length} models → calc/dist/`);
