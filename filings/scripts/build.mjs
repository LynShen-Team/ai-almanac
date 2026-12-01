// Merge data/batches/*.json into dist/v1/filings.{json,csv}, copy the schemas, render the pages.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, NOTICE_URL, loadBatches } from './lib.mjs';
import { validate } from './schema.mjs';
import { renderPage } from './site.mjs';

const SCHEMA = 'https://loop.firmiana.si/filings/v1/filings.schema.json';
const batches = loadBatches();
const periodOf = (b) => b.period || `${b.batch.slice(0, 4)}年${Number(b.batch.slice(5))}月`;
const records = [];
const changes = [];
for (const b of batches) {
  const extra = { batch: b.batch, period: periodOf(b), source: b.file };
  for (const r of b.records) records.push({ ...r, ...extra });
  for (const r of b.changes) changes.push({ ...r, ...extra });
}
// Newest first: by batch, then by official number.
const order = (a, b) => b.batch.localeCompare(a.batch) || a.kind.localeCompare(b.kind) || (a.scene || '').localeCompare(b.scene || '') || b.seq - a.seq;
records.sort(order);
changes.sort(order);
const dataset = {
  schema: SCHEMA,
  version: 1,
  generated_at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  license: 'CC-BY-4.0',
  source: NOTICE_URL,
  totals: { filing: records.filter((r) => r.kind === 'filing').length, registration: records.filter((r) => r.kind === 'registration').length },
  batches: batches
    .map((b) => ({ batch: b.batch, label: b.label, period: periodOf(b), file: b.file, filing: b.counts.filing, registration: b.counts.registration, change: b.counts.change }))
    .reverse(),
  records,
  changes,
};
const errors = validate('dataset', dataset);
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
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const cols = ['kind', 'scene', 'seq', 'region', 'name', 'org', 'id', 'date', 'late', 'batch', 'period', 'source', 'unverified'];
writeFileSync(join(DIST, 'v1', 'filings.json'), JSON.stringify(dataset));
// BOM so spreadsheet programs open the Chinese text correctly.
writeFileSync(join(DIST, 'v1', 'filings.csv'), '﻿' + [cols.join(','), ...records.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n');
for (const f of ['filings.schema.json', 'batch.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));
// Items for the Latest page: one per batch. The CAC page does not date each attachment, so the item is dated by the
// latest filing or registration date in the batch.
const newsItems = dataset.batches.map((b) => {
  const last = records.filter((r) => r.batch === b.batch).reduce((m, r) => (r.date && r.date > m ? r.date : m), '');
  return {
    id: `filing:cac:${b.batch}`,
    type: 'filing',
    title: `China CAC generative AI filings, batch ${b.batch}: ${b.filing} services filed, ${b.registration} apps registered`,
    title_zh: `网信办生成式 AI 备案（${b.period}）：新增备案 ${b.filing} 款、登记 ${b.registration} 款`,
    summary: null,
    summary_zh: null,
    provider: null,
    published_at: `${last}T00:00:00Z`,
    source_url: b.file,
    links: [{ label: 'Loop', url: SITE_URL }, { label: 'cac.gov.cn', url: NOTICE_URL }],
    status: 'confirmed',
    metrics: { batch: b.batch, filing: b.filing, registration: b.registration, change: b.change },
  };
});
writeFileSync(join(DIST, 'v1', 'news-items.json'), JSON.stringify({ schema: 'https://loop.firmiana.si/news/v1/news.schema.json', version: 1, generated_at: dataset.generated_at, license: 'CC-BY-4.0', items: newsItems }));
writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
console.log(`built: ${batches.length} batches, ${dataset.totals.filing} filings, ${dataset.totals.registration} registrations → ${SITE_URL}`);
