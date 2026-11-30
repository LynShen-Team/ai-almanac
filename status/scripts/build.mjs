// Merge data/incidents/*.json into dist/v1/{incidents.json, incidents.csv, daily.csv, monthly.csv}, copy the
// schemas, and render the site (English at /, Chinese at /zh/).
// Usage: node scripts/build.mjs [--report fetch-report.json] [--now 2026-11-30T00:00:00Z]
import { mkdirSync, writeFileSync, copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, DAY, loadSources, loadIncidents, apiMatcher, union, minutesIn, dayKey, monthKey, iso } from './lib.mjs';
import { validateDataset } from './schema.mjs';
import { renderPage, renderNotFound } from './site.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const WINDOW = 90;
const now = opt('--now') ? Date.parse(opt('--now')) : Date.now();
const report = opt('--report') && existsSync(opt('--report')) ? JSON.parse(readFileSync(opt('--report'), 'utf8')) : null;

const todayStart = Date.parse(dayKey(now) + 'T00:00:00Z');
const windowStart = todayStart - (WINDOW - 1) * DAY;
const round = (x, n = 6) => (x === null ? null : Math.round(x * 10 ** n) / 10 ** n);

function period(intervals, incidents, from, to) {
  const end = Math.min(to, now);
  if (end <= from) return { availability: null, incident_minutes: null, incidents: null };
  const mins = minutesIn(intervals, from, end);
  const total = (end - from) / 60000;
  const started = incidents.filter((i) => i._s >= from && i._s < to).length;
  return { availability: round(1 - mins / total), incident_minutes: Math.round(mins * 10) / 10, incidents: started };
}

const sources = loadSources();
const providers = [];
const allIncidents = [];

for (const src of sources) {
  const doc = src.status_page ? loadIncidents(src.id) : null;
  const isApi = apiMatcher(src);
  const incs = (doc?.incidents || []).map((i) => {
    const s = Date.parse(i.started_at);
    const e = i.resolved_at ? Date.parse(i.resolved_at) : null;
    return {
      provider: src.id,
      ...i,
      duration_minutes: e === null ? null : Math.max(0, Math.round((e - s) / 6000) / 10),
      ongoing: e === null,
      api: isApi(i),
      _s: s,
      _e: e === null ? now : Math.max(e, s),
    };
  });
  // Only API incidents with some impact count toward availability.
  const counted = incs.filter((i) => i.api && i.severity !== 'none');
  const intervals = union(counted.map((i) => [i._s, i._e]));
  const hasData = !!doc;

  const daily = [];
  const monthly = [];
  if (hasData) {
    for (let d = windowStart; d <= todayStart; d += DAY) daily.push({ date: dayKey(d), ...period(intervals, counted, d, d + DAY) });
    const months = new Set();
    for (let d = windowStart; d <= todayStart; d += DAY) months.add(monthKey(d));
    for (const m of [...months].sort()) {
      const from = Math.max(Date.parse(m + '-01T00:00:00Z'), windowStart);
      const [y, mo] = m.split('-').map(Number);
      const to = Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, 1);
      monthly.push({ month: m, ...period(intervals, counted, from, to) });
    }
  }
  const failed = report?.failed?.some((f) => f.provider === src.id);
  const since24 = now - DAY;
  const recent = incs.filter((i) => i._e > since24 && i.severity !== 'none');
  providers.push({
    id: src.id,
    name: src.name,
    region: src.region,
    status_page: src.status_page,
    note: src.note || null,
    api_pattern: src.status_page ? src.api || '.' : null,
    last_checked: src.status_page && report ? iso(report.date) : null,
    fetch_ok: src.status_page && report ? !failed : null,
    last_24h: {
      incidents: recent.length,
      api_incidents: recent.filter((i) => i.api).length,
      ongoing: incs.filter((i) => i.ongoing && i.severity !== 'none').length,
    },
    window: hasData ? period(intervals, counted, windowStart, todayStart + DAY) : { availability: null, incident_minutes: null, incidents: null },
    daily,
    monthly,
  });
  allIncidents.push(...incs);
}

allIncidents.sort((a, b) => b._s - a._s || a.provider.localeCompare(b.provider));
const dataset = {
  version: 1,
  generated_at: iso(now),
  window_days: WINDOW,
  providers,
  incidents: allIncidents.map(({ _s, _e, ...rest }) => rest),
};
const errors = validateDataset(dataset);
if (errors.length) {
  for (const e of errors.slice(0, 20)) console.error('✗ ' + e);
  process.exit(1);
}

// ---------------------------------------------------------------- files
const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (header, rows) => [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(','))].join('\n') + '\n';

writeFileSync(join(DIST, 'v1', 'incidents.json'), JSON.stringify(dataset));
writeFileSync(
  join(DIST, 'v1', 'incidents.csv'),
  csv(['provider', 'id', 'started_at', 'resolved_at', 'duration_minutes', 'ongoing', 'severity', 'severity_raw', 'api', 'components', 'title', 'url'], dataset.incidents),
);
writeFileSync(
  join(DIST, 'v1', 'daily.csv'),
  csv(['provider', 'date', 'availability', 'incident_minutes', 'incidents'], providers.flatMap((p) => p.daily.map((d) => ({ provider: p.id, ...d })))),
);
writeFileSync(
  join(DIST, 'v1', 'monthly.csv'),
  csv(['provider', 'month', 'availability', 'incident_minutes', 'incidents'], providers.flatMap((p) => p.monthly.map((d) => ({ provider: p.id, ...d })))),
);
for (const f of ['incidents.schema.json', 'provider.schema.json']) copyFileSync(join(ROOT, 'schema', f), join(DIST, 'v1', f));

writeFileSync(join(DIST, 'index.html'), renderPage(dataset, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(dataset, 'zh'));
writeFileSync(join(DIST, '404.html'), renderNotFound());
writeFileSync(join(DIST, '.nojekyll'), '');
writeFileSync(join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://lynshen-team.github.io/ai-almanac/status/sitemap.xml\n');
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ['', 'zh/'].map((p) => `  <url><loc>https://lynshen-team.github.io/ai-almanac/status/${p}</loc><lastmod>${dayKey(now)}</lastmod></url>`).join('\n') +
    `\n</urlset>\n`,
);

const tracked = providers.filter((p) => p.status_page);
console.log(`built: ${tracked.length} providers with status pages, ${providers.length - tracked.length} without, ${dataset.incidents.length} incidents`);
