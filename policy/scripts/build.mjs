// Build dist/v1/policy.{json,csv}, the items for the Latest page, and the pages.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, loadItems, validate } from './lib.mjs';
import { renderPage } from './site.mjs';

const now = Date.now();
const items = loadItems().sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
const dataset = { schema: 'https://loop.firmiana.si/policy/v1/policy.schema.json', version: 1, generated_at: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z'), license: 'CC-BY-4.0', items };
const errors = validate('dataset', dataset);
if (errors.length) {
  for (const e of errors.slice(0, 20)) console.error('✗ ' + e);
  process.exit(1);
}

const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
const cell = (v) => (v === null || v === undefined ? '' : /[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const cols = ['id', 'jurisdiction', 'date', 'date_kind', 'effective', 'kind', 'issuer', 'title_original', 'title_en', 'title_zh', 'summary_en', 'summary_zh', 'url', 'checked_at'];
writeFileSync(join(DIST, 'v1', 'policy.json'), JSON.stringify(dataset));
writeFileSync(join(DIST, 'v1', 'policy.csv'), '﻿' + [cols.join(','), ...items.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n');
for (const f of ['policy.schema.json', 'items.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));

// Items for the Latest page (news section merges every section's v1/news-items.json): the last 12 months.
const J = { cn: '中国', eu: '欧盟', us: '美国' };
const JE = { cn: 'China', eu: 'EU', us: 'US' };
const newsItems = items
  .filter((it) => Date.parse(it.date + 'T00:00:00Z') > now - 365 * 86400000 && Date.parse(it.date + 'T00:00:00Z') <= now)
  .map((it) => ({
    id: `policy:${it.jurisdiction}:${it.id}`,
    type: 'policy',
    title: `${JE[it.jurisdiction]}: ${it.title_en}`,
    title_zh: `${J[it.jurisdiction]}：${it.title_zh}`,
    summary: it.summary_en,
    summary_zh: it.summary_zh,
    provider: null,
    published_at: `${it.date}T00:00:00Z`,
    source_url: it.url,
    links: [{ label: 'Loop', url: `${SITE_URL}#${it.id}` }],
    status: 'confirmed',
    metrics: { jurisdiction: it.jurisdiction, kind: it.kind, issuer: it.issuer, effective: it.effective ?? null },
  }));
writeFileSync(join(DIST, 'v1', 'news-items.json'), JSON.stringify({ schema: 'https://loop.firmiana.si/news/v1/news.schema.json', version: 1, generated_at: dataset.generated_at, license: 'CC-BY-4.0', items: newsItems }));

writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
console.log(`built: ${items.length} items, ${newsItems.length} on the Latest page → ${SITE_URL}`);
