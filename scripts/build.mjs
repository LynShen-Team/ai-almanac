// Build the whole site: each section builds itself into <section>/dist, then everything is gathered under dist/
// with a home page in front and the same top bar on every page.
// Usage: node scripts/build.mjs [--live-fx] [--status-report fetch-report.json]
//   --live-fx         fetch the latest ECB rates for the display conversions (prices, plans)
//   --status-report   the report from status/scripts/fetch.mjs, so the status page can show failed reads
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SECTIONS, BASE_URL, renderHome, topBar, THEME_CSS, THEME_HEAD_JS, DETAILS_JS, rootOf } from './home.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const args = process.argv.slice(2);
const liveFx = args.includes('--live-fx');
const reportIdx = args.indexOf('--status-report');
const statusReport = reportIdx >= 0 ? args[reportIdx + 1] : null;

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

for (const s of SECTIONS) {
  const extra = [];
  if (liveFx && s.liveFx) extra.push('--live-fx');
  if (s.id === 'status' && statusReport) extra.push('--report', statusReport);
  console.log(`\n== ${s.id}`);
  execFileSync(process.execPath, [join(ROOT, s.id, 'scripts', 'build.mjs'), ...extra], {
    stdio: 'inherit',
    env: { ...process.env, SITE_URL: `${BASE_URL}${s.id}/` },
  });
  const out = join(ROOT, s.id, 'dist');
  // The site-wide files are written once at the root.
  for (const f of ['robots.txt', 'sitemap.xml', '404.html', '.nojekyll', 'CNAME']) rmSync(join(out, f), { force: true });
  cpSync(out, join(DIST, s.id), { recursive: true });
  rmSync(out, { recursive: true, force: true });
}

// Shared assets (the display serif) at the site root.
mkdirSync(join(DIST, '_shared'), { recursive: true });
cpSync(join(ROOT, 'scripts', 'assets', 'source-serif-4.woff2'), join(DIST, '_shared', 'source-serif-4.woff2'));
cpSync(join(ROOT, 'scripts', 'assets', 'OFL-SourceSerif4.txt'), join(DIST, '_shared', 'OFL-SourceSerif4.txt'));

// Same theme and the same bar on every section page, placed outside each app's own root so hydration is untouched.
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
let pages = 0;
for (const s of SECTIONS) {
  for (const file of walk(join(DIST, s.id)).filter((f) => f.endsWith('.html'))) {
    let html = readFileSync(file, 'utf8');
    const zh = /<html[^>]*lang="zh/i.test(html);
    const lang = zh ? 'zh' : 'en';
    const root = rootOf(lang, s.id);
    html = html.replace(
      '<head>',
      `<head>\n<script>${THEME_HEAD_JS}</script>\n<link rel="preload" href="${root}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>\n<style>${THEME_CSS(root)}</style>`,
    );
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n${topBar(lang, s.id)}`);
    html = html.replace('</body>', `<script>${DETAILS_JS}</script>\n</body>`);
    writeFileSync(file, html);
    pages++;
  }
}

// Home page in both languages, from the built section data.
const read = (p) => (existsSync(join(DIST, p)) ? JSON.parse(readFileSync(join(DIST, p), 'utf8')) : null);
const data = { prices: read('prices/v1/models.json'), plans: read('plans/v1/plans.json'), status: read('status/v1/incidents.json'), papers: read('papers/v1/papers.json'), deprecations: read('deprecations/v1/deprecations.json'), push: read('push/v1/events.json'), opensource: read('opensource/v1/opensource.json'), capabilities: read('capabilities/v1/capabilities.json'), filings: read('filings/v1/filings.json') };
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), renderHome(data, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderHome(data, 'zh'));

writeFileSync(join(DIST, '.nojekyll'), '');
writeFileSync(
  join(DIST, '404.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title><meta name="color-scheme" content="light dark"><script>${THEME_HEAD_JS}</script><style>${THEME_CSS(BASE_URL)}body{margin:0;color:var(--aa-ink);font:16px/1.6 var(--aa-sans)}main{padding:64px 24px;text-align:center}main a{color:inherit}</style></head><body><main><p>Page not found. <a href="${BASE_URL}">AI Almanac</a> · <a href="${BASE_URL}zh/">AI 年鉴</a></p></main></body></html>`,
);
// Post-build steps: every scripts/post/*.mjs (not starting with _) in name order, each with a default export
// ({ dist, baseUrl }). They add files built from the finished site: Markdown copies, llms.txt, sitemap, badges.
const POST = join(ROOT, 'scripts', 'post');
for (const f of existsSync(POST) ? readdirSync(POST).filter((n) => n.endsWith('.mjs') && !n.startsWith('_')).sort() : []) {
  const step = await import(pathToFileURL(join(POST, f)).href);
  await step.default({ dist: DIST, baseUrl: BASE_URL });
}
console.log(`\nsite: ${pages} section pages + home → dist/`);
