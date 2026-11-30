// Number, token and price formatting, and the data helpers the page shares between build and browser.
import { STR, t } from './strings.js';

export const SYMBOL = { USD: '$', CNY: '¥', EUR: '€' };
export const PRICE_COLS = ['input', 'output', 'cache_write', 'cache_read'];
export const CAPS = ['tools', 'vision', 'reasoning', 'prompt_caching'];
export const PROVIDER_ORDER = [
  'anthropic', 'openai', 'google', 'xai', 'mistral',
  'deepseek', 'alibaba', 'bytedance', 'zhipu', 'moonshot', 'minimax', 'stepfun',
  'cohere', 'amazon', 'meta', 'ai21', 'perplexity', 'upstage', 'reka', 'liquid', 'inception',
  'tencent', 'baidu', 'xiaomi', 'meituan', 'ant', 'iflytek', 'sensetime', 'baichuan',
];

export function providerRank(id) {
  const i = PROVIDER_ORDER.indexOf(id);
  return i === -1 ? PROVIDER_ORDER.length : i;
}

// Providers in display order, models grouped by provider in file order.
export function prepare(dataset) {
  const providers = [...dataset.providers].sort((a, b) => providerRank(a.id) - providerRank(b.id) || a.id.localeCompare(b.id));
  const order = new Map(providers.map((p, i) => [p.id, i]));
  const models = dataset.models
    .map((m, i) => [m, i])
    .sort((a, b) => order.get(a[0].provider) - order.get(b[0].provider) || a[1] - b[1])
    .map(([m]) => m);
  return { providers, models, fx: dataset.fx, generatedAt: dataset.generated_at };
}

export function visibleByDefault(m) {
  return m.status === 'active' || m.status === 'preview';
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
  if (n >= 1e9 && n % 1e9 === 0) return n / 1e9 + 'B';
  if (n >= 1000000) {
    if (n % 1048576 === 0) return n / 1048576 + 'M';
    return trim((n / 1000000).toFixed(2)) + 'M';
  }
  if (n % 1000 === 0) return n / 1000 + 'K';
  if (n % 1024 === 0) return n / 1024 + 'K';
  return n.toLocaleString('en-US');
}

export function fmtMoney(v, cur) {
  const digits = v < 10 ? 2 : 0;
  return SYMBOL[cur] + v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function priceValue(row, field, cur) {
  if (!row || row[field] === null || row[field] === undefined) return null;
  if (cur === 'orig' || cur === row.currency) return { v: row[field], c: row.currency, conv: false };
  const c = row.converted[cur];
  return c ? { v: c[field], c: cur, conv: true } : null;
}

export function priceText(p) {
  return `${p.conv ? '≈' : ''}${SYMBOL[p.c]}${fmtNum(p.v, p.conv)}`;
}

export function usd(row, field) {
  if (!row || row[field] === null) return null;
  return row.currency === 'USD' ? row[field] : row.converted.USD[field];
}

export function mainRow(m) {
  const r = m.prices[0];
  return r && r.tier === 'standard' && !r.region ? r : null;
}

export function bandText(w, lang) {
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

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function providerName(p, lang) {
  return lang === 'zh' && p.name_zh ? p.name_zh : p.name;
}

export function searchHay(m) {
  return [m.name, m.id, m.provider, ...m.aliases].join(' ').toLowerCase();
}

export function matchesQuery(m, q) {
  if (!q) return true;
  const hay = searchHay(m);
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
