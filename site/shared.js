// Shared by the build (Node, pre-renders the table) and the browser (filters, sorts, re-renders).

export const STR = {
  en: {
    title: 'LLM API Prices',
    tagline: 'Official list prices from {p} providers, {m} models. Per 1M tokens, each with its source.',
    search: 'Search model or ID',
    allProviders: 'All providers',
    regionAll: 'All',
    regionIntl: 'International',
    regionCn: 'China',
    tools: 'Tools',
    vision: 'Vision',
    reasoning: 'Reasoning',
    prompt_caching: 'Caching',
    legacy: 'Include legacy',
    curOrig: 'Original',
    shown: '{n} of {t}',
    colModel: 'Model',
    colProvider: 'Provider',
    colInput: 'Input',
    colOutput: 'Output',
    colCacheWrite: 'Cache write',
    colCacheRead: 'Cache read',
    colContext: 'Context',
    colMaxOut: 'Max output',
    colFeatures: 'Features',
    colSource: 'Source',
    perM: 'per 1M tokens',
    official: 'Official',
    pending: 'Unverified',
    none: '—',
    more: 'more prices',
    aliases: 'Also called',
    allPrices: 'All prices',
    condition: 'Applies to',
    tier: 'Tier',
    region: 'Region',
    note: 'Note',
    cacheWriteLong: 'Longer cache write',
    cacheStorage: 'Cache storage / hour',
    specs: 'Specs',
    pricing: 'Pricing',
    checked: 'checked {d}',
    unverifiedFields: 'Not confirmed on an official page: {f}',
    tiers: { standard: 'Standard', batch: 'Batch', flex: 'Flex', priority: 'Priority', fast: 'Fast' },
    status: { preview: 'Preview', legacy: 'Legacy', deprecated: 'Deprecated' },
    modes: { thinking: 'thinking', 'non-thinking': 'non-thinking' },
    inTok: 'input',
    outTok: 'output',
    always: 'all requests',
    fromDate: 'from {d}',
    untilDate: 'until {d}',
    changes: 'Price changes {d}',
    empty: 'No model matches these filters.',
    fx: 'Converted amounts (≈) use the ECB reference rate of {d}: 1 USD = {r} CNY. For display only.',
    footnote: 'Prices are copied from each provider’s own pages. A daily job watches those pages for changes.',
    report: 'Report a wrong price',
    data: 'Data',
    license: 'Data CC BY 4.0 · Code MIT',
    other: '中文',
    otherHref: 'zh/',
  },
  zh: {
    title: '大模型官方 API 价格',
    tagline: '{p} 家厂商、{m} 个模型的官方价格，单位为每百万 token，每条附来源。',
    search: '搜索模型或 ID',
    allProviders: '全部厂商',
    regionAll: '全部',
    regionIntl: '海外',
    regionCn: '国内',
    tools: '工具',
    vision: '视觉',
    reasoning: '推理',
    prompt_caching: '缓存',
    legacy: '含旧模型',
    curOrig: '原币',
    shown: '{n} / {t}',
    colModel: '模型',
    colProvider: '厂商',
    colInput: '输入',
    colOutput: '输出',
    colCacheWrite: '缓存写入',
    colCacheRead: '缓存命中',
    colContext: '上下文',
    colMaxOut: '最大输出',
    colFeatures: '能力',
    colSource: '来源',
    perM: '每百万 token',
    official: '官网',
    pending: '待核实',
    none: '—',
    more: '还有其他价格',
    aliases: '别名',
    allPrices: '全部价格',
    condition: '适用',
    tier: '档位',
    region: '地区',
    note: '备注',
    cacheWriteLong: '长时缓存写入',
    cacheStorage: '缓存存储 / 小时',
    specs: '规格',
    pricing: '价格',
    checked: '{d} 核对',
    unverifiedFields: '官网上没找到：{f}',
    tiers: { standard: '标准', batch: '批处理', flex: '弹性', priority: '优先', fast: '快速' },
    status: { preview: '预览', legacy: '旧版', deprecated: '将下线' },
    modes: { thinking: '思考模式', 'non-thinking': '非思考模式' },
    inTok: '输入',
    outTok: '输出',
    always: '全部请求',
    fromDate: '{d} 起',
    untilDate: '至 {d}',
    changes: '{d} 调价',
    empty: '没有符合条件的模型。',
    fx: '带 ≈ 的是换算价，按欧洲央行 {d} 参考汇率：1 美元 = {r} 元，仅供参考。',
    footnote: '价格摘自各厂商官网，每天自动检查官网有没有变动。',
    report: '报告价格错误',
    data: '数据',
    license: '数据 CC BY 4.0 · 代码 MIT',
    other: 'English',
    otherHref: '../',
  },
};

export const SYMBOL = { USD: '$', CNY: '¥', EUR: '€' };
export const PRICE_COLS = ['input', 'output', 'cache_write', 'cache_read'];
const COL_LABEL = { input: 'colInput', output: 'colOutput', cache_write: 'colCacheWrite', cache_read: 'colCacheRead' };

export function t(lang, key, vars = {}) {
  const s = STR[lang][key] ?? STR.en[key] ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function trim(s) {
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

// Official numbers are shown as published; converted numbers are rounded for reading.
export function fmtNum(x, converted = false) {
  if (x === null || x === undefined) return '';
  if (!converted) return String(x);
  if (x === 0) return '0';
  if (x >= 1) return trim(x.toFixed(2));
  return trim(x.toPrecision(2));
}

export function fmtTokens(n) {
  if (!n) return '';
  if (n >= 1000000) {
    if (n % 1048576 === 0) return n / 1048576 + 'M';
    return trim((n / 1000000).toFixed(2)) + 'M';
  }
  if (n % 1000 === 0) return n / 1000 + 'K';
  if (n % 1024 === 0) return n / 1024 + 'K';
  return n.toLocaleString('en-US');
}

export function priceValue(row, field, cur) {
  if (!row || row[field] === null || row[field] === undefined) return null;
  if (cur === 'orig' || cur === row.currency) return { v: row[field], c: row.currency, conv: false };
  const c = row.converted[cur];
  return c ? { v: c[field], c: cur, conv: true } : null;
}

export function usd(row, field) {
  if (!row || row[field] === null) return null;
  return row.currency === 'USD' ? row[field] : row.converted.USD[field];
}

export function mainRow(m) {
  const r = m.prices[0];
  return r && r.tier === 'standard' && !r.region ? r : null;
}

function bandText(w, lang) {
  if (!w) return '';
  const parts = [];
  const span = (gt, lte, label) => {
    if (gt === undefined && lte === undefined) return;
    const a = gt !== undefined ? fmtTokens(gt) : null;
    const b = lte !== undefined ? fmtTokens(lte) : null;
    let s;
    if (a && b) s = `${a}–${b}`;
    else if (b) s = `≤${b}`;
    else s = `>${a}`;
    parts.push(`${label} ${s}`);
  };
  span(w.input_tokens_gt, w.input_tokens_lte, t(lang, 'inTok'));
  span(w.output_tokens_gt, w.output_tokens_lte, t(lang, 'outTok'));
  if (w.mode) parts.push(STR[lang].modes[w.mode]);
  if (w.time) parts.push(w.time);
  return parts.join(' · ');
}

function cell(row, field, m, cur, lang) {
  const p = priceValue(row, field, cur);
  if (!p) {
    if ((m.unverified || []).includes(field)) return `<span class="pending">${esc(t(lang, 'pending'))}</span>`;
    return `<span class="nil">${t(lang, 'none')}</span>`;
  }
  const txt = `${p.conv ? '≈' : ''}${SYMBOL[p.c]}${fmtNum(p.v, p.conv)}`;
  return p.conv ? `<span class="conv">${esc(txt)}</span>` : esc(txt);
}

function shortDate(d) {
  return d.slice(5);
}

function features(m, lang) {
  const out = [];
  for (const k of ['tools', 'vision', 'reasoning', 'prompt_caching']) {
    const v = m.capabilities[k];
    if (v === true) out.push(`<span class="feat">${esc(t(lang, k))}</span>`);
  }
  return out.join('');
}

function detail(m, providerName, cur, lang) {
  const S = STR[lang];
  const rows = [...m.prices, ...(m.upcoming || [])]
    .map((r) => {
      const dates = [r.from && r.from > m.verified ? t(lang, 'fromDate', { d: r.from }) : '', r.until ? t(lang, 'untilDate', { d: r.until }) : ''];
      const cond = [S.tiers[r.tier], r.region, bandText(r.when, lang), ...dates].filter(Boolean).join(' · ');
      const ttl = { cache_write: r.cache_write_ttl, cache_write_long: r.cache_write_long_ttl };
      const vals = ['input', 'output', 'cache_write', 'cache_write_long', 'cache_read', 'cache_storage_per_hour']
        .map((f) => `<td class="num">${cell(r, f, { unverified: [] }, cur, lang)}${ttl[f] && r[f] !== null ? `<span class="ttl">${esc(ttl[f])}</span>` : ''}</td>`)
        .join('');
      const note = r.note ? `<div class="rnote">${esc(r.note)}</div>` : '';
      return `<tr><td>${esc(cond)}${note}</td>${vals}<td><a href="${esc(r.source)}" rel="noopener" target="_blank">${esc(hostOf(r.source))}</a></td></tr>`;
    })
    .join('');
  const aliases = m.aliases.length
    ? `<p><span class="k">${esc(S.aliases)}</span> ${m.aliases.map((a) => `<code>${esc(a)}</code>`).join(' ')}</p>`
    : '';
  const specs = m.sources.specs
    ? ` · <a href="${esc(m.sources.specs)}" rel="noopener" target="_blank">${esc(S.specs)}</a>`
    : '';
  const unv = m.unverified.length
    ? `<p class="pending">${esc(t(lang, 'unverifiedFields', { f: m.unverified.join(', ') }))}</p>`
    : '';
  const notes = m.notes ? `<p>${esc(m.notes)}</p>` : '';
  return `<div class="dwrap">
${aliases}
<div class="dtable"><table>
<thead><tr><th>${esc(S.condition)}</th><th class="num">${esc(S.colInput)}</th><th class="num">${esc(S.colOutput)}</th><th class="num">${esc(S.colCacheWrite)}</th><th class="num">${esc(S.cacheWriteLong)}</th><th class="num">${esc(S.colCacheRead)}</th><th class="num">${esc(S.cacheStorage)}</th><th>${esc(S.colSource)}</th></tr></thead>
<tbody>${rows}</tbody></table></div>
${notes}${unv}
<p class="meta"><a href="${esc(m.sources.pricing)}" rel="noopener" target="_blank">${esc(S.pricing)}</a>${specs} · ${esc(t(lang, 'checked', { d: m.verified }))} · <code>${esc(m.key)}</code></p>
</div>`;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function renderRows(models, { providers, cur, lang, open = new Set() }) {
  const S = STR[lang];
  const names = Object.fromEntries(providers.map((p) => [p.id, lang === 'zh' && p.name_zh ? p.name_zh : p.name]));
  if (!models.length) return `<tr class="empty"><td colspan="10">${esc(S.empty)}</td></tr>`;
  return models
    .map((m) => {
      const r = mainRow(m);
      const next = (m.upcoming || []).map((u) => u.from).sort()[0];
      const badge = (S.status[m.status] ? `<span class="badge s-${m.status}">${esc(S.status[m.status])}</span>` : '') +
        (next ? `<span class="badge s-change">${esc(t(lang, 'changes', { d: shortDate(next) }))}</span>` : '');
      const band = r && r.when ? ` · ${esc(bandText(r.when, lang))}` : '';
      const isOpen = open.has(m.key);
      const prices = PRICE_COLS.map((f) => `<td class="num">${cell(r, f, m, cur, lang)}</td>`).join('');
      const ctx = m.context_window ? fmtTokens(m.context_window) : m.unverified.includes('context_window') ? `<span class="pending">${esc(S.pending)}</span>` : `<span class="nil">${S.none}</span>`;
      const mo = m.max_output ? fmtTokens(m.max_output) : m.unverified.includes('max_output') ? `<span class="pending">${esc(S.pending)}</span>` : `<span class="nil">${S.none}</span>`;
      const src = r ? r.source : m.sources.pricing;
      return `<tr class="m${isOpen ? ' open' : ''}" data-key="${esc(m.key)}" tabindex="0" aria-expanded="${isOpen}">
<th scope="row" class="name"><span class="nm">${esc(m.name)}</span>${badge}<span class="id">${esc(m.id)}${band}</span></th>
<td class="prov">${esc(names[m.provider] || m.provider)}</td>
${prices}
<td class="num">${ctx}</td>
<td class="num">${mo}</td>
<td class="feats">${features(m, lang)}</td>
<td class="src"><a href="${esc(src)}" rel="noopener" target="_blank" title="${esc(src)}">${esc(S.official)}</a><span class="date">${esc(t(lang, 'checked', { d: shortDate(m.verified) }))}</span></td>
</tr>
<tr class="d"${isOpen ? '' : ' hidden'}><td colspan="10">${isOpen ? detail(m, names[m.provider], cur, lang) : ''}</td></tr>`;
    })
    .join('\n');
}

export function renderDetail(m, providers, cur, lang) {
  const p = providers.find((x) => x.id === m.provider);
  return detail(m, p ? p.name : m.provider, cur, lang);
}

export function header(lang) {
  const S = STR[lang];
  const th = (key, label, cls = '') => `<th scope="col" class="${cls}" data-sort="${key}"><button type="button">${esc(label)}</button></th>`;
  return `<tr>${th('name', S.colModel)}${th('provider', S.colProvider)}${PRICE_COLS.map((f) => th(f, S[COL_LABEL[f]], 'num')).join('')}${th('context', S.colContext, 'num')}${th('max_output', S.colMaxOut, 'num')}<th scope="col">${esc(S.colFeatures)}</th>${th('verified', S.colSource)}</tr>`;
}
