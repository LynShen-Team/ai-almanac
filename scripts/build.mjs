// Build the whole site: each section builds itself into <section>/dist, then everything is gathered under dist/
// with a home page in front and the same top bar on every page.
// Usage: node scripts/build.mjs [--live-fx] [--status-report fetch-report.json] [--record]
//   --live-fx         fetch the latest ECB rates for the display conversions (prices, plans)
//   --status-report   the report from status/scripts/fetch.mjs, so the status page can show failed reads
//   --record          remember the data state and append new change-log items (news/data/); the scheduled
//                     workflows use it and commit news/data/ afterwards
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PLATES, SECTIONS, BASE_URL, renderHome, renderLlmsTxt, topBar, setTicker, THEME_CSS, THEME_HEAD_JS, HEAD_ICONS, DETAILS_JS, PLAYER_JS, LIVE_STATUS_JS, rootOf } from './home.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const args = process.argv.slice(2);
const liveFx = args.includes('--live-fx');
const reportIdx = args.indexOf('--status-report');
const statusReport = reportIdx >= 0 ? args[reportIdx + 1] : null;

const record = args.includes('--record');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

// Data sections first; sections marked `late` (news, then api) read the others' output from dist/.
const ORDER = [...SECTIONS].sort((a, b) => (a.late || 0) - (b.late || 0));
for (const s of ORDER) {
  const extra = [];
  if (liveFx && s.liveFx) extra.push('--live-fx');
  if (s.id === 'status' && statusReport) extra.push('--report', statusReport);
  if (s.id === 'news' && record) extra.push('--record');
  console.log(`\n== ${s.id}`);
  execFileSync(process.execPath, [join(ROOT, s.id, 'scripts', 'build.mjs'), ...extra], {
    stdio: 'inherit',
    env: { ...process.env, SITE_URL: `${BASE_URL}${s.id}/`, AA_DIST: DIST },
  });
  const out = join(ROOT, s.id, 'dist');
  // The site-wide files are written once at the root.
  for (const f of ['robots.txt', 'sitemap.xml', '404.html', '.nojekyll', 'CNAME']) rmSync(join(out, f), { force: true });
  cpSync(out, join(DIST, s.id), { recursive: true });
  rmSync(out, { recursive: true, force: true });
}

// Shared assets (the display serif) at the site root.
mkdirSync(join(DIST, '_shared'), { recursive: true });
for (const f of readdirSync(join(ROOT, 'scripts', 'assets'))) cpSync(join(ROOT, 'scripts', 'assets', f), join(DIST, '_shared', f), { recursive: true });

// Same theme and the same bar on every section page, placed outside each app's own root so hydration is untouched.
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const read = (p) => (existsSync(join(DIST, p)) ? JSON.parse(readFileSync(join(DIST, p), 'utf8')) : null);
const newsDoc = read('news/v1/news.json');
setTicker(tickerItems(newsDoc?.items || [], newsDoc?.generated_at));

let pages = 0;
for (const s of SECTIONS) {
  for (const file of walk(join(DIST, s.id)).filter((f) => f.endsWith('.html'))) {
    let html = readFileSync(file, 'utf8');
    const zh = /<html[^>]*lang="zh/i.test(html);
    const lang = zh ? 'zh' : 'en';
    const root = rootOf(lang, s.id);
    // One title pattern on every page: "Page · Loop" / "页面名 · Loop".
    if (!s.keepTitle) html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${s[lang].name} · Loop</title>`);
    if (s.id === 'status') html = html.replace('<section id="now"><div class="shead"><h2>', '<section id="now"><p class="aa-live-line" data-live-status hidden></p><div class="shead"><h2>');
    html = html.replace(
      '<head>',
      `<head>\n<script>${THEME_HEAD_JS}</script>\n<link rel="preload" href="${root}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="${root}_shared/instrument-serif-regular.woff2" as="font" type="font/woff2" crossorigin>\n<style>${THEME_CSS(root)}</style>`,
    );
    // One icon set and share card for every page.
    html = html.replace(/<link rel="icon"[^>]*>\n?/g, '').replace(/<meta name="twitter:card"[^>]*>\n?/g, '').replace(/<meta property="og:image[^>]*>\n?/g, '');
    html = html.replace('</head>', `${HEAD_ICONS(root)}\n</head>`);
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n${topBar(lang, s.id)}${PLATES[s.id] ? `<div class="aa-vig" aria-hidden="true" style="--v:url(${root}_shared/plates/${PLATES[s.id]}.webp)"></div>` : ''}`);
    html = html.replace('</body>', `<script>${DETAILS_JS}</script>\n<script>${PLAYER_JS}</script>\n${s.id === 'status' ? `<script>${LIVE_STATUS_JS(root)}</script>\n` : ''}</body>`);
    writeFileSync(file, html);
    pages++;
  }
}

// Home page in both languages, from the built section data.
const data = { prices: read('prices/v1/models.json'), plans: read('plans/v1/plans.json'), status: read('status/v1/incidents.json'), papers: read('papers/v1/papers.json'), deprecations: read('deprecations/v1/deprecations.json'), push: read('push/v1/events.json'), opensource: read('opensource/v1/opensource.json'), capabilities: read('capabilities/v1/capabilities.json'), filings: read('filings/v1/filings.json'), policy: read('policy/v1/policy.json'), news: newsDoc };
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), renderHome(data, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderHome(data, 'zh'));

writeFileSync(join(DIST, '.nojekyll'), '');
writeFileSync(
  join(DIST, '404.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found · Loop</title><meta name="color-scheme" content="light dark"><script>${THEME_HEAD_JS}</script><style>${THEME_CSS(BASE_URL)}body{margin:0;color:var(--aa-ink);font:16px/1.6 var(--aa-sans)}main{padding:64px 24px;text-align:center}main a{color:inherit}</style></head><body><main><p>Page not found. <a href="${BASE_URL}">Loop</a> · <a href="${BASE_URL}zh/">中文</a></p></main></body></html>`,
);
// Post-build steps: every scripts/post/*.mjs (not starting with _) in name order, each with a default export
// ({ dist, baseUrl }). They add files built from the finished site: Markdown copies, llms.txt, sitemap, badges.
const POST = join(ROOT, 'scripts', 'post');
for (const f of existsSync(POST) ? readdirSync(POST).filter((n) => n.endsWith('.mjs') && !n.startsWith('_')).sort() : []) {
  const step = await import(pathToFileURL(join(POST, f)).href);
  await step.default({ dist: DIST, baseUrl: BASE_URL });
}
console.log(`\nsite: ${pages} section pages + home → dist/`);

// The ticker: live and soon-starting livestreams, then the last three days of new models, price changes, major
// incidents and official posts; if that is too little, the latest important items whatever their age.
function tickerItems(items, generatedAt) {
  const now = Date.parse(generatedAt || new Date().toISOString());
  const ev = items.filter((i) => i.type === 'event' && i.metrics && !i.metrics.date_only).filter((i) => {
    const s = Date.parse(i.metrics.starts_at);
    const e = i.metrics.ends_at ? Date.parse(i.metrics.ends_at) : s + 7200e3;
    return e >= now && s - now < 2 * 864e5;
  }).sort((a, b) => (a.metrics.starts_at < b.metrics.starts_at ? -1 : 1));
  const hot = (i) => ['new-model', 'incident-opened', 'upcoming-price'].includes(i.type) || (i.type === 'price-change' && i.metrics?.scope === 'maker');
  let rest = items.filter((i) => i.type !== 'event' && (hot(i) || i.type === 'release-note') && now - Date.parse(i.published_at) < 3 * 864e5);
  const posts = rest.filter((i) => i.type === 'release-note').slice(0, 3);
  rest = [...rest.filter(hot), ...posts].sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
  if (ev.length + rest.length < 3) rest = [...rest, ...items.filter((i) => hot(i) && !rest.includes(i))].slice(0, 6);
  return [...ev.slice(0, 3), ...rest].slice(0, 10);
}
