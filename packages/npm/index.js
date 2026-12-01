// Lookups over the AI Almanac data. Prices are per 1M tokens, in the currency each provider publishes.
import modelsData from './data/models.json' with { type: 'json' };
import plansData from './data/plans.json' with { type: 'json' };
import metaData from './data/meta.json' with { type: 'json' };

export const meta = metaData;
export const providers = modelsData.providers;

const CURRENT = new Set(['active', 'preview']);
const norm = (s) => String(s).trim().toLowerCase();

const index = new Map();
for (const m of modelsData.models) {
  for (const k of [m.key, m.id, ...m.aliases, ...m.aliases.map((a) => `${m.provider}/${a}`)]) {
    const n = norm(k);
    if (!index.has(n)) index.set(n, m);
  }
}

/** All models, optionally filtered. Legacy and deprecated models are left out unless `all` is true. */
export function models({ provider, capability, all = false } = {}) {
  return modelsData.models.filter(
    (m) =>
      (all || CURRENT.has(m.status)) &&
      (!provider || m.provider === provider) &&
      (!capability || (m.capabilities && m.capabilities[capability] === true)),
  );
}

/** One model by key ("anthropic/claude-opus-5-5"), id or alias, case-insensitive. Undefined if not found. */
export function model(name) {
  return index.get(norm(name));
}

/** Convert an amount between USD, CNY and EUR with the ECB rate in meta.fx. */
export function convert(amount, from, to) {
  if (amount === null || amount === undefined || from === to) return amount;
  const r = meta.fx.per_usd;
  if (!r[from] || !r[to]) throw new Error(`no rate for ${from} → ${to}`);
  return (amount / r[from]) * r[to];
}

const FIELDS = ['input', 'output', 'cache_read', 'cache_write', 'cache_write_long', 'cache_storage_per_hour'];

/**
 * The price row of a model. Default: its main price (standard tier, no region, first row).
 * `tier` picks another tier ("batch", "flex", …); `region` a regional row; `currency` converts the amounts.
 */
export function price(name, { tier = 'standard', region = null, currency } = {}) {
  const m = typeof name === 'string' ? model(name) : name;
  if (!m) return undefined;
  const row = m.prices.find((r) => r.tier === tier && (r.region ?? null) === region) || (tier === 'standard' && !region ? m.prices[0] : undefined);
  if (!row) return undefined;
  if (!currency || currency === row.currency) return { ...row };
  const out = { ...row, currency, original_currency: row.currency };
  for (const f of FIELDS) out[f] = row[f] === null ? null : round(convert(row[f], row.currency, currency));
  return out;
}

const round = (x) => Math.round(x * 1e6) / 1e6;

/**
 * Cost of a token volume on one model. Counts are tokens; cacheRead and cacheWrite are counted at their own
 * prices (pass input tokens without the cached part). Returns undefined if the model or a needed price is missing.
 */
export function cost(name, { input = 0, output = 0, cacheRead = 0, cacheWrite = 0 } = {}, opts = {}) {
  const p = price(name, opts);
  if (!p) return undefined;
  const part = (n, f) => {
    if (!n) return 0;
    if (p[f] === null || p[f] === undefined) return f === 'cache_read' || f === 'cache_write' ? (n * (p.input ?? NaN)) / 1e6 : NaN;
    return (n * p[f]) / 1e6;
  };
  const parts = { input: part(input, 'input'), output: part(output, 'output'), cacheRead: part(cacheRead, 'cache_read'), cacheWrite: part(cacheWrite, 'cache_write') };
  const total = parts.input + parts.output + parts.cacheRead + parts.cacheWrite;
  if (Number.isNaN(total)) return undefined;
  return { total: round(total), ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round(v)])), currency: p.currency };
}

/**
 * Cheapest current models by blended price (3 parts input, 1 part output) or by "input" / "output", all in one
 * currency (default USD).
 */
export function cheapest({ by = 'blended', currency = 'USD', provider, capability, limit = 10 } = {}) {
  const score = (m) => {
    const p = price(m, { currency });
    if (!p || p.input === null || p.output === null) return null;
    return by === 'input' ? p.input : by === 'output' ? p.output : (3 * p.input + p.output) / 4;
  };
  return models({ provider, capability })
    .map((m) => ({ model: m, value: score(m) }))
    .filter((x) => x.value !== null)
    .sort((a, b) => a.value - b.value)
    .slice(0, limit)
    .map((x) => ({ key: x.model.key, name: x.model.name, value: round(x.value), currency }));
}

export const vendors = plansData.vendors;

/** Subscription plans, optionally filtered by vendor ("openai"), product ("chatgpt") or audience ("individual"). */
export function plans({ vendor, product, audience } = {}) {
  return plansData.plans.filter((p) => (!vendor || p.vendor === vendor) && (!product || p.product === product) && (!audience || p.audience === audience));
}

/** One plan by key, e.g. "openai/chatgpt/plus". */
export function plan(key) {
  return plansData.plans.find((p) => p.key === norm(key));
}
