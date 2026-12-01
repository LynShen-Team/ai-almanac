// Rebuild each official model price's history from this repository's git history, and write data/history.json.
//
//   node prices/scripts/history.mjs            write prices/data/history.json
//   node prices/scripts/history.mjs --check    exit 1 if the stored file is out of date
//
// Only documented points: the list price as recorded in each commit that touched data/providers/, plus the dates the
// data itself gives (a row's `from` and `until`). Nothing between two points is interpolated. A commit that only fixed
// a data error can be listed in data/history-ignore.yaml so it does not show as a price change.
// It needs the full history (`git clone` without --depth, or `fetch-depth: 0` in Actions).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { ROOT, effectiveRows } from './lib.mjs';

const OUT = join(ROOT, 'data', 'history.json');
const IGNORE = join(ROOT, 'data', 'history-ignore.yaml');
const REPO = join(ROOT, '..');
const SCHEMA = 'https://loop.firmiana.si/prices/v1/history.schema.json';
const FIELDS = ['input', 'output', 'cache_read'];
// Where provider files lived: prices/ in this repository, data/ in the pricebook repository merged into it.
const PATHS = ['prices/data/providers', 'data/providers'];

const git = (...a) => execFileSync('git', a, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 });

export function shallow() {
  return git('rev-parse', '--is-shallow-repository').trim() === 'true';
}

// Read many blobs in one process.
function catFiles(specs) {
  if (!specs.length) return [];
  const out = execFileSync('git', ['cat-file', '--batch'], { cwd: REPO, input: specs.join('\n') + '\n', maxBuffer: 1 << 30 });
  const res = [];
  let i = 0;
  for (const _ of specs) {
    const nl = out.indexOf(10, i);
    const head = out.subarray(i, nl).toString();
    const m = head.match(/ blob (\d+)$/);
    if (!m) {
      res.push(null);
      i = nl + 1;
      continue;
    }
    const size = +m[1];
    res.push(out.subarray(nl + 1, nl + 1 + size).toString('utf8'));
    i = nl + 1 + size + 1;
  }
  return res;
}

const isMain = (r) => (r.tier || 'standard') === 'standard' && !r.region;
const bandOf = (r) => JSON.stringify([r.currency, r.when || null]);
const pick = (r) => Object.fromEntries(FIELDS.map((f) => [f, r[f] ?? null]));
const same = (a, b) => FIELDS.every((f) => a[f] === b[f]);
const day = (iso) => new Date(iso).toISOString().slice(0, 10);
const nextDay = (d) => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);

export function buildHistory() {
  const ignore = existsSync(IGNORE) ? (YAML.parse(readFileSync(IGNORE, 'utf8')) || []).map((x) => String(x.commit)) : [];
  const log = git('log', '--reverse', '--format=%H %cI %s', '--', ...PATHS)
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [sha, date, ...msg] = l.split(' ');
      return { sha, date: day(date), msg: msg.join(' ') };
    })
    .filter((c) => !ignore.some((x) => c.sha.startsWith(x)));

  // models[key] = { name, provider, obs: [{ date, values, band, basis, commit, source, order }] }
  const models = new Map();
  let order = 0;
  for (const c of log) {
    const files = git('ls-tree', '--name-only', c.sha, ...PATHS.map((p) => p + '/'))
      .split('\n')
      .filter((f) => f.endsWith('.yaml'));
    const texts = catFiles(files.map((f) => `${c.sha}:${f}`));
    for (const text of texts) {
      if (!text) continue;
      let doc;
      try {
        doc = YAML.parse(text, { schema: 'core' });
      } catch {
        continue;
      }
      const pid = doc?.provider?.id;
      if (!pid || !Array.isArray(doc.models)) continue;
      for (const m of doc.models) {
        if (!m?.id || !Array.isArray(m.prices)) continue;
        const key = `${pid}/${m.id}`;
        if (!models.has(key)) models.set(key, { provider: pid, id: m.id, obs: [] });
        const rec = models.get(key);
        rec.name = m.name;
        // The dates this commit documents: its own day, and every from / day after until in the rows.
        const dates = new Set([c.date]);
        for (const r of m.prices) {
          if (r.from) dates.add(r.from);
          if (r.until) dates.add(nextDay(r.until));
        }
        for (const d of dates) {
          const rows = effectiveRows(m.prices, d).filter(isMain);
          if (!rows.length) continue;
          const basis = d === c.date ? 'recorded' : m.prices.some((r) => r.from === d) ? 'from' : 'until';
          for (const r of rows) rec.obs.push({ date: d, band: bandOf(r), when: r.when || null, currency: r.currency, values: pick(r), basis, commit: c.sha.slice(0, 7), source: r.source || m.sources?.pricing || null, order: order++ });
        }
      }
    }
  }

  const out = {};
  const changes = [];
  for (const [key, rec] of [...models].sort((a, b) => a[0].localeCompare(b[0]))) {
    // The band followed is the main row's band in the newest commit that has the model.
    const last = rec.obs[rec.obs.length - 1];
    if (!last) continue;
    const obs = rec.obs.filter((o) => o.band === last.band);
    // Per date, the newest commit's word counts (a later commit may correct an earlier one).
    const byDate = new Map();
    for (const o of obs) byDate.set(o.date, o);
    const points = [];
    for (const o of [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))) {
      const prev = points[points.length - 1];
      if (prev && same(prev, o.values)) continue;
      points.push({ date: o.date, ...o.values, basis: prev ? o.basis : o.basis === 'recorded' ? 'first_recorded' : o.basis, commit: o.commit, source: o.source });
      if (prev) {
        for (const f of FIELDS) {
          if (prev[f] === o.values[f] || prev[f] === null || o.values[f] === null) continue;
          changes.push({ model: key, date: o.date, field: f, currency: last.currency, before: prev[f], after: o.values[f], change_pct: Math.round(((o.values[f] - prev[f]) / prev[f]) * 1000) / 10, basis: o.basis, commit: o.commit, source: o.source });
        }
      }
    }
    out[key] = { provider: rec.provider, id: rec.id, name: rec.name, currency: last.currency, when: last.when, points };
  }
  changes.sort((a, b) => b.date.localeCompare(a.date) || a.model.localeCompare(b.model) || a.field.localeCompare(b.field));
  const through = log.length ? log[log.length - 1] : null;
  return {
    schema: SCHEMA,
    version: 1,
    license: 'CC-BY-4.0',
    unit: 'per 1M tokens',
    through_commit: through ? through.sha.slice(0, 7) : null,
    through_date: through ? through.date : null,
    fields: FIELDS,
    models: out,
    changes,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (shallow()) {
    console.error('history: this is a shallow clone; run `git fetch --unshallow` first');
    process.exit(2);
  }
  const doc = buildHistory();
  const text = JSON.stringify(doc, null, 1) + '\n';
  const n = Object.values(doc.models).filter((m) => m.points.length > 1).length;
  if (process.argv.includes('--check')) {
    const old = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (old !== text) {
      console.error('history: data/history.json is out of date; run node prices/scripts/history.mjs');
      process.exit(1);
    }
    console.log(`history: up to date (${Object.keys(doc.models).length} models, ${n} with changes)`);
  } else {
    writeFileSync(OUT, text);
    console.log(`history: ${Object.keys(doc.models).length} models, ${n} with changes, ${doc.changes.length} field changes, through ${doc.through_commit}`);
  }
}
