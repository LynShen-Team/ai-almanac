// Read the current leaderboards listed in data/sources.yaml and store one snapshot per source in data/<source>.json.
// Usage: node rankings/scripts/fetch.mjs [--only lmarena,livebench] [--force]
//   --force   read again even when the publisher's data has not changed since the stored snapshot
// Polite by design: one request at a time per host with a pause between them, conditional requests (the stored
// ETag / Last-Modified / dataset revision), retries with backoff on 429 and 5xx (Retry-After honoured), and a
// source that fails keeps its stored snapshot. Only the publishers' data files are read, never their web pages.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const UA = 'ai-almanac-rankings/1 (+https://loop.firmiana.si/; daily open-data snapshot)';
const GAP_MS = 1200; // pause between two requests to the same host
const TRIES = 4;

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const force = args.includes('--force');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastHit = new Map();

// GET with a per-host pause, conditional headers and backoff. Returns { status, body, etag, lastModified }; 304 has
// no body.
async function get(url, { etag, lastModified, json = false } = {}) {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    const wait = (lastHit.get(host) || 0) + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    const headers = { 'user-agent': UA, accept: json ? 'application/json' : '*/*' };
    if (etag) headers['if-none-match'] = etag;
    if (lastModified) headers['if-modified-since'] = lastModified;
    let res;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    } catch (e) {
      if (attempt >= TRIES) throw new Error(`${url}: ${e.message}`);
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (res.status === 304) return { status: 304, etag, lastModified };
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= TRIES) throw new Error(`${url}: HTTP ${res.status}`);
      const ra = Number(res.headers.get('retry-after'));
      await sleep(Math.min(60000, ra > 0 ? ra * 1000 : 2000 * 2 ** attempt));
      continue;
    }
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const body = json ? await res.json() : await res.text();
    return { status: res.status, body, etag: res.headers.get('etag'), lastModified: res.headers.get('last-modified') };
  }
}

const load = (id) => (existsSync(join(DATA, `${id}.json`)) ? JSON.parse(readFileSync(join(DATA, `${id}.json`), 'utf8')) : null);
const save = (id, doc) => writeFileSync(join(DATA, `${id}.json`), JSON.stringify(doc, null, 1) + '\n');
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const num = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

// LMArena: the CC BY 4.0 leaderboard dataset on Hugging Face, read through the datasets-server JSON API.
async function lmarena(src, stored) {
  const DS = 'lmarena-ai/leaderboard-dataset';
  const info = await get(`https://huggingface.co/api/datasets/${DS}`, { json: true, etag: force ? null : stored?.http?.etag });
  if (info.status === 304 && stored) return null;
  const sha = info.body.sha;
  if (!force && stored && stored.revision === sha) return null;
  const boards = {};
  for (const b of src.boards) {
    const rows = [];
    for (let offset = 0; ; offset += 100) {
      const q = new URLSearchParams({ dataset: DS, config: b.config, split: 'latest', where: `"category"='${b.category}'`, offset: String(offset), length: '100' });
      const r = await get(`https://datasets-server.huggingface.co/filter?${q}`, { json: true });
      rows.push(...r.body.rows.map((x) => x.row));
      if (offset + 100 >= r.body.num_rows_total) break;
    }
    if (!rows.length) throw new Error(`lmarena ${b.id}: no rows`);
    const dates = [...new Set(rows.map((r) => r.leaderboard_publish_date))].sort();
    boards[b.id] = {
      config: b.config,
      category: b.category,
      page: b.page,
      published: dates[dates.length - 1],
      entries: rows
        .filter((r) => r.leaderboard_publish_date === dates[dates.length - 1])
        .sort((x, y) => x.rank - y.rank || y.rating - x.rating)
        .map((r) => ({
          rank: r.rank,
          name: r.model_name,
          org: r.organization || null,
          license: r.license || null,
          score: num(r.rating, 1),
          ci: [num(r.rating_lower, 1), num(r.rating_upper, 1)],
          votes: r.vote_count === null ? null : Math.round(r.vote_count),
        })),
    };
  }
  return { source: src.id, retrieved_at: now(), revision: sha, data_url: src.data_url, http: { etag: info.etag }, boards };
}

// Minimal CSV reader for the plain numeric tables LiveBench publishes (quoted cells handled).
function csv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const out = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') out.push(cur), (cur = '');
      else cur += c;
    }
    out.push(cur);
    rows.push(out);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]?.trim() ?? ''])));
}

// LiveBench: the newest release listed in the site's script bundle, and that release's own files.
async function livebench(src, stored) {
  const index = await get('https://livebench.ai/');
  const bundle = index.body.match(/static\/js\/main\.[0-9a-f]+\.js/)?.[0];
  if (!bundle) throw new Error('livebench: script bundle not found');
  const js = (await get(`https://livebench.ai/${bundle}`)).body;
  // The release ids the site offers, e.g. ["20261014","20261025","20261106"].
  const lists = [...js.matchAll(/\[((?:"20\d{6}",?)+)\]/g)].map((m) => JSON.parse(`[${m[1]}]`));
  const releases = [...new Set(lists.flat())].sort();
  const release = releases[releases.length - 1];
  if (!release) throw new Error('livebench: release list not found');
  if (!force && stored && stored.release === release) return null;
  const base = `https://livebench.ai/data/${release}`;
  const table = await get(`${base}/table.csv`);
  const cats = await get(`${base}/categories.json`, { json: true });
  const weights = cats.body._overall_weights || {};
  const suites = Object.entries(cats.body)
    .filter(([k]) => !k.startsWith('_'))
    .map(([name, cols]) => ({ name, columns: cols, weight: weights[name] ?? 1 }));
  const entries = csv(table.body).map((r) => ({
    name: r.model,
    scores: Object.fromEntries(Object.keys(r).filter((k) => k !== 'model').map((k) => [k, r[k] === '' ? null : num(Number(r[k]), 2)])),
  }));
  if (!entries.length) throw new Error('livebench: empty table');
  return {
    source: src.id,
    retrieved_at: now(),
    release,
    published: `${release.slice(0, 4)}-${release.slice(4, 6)}-${release.slice(6, 8)}`,
    data_url: base + '/',
    files: { table: `${base}/table.csv`, categories: `${base}/categories.json` },
    suites,
    entries,
  };
}

const FETCHERS = { lmarena, livebench };
const { sources } = YAML.parse(readFileSync(join(DATA, 'sources.yaml'), 'utf8'));
const report = { date: now(), changed: [], unchanged: [], failed: [] };
for (const src of sources) {
  if (only && !only.includes(src.id)) continue;
  const fn = FETCHERS[src.id];
  if (!fn) continue;
  try {
    const doc = await fn(src, load(src.id));
    if (!doc) {
      report.unchanged.push(src.id);
      console.log(`= ${src.id}: unchanged`);
      continue;
    }
    save(src.id, doc);
    report.changed.push(src.id);
    const n = doc.boards ? Object.entries(doc.boards).map(([k, b]) => `${k} ${b.entries.length} (${b.published})`).join(', ') : `${doc.entries.length} models (release ${doc.release})`;
    console.log(`✓ ${src.id}: ${n}`);
  } catch (e) {
    report.failed.push({ source: src.id, error: String(e.message || e).slice(0, 300) });
    console.error(`✗ ${src.id}: ${e.message}`);
  }
}
if (process.env.GITHUB_OUTPUT) {
  writeFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
}
if (report.failed.length && !report.changed.length && !report.unchanged.length) process.exit(1);
