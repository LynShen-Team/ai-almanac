// Build the dataset and the static site into dist/.
//   node scripts/build.mjs             uses data/fx.yaml for display conversion
//   node scripts/build.mjs --live-fx   fetches the latest ECB reference rates first (falls back to data/fx.yaml)
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { ROOT, loadAll, makeAjv } from './lib.mjs';
import { renderSite } from './render.mjs';

export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/plans/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';
const DIST = join(ROOT, 'dist');
const ECB_XML = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
export const DISPLAY = ['USD', 'CNY', 'EUR'];

// Display order: best-known first, then the rest alphabetically.
const VENDOR_ORDER = ['openai', 'anthropic', 'google', 'xai', 'mistral', 'perplexity', 'cursor', 'github', 'windsurf',
  'moonshot', 'bytedance', 'alibaba', 'zhipu', 'deepseek', 'minimax', 'stepfun'];
const rank = (id) => (VENDOR_ORDER.includes(id) ? VENDOR_ORDER.indexOf(id) : 999);

async function liveFx() {
  const res = await fetch(ECB_XML, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`ECB HTTP ${res.status}`);
  const xml = await res.text();
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const per_eur = {};
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g)) per_eur[m[1]] = Number(m[2]);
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
  const per_usd = { USD: 1, EUR: round(1 / per_eur.USD) };
  for (const [c, r] of Object.entries(per_eur)) if (c !== 'USD') per_usd[c] = round(r / per_eur.USD);
  return { date, source: file.source, source_url: file.source_url, base: 'USD', per_usd };
}

function round(x, digits = 6) {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function convert(row, fx) {
  const from = fx.per_usd[row.currency];
  if (!from) throw new Error(`no exchange rate for ${row.currency}; add it to data/fx.yaml`);
  const out = { fx_date: fx.date };
  for (const cur of DISPLAY) {
    if (cur === row.currency) continue;
    const rate = fx.per_usd[cur] / from;
    const c = (v) => (typeof v === 'number' ? round(v * rate, 2) : v);
    out[cur] = { rate: round(rate), monthly: c(row.monthly), annual: c(row.annual) };
  }
  return out;
}

const pickText = (t) => (t ? { en: t.en, zh: t.zh } : null);
const items = (list) => list.map((i) => ({ en: i.text.en, zh: i.text.zh, unverified: !!i.unverified, source: i.source ?? null }));

function normalize(vendors, fx) {
  const vendorList = [];
  const plans = [];
  for (const { vendor: v, products } of vendors) {
    vendorList.push({
      id: v.id,
      name: v.name,
      name_zh: v.name_zh,
      region: v.region,
      website: v.website,
      pages: v.pages.map((p) => p.url),
      products: products.map((p) => p.id),
    });
    for (const p of products) {
      for (const pl of p.plans) {
        const prices = pl.prices.map((r) => {
          const row = {
            region: r.region || 'global',
            currency: r.currency,
            monthly: r.monthly,
            annual: r.annual,
            per_seat: !!r.per_seat,
            tax: r.tax || 'unknown',
            note: pickText(r.note),
            source: r.source,
            verified: r.verified,
          };
          row.converted = convert(row, fx);
          return row;
        });
        // Main row: the global list price, else the first row.
        prices.sort((a, b) => (a.region === 'global' ? 0 : 1) - (b.region === 'global' ? 0 : 1));
        const main = prices[0];
        const usdMonthly = !main ? (pl.free ? 0 : null)
          : main.currency === 'USD' ? main.monthly : main.converted.USD?.monthly;
        const anyUnverified = pl.prices.some((r) => r.monthly === 'unverified' || r.annual === 'unverified') ||
          ['models', 'limits', 'features'].some((k) => pl[k].some((i) => i.unverified));
        plans.push({
          key: `${v.id}/${p.id}/${pl.id}`,
          vendor: v.id,
          vendor_name: v.name,
          vendor_name_zh: v.name_zh,
          vendor_region: v.region,
          product: p.id,
          product_name: p.name,
          product_name_zh: p.name_zh ?? p.name,
          product_url: p.url ?? v.website,
          category: p.category,
          plan: pl.id,
          plan_name: pl.name,
          plan_name_zh: pl.name_zh ?? pl.name,
          audience: pl.audience,
          free: !!pl.free,
          monthly_usd_equiv: typeof usdMonthly === 'number' ? usdMonthly : null,
          prices,
          models: items(pl.models),
          limits: items(pl.limits),
          features: items(pl.features),
          note: pickText(pl.note),
          product_note: pickText(p.note),
          quota: pl.quota ?? null,
          has_unverified: anyUnverified,
          sources: pl.sources,
          verified: pl.verified,
        });
      }
    }
  }
  return { vendorList, plans };
}

const CSV_COLUMNS = ['vendor', 'product', 'category', 'plan', 'plan_name', 'audience', 'free', 'region', 'currency',
  'monthly', 'annual', 'per_seat', 'tax', 'monthly_usd', 'annual_usd', 'monthly_cny', 'annual_cny', 'fx_date',
  'models', 'limits', 'features', 'unverified', 'price_note', 'source', 'verified'];

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(plans) {
  const lines = [CSV_COLUMNS.join(',')];
  const join = (list) => list.map((i) => i.en + (i.unverified ? ' [unverified]' : '')).join(' | ');
  for (const p of plans) {
    const rows = p.prices.length ? p.prices : [null];
    for (const r of rows) {
      const conv = (cur, f) => (!r ? null : r.currency === cur ? r[f] : r.converted[cur]?.[f]);
      const rec = {
        vendor: p.vendor, product: p.product, category: p.category, plan: p.plan, plan_name: p.plan_name,
        audience: p.audience, free: p.free, region: r?.region, currency: r?.currency, monthly: r?.monthly,
        annual: r?.annual, per_seat: r?.per_seat, tax: r?.tax,
        monthly_usd: conv('USD', 'monthly'), annual_usd: conv('USD', 'annual'),
        monthly_cny: conv('CNY', 'monthly'), annual_cny: conv('CNY', 'annual'), fx_date: r ? r.converted.fx_date : null,
        models: join(p.models), limits: join(p.limits), features: join(p.features), unverified: p.has_unverified,
        price_note: r?.note?.en, source: r?.source ?? p.sources[0], verified: r?.verified ?? p.verified,
      };
      lines.push(CSV_COLUMNS.map((c) => csvCell(rec[c])).join(','));
    }
  }
  return lines.join('\n') + '\n';
}

async function main() {
  const live = process.argv.includes('--live-fx');
  const { vendors, errors } = loadAll();
  if (errors.length) {
    for (const e of errors) console.error('✗ ' + e);
    console.error(`\n${errors.length} problem(s); nothing built.`);
    process.exit(1);
  }
  vendors.sort((a, b) => rank(a.vendor.id) - rank(b.vendor.id) || a.vendor.id.localeCompare(b.vendor.id));
  const fx = await loadFx(live);
  const { vendorList, plans } = normalize(vendors, fx);
  const dataset = {
    schema: SITE_URL.replace(/\/$/, '') + '/v1/plans.schema.json',
    version: 1,
    generated_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    license: 'CC-BY-4.0',
    homepage: SITE_URL,
    repository: REPO_URL,
    fx,
    vendors: vendorList,
    plans,
  };
  const validOut = makeAjv().compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'plans.schema.json'), 'utf8')));
  if (!validOut(dataset)) {
    for (const e of validOut.errors.slice(0, 50)) console.error(`✗ plans.json ${e.instancePath} ${e.message}`);
    process.exit(1);
  }

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(join(DIST, 'v1'), { recursive: true });
  writeFileSync(join(DIST, 'v1', 'plans.json'), JSON.stringify(dataset, null, 1) + '\n');
  writeFileSync(join(DIST, 'v1', 'plans.csv'), toCsv(plans));
  cpSync(join(ROOT, 'schema', 'plans.schema.json'), join(DIST, 'v1', 'plans.schema.json'));
  cpSync(join(ROOT, 'schema', 'vendor.schema.json'), join(DIST, 'v1', 'vendor.schema.json'));
  renderSite({ dataset, dist: DIST, siteUrl: SITE_URL, repoUrl: REPO_URL });
  console.log(`built: ${vendorList.length} vendors, ${plans.length} plans → dist/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
