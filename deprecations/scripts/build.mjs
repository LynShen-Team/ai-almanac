// Merge the automatic and hand-entered records into dist/v1/deprecations.{json,csv}, a calendar (.ics) and an Atom
// feed per language, copy the schemas, and render the pages (English at /, Chinese at /zh/).
// Usage: node scripts/build.mjs [--today 2026-12-02]
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, DAY, loadSources, loadVendor, loadManual, today as todayOf } from './lib.mjs';
import { recordKey } from './adapters.mjs';
import { validate } from './schema.mjs';
import { renderPage } from './site.mjs';
import { renderIcs, renderAtom } from './feeds.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : null);
const now = Date.now();
const today = opt('--today') || todayOf(now);
const SCHEMA = 'https://loop.firmiana.si/deprecations/v1/deprecations.schema.json';

const sources = loadSources();
const manual = new Map(loadManual().map(({ doc }) => [doc.vendor, doc]));
const vendors = [];
const records = [];
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);

for (const src of sources) {
  let list = [];
  let checked = null;
  if (src.adapter === 'manual') {
    const doc = manual.get(src.id);
    const keys = new Set();
    list = (doc?.records || []).map((r) => {
      const rec = {
        kind: r.kind || 'model',
        models: r.models || [],
        label: r.label ?? null,
        state: r.state || 'deprecated',
        announced: r.announced ?? null,
        shutdown: r.shutdown ?? null,
        precision: r.precision || (r.shutdown ? 'exact' : 'tba'),
        replacement: r.replacement || [],
        replacement_text: r.replacement_text ?? null,
        note: r.note ?? null,
        source: r.source,
        first_seen: null,
        checked_at: r.checked_at,
        unverified: r.unverified || [],
      };
      let key = recordKey(rec);
      if (keys.has(key)) key = `${key}@${rec.shutdown || 'tba'}`;
      keys.add(key);
      return { key, ...rec };
    });
    checked = list.reduce((m, r) => (r.checked_at > (m || '') ? r.checked_at : m), null);
  } else {
    const doc = loadVendor(src.id);
    checked = doc?.checked_at || null;
    list = (doc?.records || []).map((r) => ({ ...r, checked_at: checked, unverified: [] }));
  }
  vendors.push({ id: src.id, name: src.name, name_zh: src.name_zh, page: src.page, method: src.adapter === 'manual' ? 'manual' : 'automatic', checked_at: checked, records: list.length });
  for (const { key, ...r } of list) {
    const days = r.shutdown ? daysBetween(today, r.shutdown) : null;
    records.push({
      id: `${src.id}/${key}`,
      vendor: src.id,
      kind: r.kind,
      models: r.models,
      label: r.label,
      state: r.state,
      status: days === null ? 'tba' : days >= 0 ? 'upcoming' : 'past',
      announced: r.announced,
      shutdown: r.shutdown,
      precision: r.precision,
      days_left: days,
      replacement: r.replacement,
      replacement_text: r.replacement_text,
      note: r.note,
      source: r.source,
      first_seen: r.first_seen,
      checked_at: r.checked_at,
      unverified: r.unverified,
    });
  }
}

// Upcoming first (soonest first), then dates still to be announced, then past (latest first).
const rank = { upcoming: 0, tba: 1, past: 2 };
records.sort(
  (a, b) =>
    rank[a.status] - rank[b.status] ||
    (a.status === 'past' ? (b.shutdown || '').localeCompare(a.shutdown || '') : (a.shutdown || '').localeCompare(b.shutdown || '')) ||
    a.vendor.localeCompare(b.vendor) ||
    a.id.localeCompare(b.id),
);

const dataset = { schema: SCHEMA, version: 1, generated_at: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z'), license: 'CC-BY-4.0', today, vendors, records };
const errors = validate('dataset', dataset);
if (errors.length) {
  for (const e of errors.slice(0, 20)) console.error('✗ ' + e);
  process.exit(1);
}

// ---------------------------------------------------------------- files
const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });

const cell = (v) => {
  if (v === null || v === undefined) return '';
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const cols = ['id', 'vendor', 'kind', 'models', 'label', 'state', 'status', 'announced', 'shutdown', 'precision', 'days_left', 'replacement', 'replacement_text', 'note', 'source', 'first_seen', 'checked_at'];
writeFileSync(join(DIST, 'v1', 'deprecations.json'), JSON.stringify(dataset));
writeFileSync(join(DIST, 'v1', 'deprecations.csv'), [cols.join(','), ...records.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n');
for (const f of ['deprecations.schema.json', 'vendor.schema.json', 'manual.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));
for (const lang of ['en', 'zh']) {
  const sfx = lang === 'zh' ? '.zh' : '';
  writeFileSync(join(DIST, 'v1', `deprecations${sfx}.ics`), renderIcs(dataset, lang));
  writeFileSync(join(DIST, 'v1', `feed${sfx}.xml`), renderAtom(dataset, lang));
}
writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));

const up = records.filter((r) => r.status === 'upcoming').length;
console.log(`built: ${vendors.length} vendors, ${records.length} records (${up} upcoming) → ${SITE_URL}`);
