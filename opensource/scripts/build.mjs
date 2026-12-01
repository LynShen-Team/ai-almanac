// Build dist/: v1/opensource.json (+ CSV and schema) and the page in English and Chinese.
// Star growth is the difference between today's snapshot and the snapshot 1, 7 and 30 days earlier.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_URL, loadAll, check, iso } from './lib.mjs';
import { renderPage } from './site.mjs';
import { writeNewsItems } from '../../scripts/lib/news-items.mjs';

const { repos, snaps, hfTrending, hfNew, ollama } = loadAll();
const SOURCES = [
  { id: 'github', name: 'GitHub search API', url: 'https://docs.github.com/en/rest/search/search', how: 'Repositories found by topic queries (see data/sources.yaml); star counts stored once a day; growth computed here.' },
  { id: 'huggingface', name: 'Hugging Face Hub API', url: 'https://huggingface.co/docs/hub/api', how: 'Trending models, and new models of listed official organisations.' },
  { id: 'ollama', name: 'Ollama library', url: 'https://ollama.com/library?sort=newest', how: 'Public listing, newest first; first_seen is when this job first saw a model.' },
];

const latest = snaps.at(-1) || null;
const DAY = 86400000;
function before(days) {
  if (!latest) return null;
  const target = Date.parse(latest.date) - days * DAY;
  // The newest snapshot on or before the target day, if it is no more than 2 days older than the target.
  const s = [...snaps].reverse().find((x) => Date.parse(x.date) <= target);
  return s && Date.parse(s.date) >= target - 2 * DAY ? s : null;
}
const cmp = { d1: before(1), d7: before(7), d30: before(30) };
const maps = Object.fromEntries(Object.entries(cmp).map(([k, s]) => [k, s ? new Map(s.stars) : null]));
const info = new Map(repos.repos.map((r) => [r.repo, r]));
function gain(k, name, stars, created) {
  const s = cmp[k];
  if (!s) return null;
  const old = maps[k].get(name);
  if (old !== undefined) return stars - old;
  // Not tracked then: count it only if it did not exist yet.
  return created && created.slice(0, 10) > s.date ? stars : null;
}
const repoRows = (latest?.stars || []).map(([name, stars]) => {
  const r = info.get(name) || {};
  return {
    id: `github/${name}`,
    repo: name,
    description: r.description ?? null,
    language: r.language ?? null,
    topics: r.topics || [],
    license: r.license ?? null,
    created_at: r.created_at ?? null,
    url: r.url || `https://github.com/${name}`,
    stars,
    gain_1d: gain('d1', name, stars, r.created_at),
    gain_7d: gain('d7', name, stars, r.created_at),
    gain_30d: gain('d30', name, stars, r.created_at),
    first_seen: r.first_seen || latest.date,
  };
});
repoRows.sort((a, b) => (b.gain_7d ?? -1) - (a.gain_7d ?? -1) || (b.gain_1d ?? -1) - (a.gain_1d ?? -1) || b.stars - a.stars);

const stamps = [latest?.fetched_at, hfTrending?.fetched_at, hfNew?.fetched_at, ollama?.fetched_at].filter(Boolean).sort();
const dataset = {
  schema: 'https://loop.firmiana.si/opensource/v1/opensource.schema.json',
  version: 1,
  generated_at: iso(stamps.at(-1) || Date.now()),
  license: 'CC-BY-4.0',
  sources: SOURCES,
  github: {
    checked_at: iso(latest?.fetched_at),
    latest: latest?.date || null,
    compared_with: { d1: cmp.d1?.date || null, d7: cmp.d7?.date || null, d30: cmp.d30?.date || null },
    repos: repoRows,
  },
  huggingface: {
    checked_at: iso([hfTrending?.fetched_at, hfNew?.fetched_at].filter(Boolean).sort().at(-1)),
    trending: hfTrending?.models || [],
    new: hfNew?.models || [],
    orgs: hfNew?.orgs || [],
  },
  ollama: { checked_at: iso(ollama?.fetched_at), models: ollama?.models || [] },
};
const errors = check('', dataset);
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
writeFileSync(join(DIST, 'v1', 'opensource.json'), JSON.stringify(dataset));
writeFileSync(join(DIST, 'v1', 'github-stars.csv'), csv(['repo', 'stars', 'gain_1d', 'gain_7d', 'gain_30d', 'language', 'license', 'created_at', 'description', 'url'], repoRows));
copyFileSync(join(ROOT, 'schema', 'opensource.schema.json'), join(DIST, 'v1', 'opensource.schema.json'));
// Items for the site-wide latest page: top 5 star gainers of each day, new AI repositories over 1,000 stars,
// new models from the listed Hugging Face organisations (quantised copies left out), new Ollama models.
const items = [];
for (let k = snaps.length - 1; k > 0; k--) {
  const cur = snaps[k];
  const prev = snaps[k - 1];
  const days = Math.round((Date.parse(cur.date) - Date.parse(prev.date)) / DAY);
  if (days > 2) continue;
  const old = new Map(prev.stars);
  cur.stars
    .filter(([n]) => old.has(n))
    .map(([n, s]) => [n, s, s - old.get(n)])
    .filter((x) => x[2] > 0)
    .sort((a, b) => b[2] - a[2])
    .slice(0, 5)
    .forEach(([n, s, g], i) => {
      const r = info.get(n) || {};
      const url = r.url || `https://github.com/${n}`;
      items.push({ id: `opensource:github-trending:${n}:${cur.date}`, type: 'github-trending', title: n, summary: r.description ?? null, provider: n.split('/')[0], published_at: iso(cur.fetched_at), source_url: url, links: [{ label: 'GitHub', url }], status: 'confirmed', metrics: { stars: s, stars_delta: g, days, rank: i + 1 } });
    });
}
for (const r of repoRows) {
  if (!r.created_at || r.stars < 1000) continue;
  items.push({ id: `opensource:github-new:${r.repo}`, type: 'github-new', title: r.repo, summary: r.description, provider: r.repo.split('/')[0], published_at: r.created_at, source_url: r.url, links: [{ label: 'GitHub', url: r.url }], status: 'confirmed', metrics: { stars: r.stars } });
}
const QUANT = /(gguf|awq|gptq|[-_]fp8|[-_]int[48]|[-_]mlx|bnb|[-_]nvfp4|[-_]w4a16|[-_]8bit|[-_]4bit)/i;
for (const m of dataset.huggingface.new) {
  if (QUANT.test(m.id) || !m.created_at) continue;
  items.push({ id: `opensource:hf-model:${m.id}`, type: 'hf-model', title: m.id, summary: [m.pipeline_tag, m.license && `license ${m.license}`].filter(Boolean).join(' · ') || null, provider: m.author, published_at: m.created_at, source_url: m.url, links: [{ label: 'Hugging Face', url: m.url }], status: 'confirmed', metrics: { likes: m.likes, downloads: m.downloads } });
}
for (const m of dataset.ollama.models) {
  items.push({ id: `opensource:ollama-model:${m.name}`, type: 'ollama-model', title: m.name, summary: m.description, provider: null, published_at: m.first_seen, source_url: m.url, links: [{ label: 'Ollama', url: m.url }], status: 'confirmed', metrics: m.pulls === null ? {} : { pulls: m.pulls } });
}
const nItems = writeNewsItems(join(DIST, 'v1'), 'opensource', items, dataset.generated_at);
writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
console.log(`built: ${nItems} news items, ${repoRows.length} repositories (latest ${dataset.github.latest}, 1d vs ${cmp.d1?.date || '—'}, 7d vs ${cmp.d7?.date || '—'}), ${dataset.huggingface.trending.length} trending + ${dataset.huggingface.new.length} new HF models, ${dataset.ollama.models.length} Ollama models → ${SITE_URL}`);
