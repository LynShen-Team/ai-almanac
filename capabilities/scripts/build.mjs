// Build dist/: v1/capabilities.json (+ CSVs and schemas) and the matrix page in English and Chinese.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, loadProviders, check, MODEL_FIELDS } from './lib.mjs';
import { renderPage } from './site.mjs';

const providers = loadProviders().map(({ doc }) => doc);
const newest = providers.map((p) => p.checked_at).sort().at(-1);
const dataset = {
  schema: 'https://loop.firmiana.si/capabilities/v1/capabilities.schema.json',
  version: 1,
  generated_at: `${newest}T00:00:00Z`,
  license: 'CC-BY-4.0',
  providers,
};
// YAML parses dates as strings here (yaml 2 core schema), but make sure.
for (const p of providers) if (p.checked_at instanceof Date) p.checked_at = p.checked_at.toISOString().slice(0, 10);
const errors = check('capabilities', dataset);
if (errors.length) {
  for (const e of errors.slice(0, 20)) console.error('✗ ' + e);
  process.exit(1);
}

const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
const cell = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (cols, rows) => [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';

const modelRows = providers.flatMap((p) =>
  p.models.map((m) => {
    const row = { id: `${p.id}/${m.id}`, provider: p.id, model: m.id, name: m.name, source: m.src, checked_at: p.checked_at };
    for (const f of MODEL_FIELDS) {
      row[f] = m[f]?.v;
      row[`${f}_source`] = m[f]?.src;
    }
    row.unverified = (m.unverified || []).join('; ');
    return row;
  }),
);
const limitRows = providers.flatMap((p) =>
  (p.rate_limits?.tiers || []).flatMap((t) =>
    t.limits.map((l) => ({ provider: p.id, tier: t.tier, qualification: t.qualification, model: l.model, rpm: l.rpm, rps: l.rps, rpd: l.rpd, tpm: l.tpm, itpm: l.itpm, otpm: l.otpm, tpd: l.tpd, note: l.note, source: p.rate_limits.source })),
  ),
);
writeFileSync(join(DIST, 'v1', 'capabilities.json'), JSON.stringify(dataset));
writeFileSync(join(DIST, 'v1', 'models.csv'), csv(['id', 'provider', 'model', 'name', ...MODEL_FIELDS.flatMap((f) => [f, `${f}_source`]), 'unverified', 'source', 'checked_at'], modelRows));
writeFileSync(join(DIST, 'v1', 'rate-limits.csv'), csv(['provider', 'tier', 'qualification', 'model', 'rpm', 'rps', 'rpd', 'tpm', 'itpm', 'otpm', 'tpd', 'note', 'source'], limitRows));
for (const f of ['capabilities.schema.json', 'provider.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));
writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
console.log(`built: ${providers.length} providers, ${modelRows.length} models, ${limitRows.length} rate-limit rows → ${SITE_URL}`);
