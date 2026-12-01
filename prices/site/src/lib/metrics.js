// What the charts plot. Every number comes from models.json (and, for the platform board, offers.json at build time).
import { mainRow, SYMBOL } from './format.js';

export const METRICS = ['blended', 'input', 'output'];

// Flagship models shown in the first chart; a key that leaves the data is skipped.
export const FLAGSHIPS = [
  'anthropic/claude-opus-5-5',
  'anthropic/claude-sonnet-5-5',
  'anthropic/claude-haiku-5-5',
  'openai/gpt-6.2-astra',
  'openai/gpt-6.2-sol',
  'google/gemini-4-neon',
  'google/gemini-3.8-flash',
  'xai/grok-4.7',
  'mistral/mistral-large-4-0',
  'meta/muse-spark-1.3',
  'deepseek/deepseek-v4-pro',
  'deepseek/deepseek-flash',
  'alibaba/qwen4-max',
  'bytedance/doubao-seed-2-1-pro-260915',
  'zhipu/glm-5.3',
  'moonshot/kimi-k3.1-pro',
  'minimax/MiniMax-M3',
  'xiaomi/mimo-v2.6-pro',
  'tencent/hy4',
];

export function isCurrent(m) {
  return m.status === 'active' || m.status === 'preview';
}

// One price field of the main row in the wanted currency: { v, conv } or null.
export function field(row, f, cur) {
  if (!row || row[f] === null || row[f] === undefined) return null;
  if (row.currency === cur) return { v: row[f], conv: false };
  const c = row.converted?.[cur];
  return c && c[f] !== null && c[f] !== undefined ? { v: c[f], conv: true } : null;
}

// Blended price: 3 parts input to 1 part output, per 1M tokens.
export function priceOf(m, metric, cur) {
  const r = mainRow(m);
  const a = field(r, 'input', cur);
  const b = field(r, 'output', cur);
  if (metric === 'input') return a ? { v: a.v, conv: a.conv, a: a.v, b: 0 } : null;
  if (metric === 'output') return b ? { v: b.v, conv: b.conv, a: 0, b: b.v } : null;
  if (!a || !b) return null;
  return { v: (3 * a.v + b.v) / 4, conv: a.conv || b.conv, a: (3 * a.v) / 4, b: b.v / 4 };
}

export function money(v, cur, conv = false) {
  const digits = v === 0 ? 0 : v < 0.1 ? 3 : v < 10 ? 2 : v < 100 ? 1 : 0;
  const s = v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
  return `${conv ? '≈' : ''}${SYMBOL[cur]}${s}`;
}

export function flagships(models) {
  const byKey = new Map(models.map((m) => [m.key, m]));
  return FLAGSHIPS.map((k) => byKey.get(k)).filter((m) => m && mainRow(m));
}

// Clean axis ticks for a linear scale from 0 to max.
export function ticks(max, n = 4) {
  if (!(max > 0)) return [0];
  const raw = max / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw);
  const out = [];
  for (let v = 0; v <= max + step * 0.001; v += step) out.push(Number(v.toFixed(6)));
  if (out[out.length - 1] < max) out.push(Number((out[out.length - 1] + step).toFixed(6)));
  return out;
}

// Leaderboards built from models.json alone.
export function boards(models) {
  const live = models.filter((m) => isCurrent(m) && mainRow(m));
  const cheapest = (pred) =>
    live
      .filter(pred)
      .map((m) => ({ m, p: priceOf(m, 'blended', 'USD') }))
      .filter((x) => x.p)
      .sort((x, y) => x.p.v - y.p.v)
      .slice(0, 5)
      .map((x) => x.m.key);
  return {
    reasoning: cheapest((m) => m.capabilities.reasoning === true && m.capabilities.tools === true),
    vision: cheapest((m) => m.capabilities.vision === true),
    context: live
      .filter((m) => m.context_window)
      .sort((x, y) => y.context_window - x.context_window || (priceOf(x, 'blended', 'USD')?.v ?? 1e9) - (priceOf(y, 'blended', 'USD')?.v ?? 1e9))
      .slice(0, 5)
      .map((m) => m.key),
  };
}

// Official price against the lowest platform reference price (offers.json), computed at build time.
export function platformBoard(models, offersSet, n = 5) {
  if (!offersSet) return [];
  const names = Object.fromEntries(offersSet.platforms.map((p) => [p.id, { en: p.name, zh: p.name_zh || p.name }]));
  const blend = (r) => {
    const a = field(r, 'input', 'USD');
    const b = field(r, 'output', 'USD');
    return a && b ? (3 * a.v + b.v) / 4 : null;
  };
  const rows = [];
  for (const m of models) {
    if (!isCurrent(m)) continue;
    const official = blend(mainRow(m));
    if (!official) continue;
    const keys = new Set([m.key, ...m.aliases.map((a) => `${m.provider}/${a}`)]);
    const offers = offersSet.offers
      .filter((o) => keys.has(o.canonical) && o.prices[0] && !o.prices[0].region)
      .map((o) => ({ id: o.provider, v: blend(o.prices[0]) }))
      .filter((o) => o.v)
      .sort((a, b) => a.v - b.v);
    if (!offers.length || offers[0].v >= official) continue;
    rows.push({ key: m.key, official, platform: offers[0].id, platformName: names[offers[0].id], best: offers[0].v, count: offers.length });
  }
  return rows.sort((a, b) => a.best / a.official - b.best / b.official).slice(0, n);
}

// Log scale helper for the scatter plot.
export function logScale(lo, hi, a, b) {
  const l0 = Math.log10(lo);
  const l1 = Math.log10(hi);
  return (v) => a + ((Math.log10(v) - l0) / (l1 - l0)) * (b - a);
}

// The part of rankings.json the page needs (composites, with each input board's own score and rank), computed at
// build time and handed to the browser in the page itself.
export function capabilityView(rankings) {
  if (!rankings) return null;
  const boards = Object.fromEntries(
    rankings.boards.map((b) => [b.id, { source: b.source, title: b.title, url: b.url, published: b.published, rank: Object.fromEntries(b.entries.map((e) => [e.key, e.source_rank])) }]),
  );
  return {
    sources: rankings.sources.map((s) => ({
      id: s.id,
      name: s.name,
      name_zh: s.name_zh,
      url: s.url,
      license: s.license,
      published: rankings.boards.filter((b) => b.source === s.id).map((b) => b.published).sort().pop(),
    })),
    boards: Object.fromEntries(Object.entries(boards).map(([id, b]) => [id, { source: b.source, title: b.title, url: b.url, published: b.published }])),
    composites: Object.fromEntries(
      rankings.composites.map((c) => [
        c.id,
        {
          title: c.title,
          inputs: c.inputs,
          count: c.model_count,
          entries: c.entries.map((e) => ({
            key: e.key,
            score: e.score,
            parts: Object.fromEntries(c.inputs.map((i) => [i, { score: e.parts[i].score, rank: boards[i].rank[e.key] }])),
          })),
        },
      ]),
    ),
  };
}

// Pareto frontier: points no other point beats on both price (lower) and score (higher). Sorted cheapest first.
export function frontier(points) {
  const sorted = [...points].sort((a, b) => a.price - b.price || b.score - a.score);
  const out = [];
  let best = -Infinity;
  for (const p of sorted) {
    if (p.score > best) {
      out.push(p);
      best = p.score;
    }
  }
  return out;
}
