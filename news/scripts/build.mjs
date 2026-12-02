// Build the Latest (news) section: the change log, news items, livestream schedule and the pages.
// Runs after prices, plans and status are built (reads their output from the site dist/).
//   node news/scripts/build.mjs [--record] [--now 2026-12-02T00:00:00Z]
//   --record   remember the new state (data/state.json) and append new items to data/changes.json;
//              without it, items not yet recorded are still published, dated at build time.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT, DATA, SITE, readJson, isoSec, stateText, stateFromBuild, diffStates, incidentItems, signalItems, releaseItems, eventItems, eventState, mergeItems, normalizeForeign, canon } from './lib.mjs';
import { renderNews } from './render.mjs';
import { toIcs } from './ics.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const record = args.includes('--record');
const NOW = opt('--now') ? Date.parse(opt('--now')) : Date.now();
const at = isoSec(NOW);
const SITE_DIST = process.env.AA_DIST || join(ROOT, '..', 'dist');
const DIST = join(ROOT, 'dist');
const SCHEMA_BASE = `${SITE}news/v1/`;

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const schemas = {};
for (const f of readdirSync(join(ROOT, 'schema'))) {
  const s = JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
  ajv.addSchema(s);
  schemas[f] = s.$id;
}
function check(file, data) {
  const v = ajv.getSchema(schemas[file]);
  if (!v(data)) {
    for (const e of v.errors.slice(0, 20)) console.error(`✗ ${file}: ${e.instancePath} ${e.message}`);
    process.exit(1);
  }
}

// ------------------------------------------------------------------ inputs
const built = {
  models: readJson(join(SITE_DIST, 'prices/v1/models.json')),
  offers: readJson(join(SITE_DIST, 'prices/v1/offers.json')),
  plans: readJson(join(SITE_DIST, 'plans/v1/plans.json')),
  status: readJson(join(SITE_DIST, 'status/v1/incidents.json')),
};
const cfg = JSON.parse(readFileSync(join(DATA, 'sources.json'), 'utf8'));
const events = YAML.parse(readFileSync(join(DATA, 'events.yaml'), 'utf8'), { schema: 'core' }) || [];
check('events-source.schema.json', events);
const releases = YAML.parse(readFileSync(join(DATA, 'releases.yaml'), 'utf8'), { schema: 'core' }) || [];
check('releases-source.schema.json', releases);
const signals = readJson(join(DATA, 'signals.json'), { version: 1, models: [], posts: [] });
check('signals.schema.json', signals);
const store = readJson(join(DATA, 'changes.json'), { schema: `${SCHEMA_BASE}news.schema.json`, version: 1, generated_at: at, license: 'CC-BY-4.0', description: 'Recorded change log (prices and plans), newest first.', items: [] });
check('news.schema.json', store);

// ------------------------------------------------------------------ change log (stateful)
const statePath = join(DATA, 'state.json');
const prev = readJson(statePath);
const cur = stateFromBuild(built);
let pending = [];
if (!prev) {
  console.log('news: no remembered state yet; this build becomes the baseline (no items)');
} else {
  // A section that failed to build must not look like everything was removed.
  for (const k of ['models', 'offers', 'plans']) if (!Object.keys(cur[k]).length) cur[k] = prev[k] || {};
  pending = diffStates(prev, cur, at);
}
const known = new Set(store.items.map((i) => i.id));
pending = pending.map((i) => (known.has(i.id) ? { ...i, id: `${i.id}:${at}` } : i));
if (record) {
  if (pending.length) {
    store.items = mergeItems(pending, store.items);
    store.generated_at = at;
    writeFileSync(join(DATA, 'changes.json'), JSON.stringify(store, null, 1) + '\n');
  }
  if (!prev || pending.length || JSON.stringify(prev) !== JSON.stringify(cur)) writeFileSync(statePath, stateText(cur));
  console.log(`news: recorded ${pending.length} new item(s)`);
} else if (pending.length) {
  console.log(`news: ${pending.length} item(s) not recorded yet (build with --record to keep them)`);
}

// ------------------------------------------------------------------ news items
const datasetIndex = new Map();
for (const m of built.models?.models || []) for (const n of [m.id, m.name, ...m.aliases]) datasetIndex.set(canon(n), m.key);
const status = statusSources();
const providers = cfg.providers;
// Display names for the maker filter on the Latest page: price-data providers and platforms, then the signal providers.
const pageProviders = { ...providers };
for (const x of [...(built.models?.providers || []), ...(built.offers?.platforms || [])]) pageProviders[x.id] = { name: x.name, name_zh: x.name_zh };
let sig = signalItems(signals, cfg.signals, providers, datasetIndex);
// A spotted model that is now in the dataset is shown once: the dataset item gets the signal's sources.
// New models by official release date come first, so they replace the dated-at-build 'added' item of the same id.
const changeItems = mergeItems(releaseItems(built.models, releases, NOW), pending, store.items);
const byModel = new Map(changeItems.filter((i) => i.type === 'new-model' && i.metrics?.model).map((i) => [i.metrics.model, i]));
sig = sig.filter((s) => {
  const k = s.metrics?.in_dataset;
  const d = k && byModel.get(k);
  if (!d) return true;
  d.links = [...d.links, ...s.links.filter((l) => !d.links.some((x) => x.url === l.url))];
  d.metrics = { ...d.metrics, first_spotted: s.published_at };
  return false;
});
const evItems = eventItems(events, NOW);
const foreign = [];
for (const d of existsSync(SITE_DIST) ? readdirSync(SITE_DIST) : []) {
  const f = join(SITE_DIST, d, 'v1', 'news-items.json');
  if (d !== 'news' && existsSync(f)) {
    const doc = JSON.parse(readFileSync(f, 'utf8'));
    for (const it of doc.items || []) foreign.push(normalizeForeign(it));
    console.log(`news: merged ${doc.items?.length || 0} item(s) from ${d}/v1/news-items.json`);
  }
}
const incidents = incidentItems(built.status);
const changes = mergeItems(changeItems, incidents, sig.filter((i) => i.type === 'new-model'));
const news = mergeItems(changes, sig, evItems, foreign);

const envelope = (name, items, extra = {}) => ({
  schema: `${SCHEMA_BASE}${name}.schema.json`,
  version: 1,
  generated_at: at,
  license: 'CC-BY-4.0',
  ...extra,
  items,
});
const changesDoc = envelope('news', changes, { description: 'Model, price, plan and major-incident changes, newest first.' });
const newsDoc = envelope('news', news, { description: 'Everything on the Latest page: changes, new-model signals, official posts, community items and events, newest first.' });
check('news.schema.json', changesDoc);
check('news.schema.json', newsDoc);

const evDoc = {
  schema: `${SCHEMA_BASE}events.schema.json`,
  version: 1,
  generated_at: at,
  license: 'CC-BY-4.0',
  events: [...events]
    .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1))
    .map((e) => ({
      id: e.id,
      provider: e.provider,
      host: e.host,
      host_zh: e.host_zh ?? null,
      kind: e.kind,
      title: e.title.en,
      title_zh: e.title.zh,
      starts_at: e.starts_at,
      ends_at: e.ends_at ?? null,
      date_only: !!e.date_only,
      timezone: e.timezone,
      location: e.location?.en ?? null,
      location_zh: e.location?.zh ?? null,
      state: eventState(e, NOW),
      source_url: e.source_url,
      watch_url: e.watch_url ?? null,
      replay_url: e.replay_url ?? null,
      embed: e.embed ?? null,
      checked: e.checked,
    })),
};
check('events.schema.json', evDoc);

// Sources and how often each is read: public, and read by the web server's live reader.
const sourcesDoc = {
  schema: `${SCHEMA_BASE}sources.schema.json`,
  version: 1,
  generated_at: at,
  license: 'CC-BY-4.0',
  user_agent: cfg.user_agent,
  providers: cfg.providers,
  signals: cfg.signals,
  status,
};
check('sources.schema.json', sourcesDoc);

// ------------------------------------------------------------------ files
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
const put = (p, d) => writeFileSync(join(DIST, 'v1', p), JSON.stringify(d) + '\n');
put('news.json', newsDoc);
put('changes.json', changesDoc);
put('events.json', evDoc);
put('sources.json', sourcesDoc);
writeFileSync(join(DIST, 'v1', 'events.ics'), toIcs(evDoc.events, at));
for (const f of ['news.schema.json', 'events.schema.json', 'events-source.schema.json', 'sources.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));
writeFileSync(join(DIST, 'index.html'), renderNews({ items: news, events: evDoc.events, generated_at: at, now: NOW, providers: pageProviders }, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderNews({ items: news, events: evDoc.events, generated_at: at, now: NOW, providers: pageProviders }, 'zh'));

const counts = news.reduce((m, i) => ((m[i.type] = (m[i.type] || 0) + 1), m), {});
console.log(`built: ${news.length} news items (${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}), ${changes.length} changes, ${evDoc.events.length} events`);

// Status sources for the live reader, from status/data/sources.yaml.
function statusSources() {
  const every = { statuspage: 60, incidentio: 60, gcp: 120, xai: 120, volcengine: 180, aliyun: 300, flashduty: 180 };
  const list = YAML.parse(readFileSync(join(ROOT, '..', 'status', 'data', 'sources.yaml'), 'utf8'));
  return list
    .filter((s) => s.status_page && s.adapter)
    .map((s) => ({
      id: s.id,
      name: s.name,
      status_page: s.status_page,
      adapter: s.adapter,
      host: s.host ?? null,
      api: s.api ?? null,
      keep: s.keep ?? null,
      feeds: s.feeds ?? null,
      every: every[s.adapter] ?? 120,
    }));
}
