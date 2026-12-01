// Build the dataset and the static site into dist/.
//   node scripts/build.mjs             uses data/fx.yaml for display conversion
//   node scripts/build.mjs --live-fx   fetches the latest ECB reference rates first (falls back to data/fx.yaml)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT, loadAll, PRICE_FIELDS, effectiveRows, utcToday } from './lib.mjs';
import { renderSite, providerRank } from './render.mjs';
import { validateExtras, buildExtras } from './extra/index.mjs';
import { buildRankings, validateRankings, SCHEMA_PATH as RANKINGS_SCHEMA, RANKINGS_ROOT } from '../../rankings/scripts/build.mjs';

export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/prices/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';
const DIST = join(ROOT, 'dist');
const ECB_XML = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';

async function liveFx() {
  const res = await fetch(ECB_XML, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`ECB HTTP ${res.status}`);
  const xml = await res.text();
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rate = (c) => Number(xml.match(new RegExp(`currency=['"]${c}['"]\\s+rate=['"]([0-9.]+)['"]`))?.[1]);
  const per_eur = { USD: rate('USD'), CNY: rate('CNY') };
  if (!date || !(per_eur.USD > 0) || !(per_eur.CNY > 0)) throw new Error('ECB response not understood');
  return { date, per_eur };
}

async function loadFx(live) {
  const file = YAML.parse(readFileSync(join(ROOT, 'data', 'fx.yaml'), 'utf8'), { schema: 'core' });
  let { date, per_eur } = file;
  if (live) {
    try {
      ({ date, per_eur } = await liveFx());
      console.log(`fx: ECB ${date}`);
    } catch (e) {
      console.warn(`::warning::Live FX failed (${e.message}); using data/fx.yaml from ${date}`);
    }
  }
  const usd = per_eur.USD;
  return {
    date,
    source: file.source,
    source_url: file.source_url,
    per_usd: { USD: 1, CNY: round(per_eur.CNY / usd, 6), EUR: round(1 / usd, 6) },
  };
}

function round(x, digits = 6) {
  if (x === null || x === undefined) return null;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function convertRow(row, fx) {
  const out = { fx_date: fx.date };
  for (const cur of ['USD', 'CNY', 'EUR']) {
    if (cur === row.currency) continue;
    const rate = fx.per_usd[cur] / fx.per_usd[row.currency];
    const c = { rate: round(rate, 6) };
    for (const f of PRICE_FIELDS) c[f] = row[f] === null ? null : round(row[f] * rate, 4);
    out[cur] = c;
  }
  return out;
}

const CAPS = ['tools', 'vision', 'reasoning', 'prompt_caching', 'structured_output'];

function normalize(providers, fx) {
  const models = [];
  const providerList = [];
  for (const { provider: p, models: list } of providers) {
    const kind = p.kind || 'maker';
    providerList.push({
      id: p.id,
      name: p.name,
      name_zh: p.name_zh ?? null,
      kind,
      region: p.region,
      website: p.website,
      pricing_pages: p.pricing_pages.map((x) => x.url),
      model_count: list.length,
    });
    for (const m of list) {
      const today = utcToday();
      const toRow = (r) => {
        const row = {
          tier: r.tier || 'standard',
          region: r.region ?? null,
          currency: r.currency,
        };
        for (const f of PRICE_FIELDS) row[f] = r[f] ?? null;
        row.cache_write_ttl = r.cache_write_ttl ?? null;
        row.cache_write_long_ttl = r.cache_write_long_ttl ?? null;
        row.when = r.when ?? null;
        row.note = r.note ?? null;
        row.source = r.source ?? m.sources.pricing;
        row.from = r.from ?? null;
        row.until = r.until ?? null;
        row.converted = convertRow(row, fx);
        return row;
      };
      const prices = effectiveRows(m.prices, today).map(toRow);
      const upcoming = m.prices.filter((r) => r.from && r.from > today).map(toRow);
      models.push({
        key: `${p.id}/${m.id}`,
        provider: p.id,
        ...(kind === 'maker' ? {} : { canonical: m.canonical }),
        id: m.id,
        name: m.name,
        family: m.family ?? null,
        aliases: m.aliases ?? [],
        status: m.status,
        context_window: m.context_window ?? null,
        max_output: m.max_output ?? null,
        release_date: m.release_date ?? null,
        knowledge: m.knowledge ?? null,
        modalities: m.modalities ?? null,
        open_weights: m.open_weights ?? null,
        capabilities: m.capabilities ? Object.fromEntries(CAPS.map((c) => [c, m.capabilities[c] ?? null])) : null,
        prices,
        upcoming,
        sources: { pricing: m.sources.pricing, specs: m.sources.specs ?? null },
        verified: m.verified,
        unverified: m.unverified ?? [],
        notes: m.notes ?? null,
      });
    }
  }
  return { models, providerList };
}

const CSV_COLUMNS = [
  'provider', 'model_id', 'model_name', 'aliases', 'status', 'tier', 'region', 'currency',
  ...PRICE_FIELDS, 'cache_write_ttl', 'cache_write_long_ttl',
  'input_tokens_gt', 'input_tokens_lte', 'output_tokens_gt', 'output_tokens_lte', 'mode', 'time',
  'context_window', 'max_output', 'tools', 'vision', 'reasoning', 'prompt_caching', 'structured_output',
  'from', 'until', 'note', 'source', 'verified',
];

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(models, columns = CSV_COLUMNS) {
  const lines = [columns.join(',')];
  for (const m of models) {
    for (const r of [...m.prices, ...m.upcoming]) {
      const w = r.when || {};
      const rec = {
        provider: m.provider,
        canonical: m.canonical,
        model_id: m.id,
        model_name: m.name,
        aliases: m.aliases.join('|'),
        status: m.status,
        tier: r.tier,
        region: r.region,
        currency: r.currency,
        ...Object.fromEntries(PRICE_FIELDS.map((f) => [f, r[f]])),
        cache_write_ttl: r.cache_write_ttl,
        cache_write_long_ttl: r.cache_write_long_ttl,
        input_tokens_gt: w.input_tokens_gt,
        input_tokens_lte: w.input_tokens_lte,
        output_tokens_gt: w.output_tokens_gt,
        output_tokens_lte: w.output_tokens_lte,
        mode: w.mode,
        time: w.time,
        context_window: m.context_window,
        max_output: m.max_output,
        ...(m.capabilities || {}),
        from: r.from,
        until: r.until,
        note: r.note,
        source: r.source,
        verified: m.verified,
      };
      lines.push(columns.map((c) => csvCell(rec[c])).join(','));
    }
  }
  return lines.join('\n') + '\n';
}

// Same shape as https://models.dev/api.json, so tools built on it can read this dataset. models.dev costs are USD
// per 1M tokens: rows published in another currency are converted with the ECB rate in models.json `fx`.
function toModelsDev(entries, providerList, makerIndex) {
  const out = {};
  const usdOf = (row, f) => (row[f] === null ? undefined : row.currency === 'USD' ? row[f] : row.converted.USD[f]);
  for (const p of providerList) out[p.id] = { id: p.id, name: p.name, doc: p.pricing_pages[0], models: {} };
  for (const e of entries) {
    const base = e.canonical ? makerIndex.get(e.canonical) : null;
    const pick = (k) => e[k] ?? base?.[k] ?? null;
    const caps = e.capabilities || base?.capabilities || {};
    const mods = pick('modalities');
    const row = e.prices[0];
    const m = {
      id: e.id,
      name: e.name,
      ...(pick('family') ? { family: pick('family') } : {}),
      attachment: !!mods && mods.input.some((x) => x !== 'text'),
      reasoning: caps.reasoning === true,
      tool_call: caps.tools === true,
      ...(caps.structured_output != null ? { structured_output: caps.structured_output } : {}),
      ...(pick('knowledge') ? { knowledge: pick('knowledge') } : {}),
      ...(pick('release_date') ? { release_date: pick('release_date') } : {}),
      last_updated: e.verified,
      ...(mods ? { modalities: mods } : {}),
      ...(pick('open_weights') != null ? { open_weights: pick('open_weights') } : {}),
      limit: { context: pick('context_window') ?? 0, output: pick('max_output') ?? 0 },
    };
    if (row && row.tier === 'standard' && !row.region) {
      const cost = {};
      for (const [k, f] of [['input', 'input'], ['output', 'output'], ['cache_read', 'cache_read'], ['cache_write', 'cache_write']]) {
        const v = usdOf(row, f);
        if (v !== undefined) cost[k] = v;
      }
      m.cost = cost;
    }
    if (e.canonical) m.canonical_model_id = e.canonical;
    out[e.provider].models[e.id] = m;
  }
  return out;
}

async function main() {
  const live = process.argv.includes('--live-fx');
  const { providers, platforms, openWeights, errors: dataErrors } = loadAll();
  const errors = [...dataErrors, ...validateExtras().errors];
  if (errors.length) {
    for (const e of errors) console.error('✗ ' + e);
    console.error(`\n${errors.length} problem(s); nothing built.`);
    process.exit(1);
  }
  providers.sort((a, b) => providerRank(a.provider.id) - providerRank(b.provider.id) || a.provider.id.localeCompare(b.provider.id));
  const fx = await loadFx(live);
  const { models, providerList } = normalize(providers, fx);
  platforms.sort((a, b) => a.provider.id.localeCompare(b.provider.id));
  const { models: offers, providerList: platformList } = normalize(platforms, fx);
  const dataset = {
    schema: 'https://loop.firmiana.si/prices/v1/models.schema.json',
    version: 1,
    generated_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    unit: 'per 1M tokens',
    license: 'CC-BY-4.0',
    homepage: SITE_URL,
    repository: REPO_URL,
    fx,
    providers: providerList,
    models,
  };

  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
  addFormats(ajv);
  const outSchema = JSON.parse(readFileSync(join(ROOT, 'schema', 'models.schema.json'), 'utf8'));
  const validOut = ajv.compile(outSchema);
  if (!validOut(dataset)) {
    for (const e of validOut.errors.slice(0, 50)) console.error(`✗ models.json ${e.instancePath} ${e.message}`);
    process.exit(1);
  }
  const offersSet = {
    schema: 'https://loop.firmiana.si/prices/v1/offers.schema.json',
    version: 1,
    generated_at: dataset.generated_at,
    unit: 'per 1M tokens',
    license: 'CC-BY-4.0',
    note: 'Reference prices published by cloud platforms and API routers for models made by other companies. The makers\' own prices are in models.json.',
    fx,
    platforms: platformList,
    offers,
    weights_only: openWeights.map((w) => ({
      key: w.key,
      name: w.name,
      family: w.family ?? null,
      license: w.license,
      context_window: w.context_window ?? null,
      release_date: w.release_date ?? null,
      source: w.source,
      verified: w.verified,
    })),
  };
  const validOffers = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'offers.schema.json'), 'utf8')));
  if (!validOffers(offersSet)) {
    for (const e of validOffers.errors.slice(0, 50)) console.error(`✗ offers.json ${e.instancePath} ${e.message}`);
    process.exit(1);
  }
  const makerIndex = new Map();
  for (const m of models) {
    makerIndex.set(m.key, m);
    for (const a of m.aliases) makerIndex.set(`${m.provider}/${a}`, m);
  }

  // Capability rankings (../rankings): leaderboard snapshots matched to these model keys, published next to
  // models.json as v1/rankings.json and validated against its schema.
  const { doc: rankings } = buildRankings(models, { generatedAt: dataset.generated_at });
  const rankErrors = validateRankings(rankings);
  if (rankErrors.length) {
    for (const e of rankErrors.slice(0, 50)) console.error(`✗ ${e}`);
    process.exit(1);
  }

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(join(DIST, 'v1'), { recursive: true });
  const rankingsJson = JSON.stringify(rankings, null, 1) + '\n';
  writeFileSync(join(DIST, 'v1', 'rankings.json'), rankingsJson);
  cpSync(RANKINGS_SCHEMA, join(DIST, 'v1', 'rankings.schema.json'));
  mkdirSync(join(RANKINGS_ROOT, 'v1'), { recursive: true });
  writeFileSync(join(RANKINGS_ROOT, 'v1', 'rankings.json'), rankingsJson);
  writeFileSync(join(DIST, 'v1', 'models.json'), JSON.stringify(dataset, null, 1) + '\n');
  writeFileSync(join(DIST, 'v1', 'models.csv'), toCsv(models));
  cpSync(join(ROOT, 'schema', 'models.schema.json'), join(DIST, 'v1', 'models.schema.json'));
  cpSync(join(ROOT, 'schema', 'provider.schema.json'), join(DIST, 'v1', 'provider.schema.json'));
  writeFileSync(join(DIST, 'v1', 'offers.json'), JSON.stringify(offersSet, null, 1) + '\n');
  writeFileSync(join(DIST, 'v1', 'offers.csv'), toCsv(offers, ['provider', 'canonical', ...CSV_COLUMNS.slice(1)]));
  cpSync(join(ROOT, 'schema', 'offers.schema.json'), join(DIST, 'v1', 'offers.schema.json'));
  writeFileSync(
    join(DIST, 'v1', 'models-dev.json'),
    JSON.stringify(toModelsDev([...models, ...offers], [...providerList, ...platformList], makerIndex)) + '\n',
  );
  // Price history (data/history.json, rebuilt from git history by scripts/history.mjs).
  const histFile = join(ROOT, 'data', 'history.json');
  let recent = [];
  if (existsSync(histFile)) {
    const history = { ...JSON.parse(readFileSync(histFile, 'utf8')), generated_at: dataset.generated_at };
    const validHist = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'history.schema.json'), 'utf8')));
    if (!validHist(history)) {
      for (const e of validHist.errors.slice(0, 50)) console.error(`✗ history.json ${e.instancePath} ${e.message}`);
      process.exit(1);
    }
    writeFileSync(join(DIST, 'v1', 'history.json'), JSON.stringify(history) + '\n');
    cpSync(join(ROOT, 'schema', 'history.schema.json'), join(DIST, 'v1', 'history.schema.json'));
    const hcols = ['model', 'date', 'field', 'currency', 'before', 'after', 'change_pct', 'basis', 'commit', 'source'];
    const cell = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    writeFileSync(join(DIST, 'v1', 'history.csv'), [hcols.join(','), ...history.changes.map((c) => hcols.map((k) => cell(c[k])).join(','))].join('\n') + '\n');
    recent = recentChanges(history, models);
  }
  await renderSite({ dataset, offers: offersSet, rankings, dist: DIST, siteUrl: SITE_URL, repoUrl: REPO_URL, recent });
  const extras = buildExtras({ ajv, fx, models, offersSet, openWeights, dist: DIST, siteUrl: SITE_URL, repoUrl: REPO_URL, generatedAt: dataset.generated_at, rank: providerRank });

  const rows = models.reduce((n, m) => n + m.prices.length, 0);
  console.log(`rankings: ${rankings.boards.map((b) => `${b.id} ${b.entries.length}`).join(', ')}; composites ${rankings.composites.map((c) => `${c.id} ${c.model_count}`).join(', ')}`);
  console.log(`built: ${providerList.length} makers, ${models.length} models, ${rows} price rows; ${platformList.length} platforms, ${offers.length} offers; ${extras} → dist/`);
}

// The latest price changes of current models, one entry per model and day, for the "recent changes" list.
function recentChanges(history, models) {
  const current = new Map(models.map((m) => [m.key, m]));
  const groups = new Map();
  for (const c of history.changes) {
    const m = current.get(c.model);
    if (!m) continue;
    const k = `${c.model}|${c.date}`;
    if (!groups.has(k)) groups.set(k, { key: c.model, provider: m.provider, name: m.name, date: c.date, currency: c.currency, basis: c.basis, source: c.source, fields: {} });
    groups.get(k).fields[c.field] = { before: c.before, after: c.after, pct: c.change_pct };
  }
  return [...groups.values()].slice(0, 12);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
