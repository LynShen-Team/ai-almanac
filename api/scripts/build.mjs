// Build the open API (static JSON under /api/v1/), the feeds, the OpenAPI description and the docs pages.
// Runs last: it re-exports what the other sections built into the site dist/.
//   node api/scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ENDPOINTS, FEEDS } from './endpoints.mjs';
import { atom, rss, jsonFeed } from './feeds.mjs';
import { openapi } from './openapi.mjs';
import { renderDocs } from './docs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..');
const SITE_DIST = process.env.AA_DIST || join(REPO, 'dist');
const DIST = join(ROOT, 'dist');
const V1 = join(DIST, 'v1');
const SITE = (process.env.BASE_URL || 'https://loop.firmiana.si/').replace(/\/?$/, '/');
const API = `${SITE}api/v1/`;
const S = (n) => `${API}schemas/${n}.schema.json`;
const fileId = (id) => id.replace(/[^A-Za-z0-9._-]/g, '_');
const read = (p) => (existsSync(join(SITE_DIST, p)) ? JSON.parse(readFileSync(join(SITE_DIST, p), 'utf8')) : null);

const models = read('prices/v1/models.json');
const offers = read('prices/v1/offers.json');
const plans = read('plans/v1/plans.json');
const status = read('status/v1/incidents.json');
const news = read('news/v1/news.json');
const changes = read('news/v1/changes.json');
const events = read('news/v1/events.json');
const sources = read('news/v1/sources.json');
if (!models || !status || !news) {
  console.error('api: prices, status and news must be built first');
  process.exit(1);
}
const generated_at = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const env = (name, extra) => ({ schema: S(name), version: 1, generated_at, license: 'CC-BY-4.0', ...extra });

// ------------------------------------------------------------------ validation
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, strictTypes: false });
addFormats(ajv);
for (const f of ['prices/schema/models.schema.json', 'prices/schema/offers.schema.json', 'status/schema/incidents.schema.json', 'plans/schema/plans.schema.json', 'news/schema/news.schema.json', 'news/schema/events.schema.json', 'news/schema/events-source.schema.json', 'news/schema/sources.schema.json'])
  ajv.addSchema(JSON.parse(readFileSync(join(REPO, f), 'utf8')));
const apiSchemas = readdirSync(join(ROOT, 'schema'));
for (const f of apiSchemas) ajv.addSchema(JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8')));
let written = 0;
function put(rel, data, schemaId) {
  if (schemaId) {
    const v = ajv.getSchema(schemaId);
    if (!v(data)) {
      for (const e of v.errors.slice(0, 15)) console.error(`✗ api/v1/${rel} ${e.instancePath} ${e.message}`);
      process.exit(1);
    }
  }
  const p = join(V1, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data) + '\n');
  written++;
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(V1, { recursive: true });

// ------------------------------------------------------------------ models and providers
const region = new Map(models.providers.map((p) => [p.id, p.region]));
const offersFor = new Map();
const byAlias = new Map();
for (const m of models.models) {
  byAlias.set(m.key, m.key);
  for (const a of m.aliases) byAlias.set(`${m.provider}/${a}`, m.key);
}
for (const o of offers?.offers || []) {
  const k = byAlias.get(o.canonical);
  if (!k) continue;
  if (!offersFor.has(k)) offersFor.set(k, []);
  offersFor.get(k).push(o);
}
const changesFor = (pred) => (changes?.items || []).filter(pred).slice(0, 20);
const modelUrl = (m) => `${API}models/${m.provider}/${fileId(m.id)}.json`;
const compact = (m) => {
  const r = m.prices[0];
  const main = r && r.tier === 'standard' && !r.region ? r : null;
  return {
    key: m.key,
    provider: m.provider,
    id: m.id,
    name: m.name,
    family: m.family,
    status: m.status,
    region: region.get(m.provider),
    release_date: m.release_date,
    context_window: m.context_window,
    max_output: m.max_output,
    open_weights: m.open_weights,
    modalities: m.modalities,
    capabilities: m.capabilities,
    price: main
      ? {
          currency: main.currency,
          input: main.input,
          output: main.output,
          cache_read: main.cache_read,
          cache_write: main.cache_write,
          usd: main.currency === 'USD' ? null : { input: main.converted.USD?.input ?? null, output: main.converted.USD?.output ?? null, fx_date: main.converted.fx_date },
        }
      : null,
    upcoming: m.upcoming.length > 0,
    offers: offersFor.get(m.key)?.length || 0,
    verified: m.verified,
    url: modelUrl(m),
  };
};
const all = models.models.map(compact);
const list = (filter, ms) => env('models', { unit: 'per 1M tokens', filter, count: ms.length, models: ms });
put('models.json', list(null, all), S('models'));
for (const cap of ['vision', 'tools', 'reasoning', 'prompt_caching', 'structured_output'])
  put(`models/by-capability/${cap}.json`, list({ capability: cap }, all.filter((m) => m.capabilities?.[cap] === true)), S('models'));
for (const reg of ['intl', 'cn']) put(`models/by-region/${reg}.json`, list({ region: reg }, all.filter((m) => m.region === reg)), S('models'));
put('models/open-weights.json', list({ open_weights: true }, all.filter((m) => m.open_weights === true)), S('models'));
const seenFiles = new Set();
for (const m of models.models) {
  const rel = `models/${m.provider}/${fileId(m.id)}.json`;
  if (seenFiles.has(rel)) throw new Error(`two models map to ${rel}`);
  seenFiles.add(rel);
  put(rel, env('model', { unit: 'per 1M tokens', fx: models.fx, model: m, offers: offersFor.get(m.key) || [], changes: changesFor((i) => i.metrics?.model === m.key || i.metrics?.in_dataset === m.key) }), S('model'));
}

// ------------------------------------------------------------------ status
const DAY = 864e5;
const statusEntry = (p) => {
  const open = status.incidents.filter((i) => i.provider === p.id && i.ongoing && i.severity !== 'none');
  const worst = Math.max(0, ...open.filter((i) => i.api).map((i) => ({ minor: 1, unknown: 1, major: 2, critical: 3 })[i.severity] || 0));
  const span = (days) => {
    const d = p.daily.slice(-days);
    if (!d.length || d.every((x) => x.availability === null)) return { days, availability: null, incidents: null, incident_minutes: null };
    const mins = d.reduce((s, x) => s + (x.incident_minutes || 0), 0);
    const total = d.filter((x) => x.availability !== null).length * 1440;
    return { days, availability: total ? Math.round((1 - mins / total) * 1e6) / 1e6 : null, incidents: d.reduce((s, x) => s + (x.incidents || 0), 0), incident_minutes: Math.round(mins * 10) / 10 };
  };
  return {
    id: p.id,
    name: p.name,
    region: p.region,
    status_page: p.status_page,
    state: !p.status_page ? 'no_status_page' : p.fetch_ok === false ? 'unknown' : worst >= 2 ? 'outage' : worst === 1 ? 'degraded' : 'ok',
    last_checked: p.last_checked ?? status.generated_at,
    open_incidents: open,
    uptime: p.status_page ? [span(7), span(30), span(90)] : [],
    url: `${API}status/${p.id}.json`,
  };
};
const statusList = status.providers.map(statusEntry);
put('status.json', env('status', { live: `${API}status/live.json`, providers: statusList }), S('status'));
for (const [i, p] of status.providers.entries()) {
  put(`status/${p.id}.json`, env('status-provider', { provider: statusList[i], daily: p.daily, monthly: p.monthly, incidents: status.incidents.filter((x) => x.provider === p.id) }), S('status-provider'));
}
const since30 = Date.parse(status.generated_at) - 30 * DAY;
put('incidents/recent.json', env('incidents', { days: 30, incidents: status.incidents.filter((i) => Date.parse(i.started_at) >= since30 || i.ongoing) }), S('incidents'));

// Providers: makers, joined with their status entry (status ids match maker ids where both exist).
const stById = new Map(statusList.map((s) => [s.id, s]));
const provs = models.providers.map((p) => {
  const st = stById.get(p.id);
  return {
    id: p.id,
    name: p.name,
    name_zh: p.name_zh,
    region: p.region,
    website: p.website,
    pricing_pages: p.pricing_pages,
    model_count: p.model_count,
    status_page: st?.status_page ?? null,
    status: st && st.state !== 'no_status_page' ? st.state : null,
    url: `${API}providers/${p.id}.json`,
  };
});
put('providers.json', env('providers', { providers: provs }), S('providers'));
for (const p of provs) {
  const st = stById.get(p.id);
  put(`providers/${p.id}.json`, env('provider', { provider: p, models: all.filter((m) => m.provider === p.id), status: st && st.state !== 'no_status_page' ? st : null, changes: changesFor((i) => i.provider === p.id) }), S('provider'));
}

// ------------------------------------------------------------------ changes, news, events, plans, sources
const NEWS_SCHEMA = 'https://loop.firmiana.si/news/v1/news.schema.json';
put('changes.json', changes, NEWS_SCHEMA);
put('news.json', news, NEWS_SCHEMA);
const slice = (doc, items, description) => ({ ...doc, description, items });
const months = new Map();
for (const i of changes.items) {
  const m = i.published_at.slice(0, 7);
  if (!months.has(m)) months.set(m, []);
  months.get(m).push(i);
}
for (const [m, items] of months) put(`changes/${m}.json`, slice(changes, items, `Changes in ${m} (UTC), newest first.`), NEWS_SCHEMA);
const typesOf = (items) => [...new Set(items.map((i) => i.type))];
for (const t of typesOf(changes.items)) put(`changes/type/${t}.json`, slice(changes, changes.items.filter((i) => i.type === t), `Changes of type ${t}, newest first.`), NEWS_SCHEMA);
for (const t of typesOf(news.items)) put(`news/type/${t}.json`, slice(news, news.items.filter((i) => i.type === t), `News items of type ${t}, newest first.`), NEWS_SCHEMA);
put('events.json', events, 'https://loop.firmiana.si/news/v1/events.schema.json');
copyFileSync(join(SITE_DIST, 'news/v1/events.ics'), join(V1, 'events.ics'));
put('sources.json', sources, 'https://loop.firmiana.si/news/v1/sources.schema.json');
if (plans) {
  put('plans.json', env('plans', {
    plans: plans.plans.map((p) => ({
      key: p.key, vendor: p.vendor, vendor_name: p.vendor_name, product: p.product, product_name: p.product_name, plan: p.plan, plan_name: p.plan_name, plan_name_zh: p.plan_name_zh,
      category: p.category, audience: p.audience, free: p.free, currency: p.prices[0]?.currency ?? null, monthly: p.prices[0]?.monthly ?? null, annual: p.prices[0]?.annual ?? null,
      monthly_usd_equiv: p.monthly_usd_equiv, source: p.prices[0]?.source ?? p.sources?.[0] ?? null, verified: p.verified,
    })),
  }), S('plans'));
}
// Rankings come from the rankings section when it is built.
const rankingsAt = ['rankings/v1/rankings.json', 'prices/v1/rankings.json'].find((p) => existsSync(join(SITE_DIST, p)));
const rankings = rankingsAt ? read(rankingsAt) : null;
const rankingsSchema = rankingsAt && existsSync(join(SITE_DIST, rankingsAt.replace('.json', '.schema.json'))) ? SITE + rankingsAt.replace('.json', '.schema.json') : null;
if (rankings) put('rankings.json', rankings, null);

// ------------------------------------------------------------------ feeds
const providerNames = Object.fromEntries([...models.providers.map((p) => [p.id, p.name]), ...status.providers.map((p) => [p.id, p.name])]);
let feeds = 0;
for (const [name, en, zh, pred] of FEEDS) {
  const items = news.items.filter(pred).slice(0, name === 'all' ? 150 : 80);
  for (const lang of ['en', 'zh']) {
    const pre = lang === 'zh' ? 'zh/' : '';
    put(`feeds/${pre}${name}.atom`, atom({ name, title: lang === 'zh' ? zh : en, items, lang, path: `feeds/${pre}${name}.atom`, api: API, site: SITE }));
    put(`feeds/${pre}${name}.rss`, rss({ name, title: lang === 'zh' ? zh : en, items, lang, path: `feeds/${pre}${name}.rss`, api: API, site: SITE }));
    put(`feeds/${pre}${name}.json`, jsonFeed({ name, title: lang === 'zh' ? zh : en, items, lang, path: `feeds/${pre}${name}.json`, api: API, site: SITE }));
    feeds += 3;
  }
}
const provIds = [...new Set(news.items.map((i) => i.provider).filter(Boolean))].sort();
for (const id of provIds) {
  const items = news.items.filter((i) => i.provider === id && i.status !== 'unconfirmed').slice(0, 80);
  for (const lang of ['en', 'zh']) {
    const pre = lang === 'zh' ? 'zh/' : '';
    put(`feeds/${pre}provider/${id}.atom`, atom({ name: `provider-${id}`, title: providerNames[id] || id, items, lang, path: `feeds/${pre}provider/${id}.atom`, api: API, site: SITE }));
    feeds++;
  }
}

// ------------------------------------------------------------------ index, OpenAPI, schemas, docs
const present = ENDPOINTS.filter((e) => !e.optional || rankings);
put('index.json', env('index', {
  docs: `${SITE}api/`,
  openapi: `${API}openapi.json`,
  endpoints: present.map((e) => ({
    path: '/' + e.path,
    url: SITE + (e.example || e.path),
    type: e.type || 'application/json',
    updated: e.updated[0],
    description: e.en,
    schema: e.schema ? schemaUrl(e.schema) : e.group === 'rankings' ? rankingsSchema : null,
  })),
}), S('index'));
put('openapi.json', openapi({ endpoints: ENDPOINTS, site: SITE, schemaUrl, feeds: FEEDS }));
mkdirSync(join(V1, 'schemas'), { recursive: true });
for (const f of apiSchemas) copyFileSync(join(ROOT, 'schema', f), join(V1, 'schemas', f));
mkdirSync(join(DIST, 'zh'), { recursive: true });
const docsData = { endpoints: ENDPOINTS, feeds: FEEDS, providers: provIds, sources, site: SITE, rankings: rankingsAt ? { path: rankingsAt, schema: rankingsSchema } : null, counts: { models: all.length, items: news.items.length } };
writeFileSync(join(DIST, 'index.html'), renderDocs(docsData, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderDocs(docsData, 'zh'));
console.log(`built: ${written} API files (${feeds} feeds), docs at api/ and api/zh/`);

function schemaUrl(name) {
  if (['news', 'events', 'sources'].includes(name)) return `${SITE}news/v1/${name}.schema.json`;
  return S(name);
}
