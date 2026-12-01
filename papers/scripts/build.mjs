// Build dist/: v1/papers.json (+ CSVs and schemas) and the page in English and Chinese.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, SOURCES, loadHf, loadArxiv, check } from './lib.mjs';
import { renderPage } from './site.mjs';
import { writeNewsItems } from '../../scripts/lib/news-items.mjs';

const hf = loadHf();
const ax = loadArxiv();
const stamps = [...hf.map((d) => d.fetched_at), ax?.fetched_at].filter(Boolean).sort();
const generated = (stamps.at(-1) || new Date().toISOString()).replace(/\.\d{3}Z$/, 'Z');
const dataset = {
  schema: 'https://loop.firmiana.si/papers/v1/papers.schema.json',
  version: 1,
  generated_at: generated,
  license: 'CC-BY-4.0',
  sources: SOURCES,
  hf_daily: hf.map((d) => ({ date: d.date, checked_at: d.fetched_at.replace(/\.\d{3}Z$/, 'Z'), papers: d.papers })),
  arxiv: ax ? { announced: ax.announced, checked_at: ax.fetched_at.replace(/\.\d{3}Z$/, 'Z'), papers: ax.papers } : { announced: generated.slice(0, 10), checked_at: generated, papers: [] },
};
const errors = check('papers', dataset);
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
const csv = (cols, rows) => [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';

writeFileSync(join(DIST, 'v1', 'papers.json'), JSON.stringify(dataset));
writeFileSync(
  join(DIST, 'v1', 'hf-daily.csv'),
  csv(['date', 'rank', 'id', 'title', 'org', 'authors', 'authors_total', 'upvotes', 'comments', 'url', 'arxiv', 'github'], dataset.hf_daily.flatMap((d) => d.papers.map((p, i) => ({ date: d.date, rank: i + 1, ...p })))),
);
writeFileSync(join(DIST, 'v1', 'arxiv.csv'), csv(['id', 'title', 'authors', 'authors_total', 'categories', 'url'], dataset.arxiv.papers));
for (const f of ['papers.schema.json', 'hf-day.schema.json', 'arxiv-day.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));

// Items for the site-wide latest page: the top 5 of each Daily Papers day.
const items = dataset.hf_daily.flatMap((d) =>
  d.papers.slice(0, 5).map((p, i) => ({
    id: `papers:hf:${p.id}`,
    type: 'paper',
    title: p.title,
    summary: (p.summary.match(/[^.!?]+[.!?]+(\s|$)/g) || [p.summary]).slice(0, 2).join('').trim() || null,
    provider: p.org,
    published_at: `${d.date}T00:00:00Z`,
    source_url: p.url,
    links: [{ label: 'Hugging Face', url: p.url }, ...(p.arxiv ? [{ label: 'arXiv', url: p.arxiv }] : []), ...(p.github ? [{ label: 'GitHub', url: p.github }] : [])],
    status: 'confirmed',
    metrics: { upvotes: p.upvotes, rank: i + 1 },
  })),
);
const nItems = writeNewsItems(join(DIST, 'v1'), 'papers', items, generated);
writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
console.log(`built: ${hf.length} Daily Papers days, ${dataset.arxiv.papers.length} arXiv papers, ${nItems} news items → ${SITE_URL}`);
