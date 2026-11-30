// Build the whole site: each section builds itself into <section>/dist, then everything is gathered under dist/
// with a home page in front and the same top bar on every page.
// Usage: node scripts/build.mjs [--live-fx] [--status-report fetch-report.json]
//   --live-fx         fetch the latest ECB rates for the display conversions (prices, plans)
//   --status-report   the report from status/scripts/fetch.mjs, so the status page can show failed reads
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, BASE_URL, renderHome, renderLlmsTxt, topBar, TOPBAR_CSS } from './home.mjs';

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

// Same top bar on every section page, placed outside each app's own root so hydration is untouched.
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
    html = html.replace('</head>', `<style>${TOPBAR_CSS}</style>\n</head>`);
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n${topBar(zh ? 'zh' : 'en', s.id)}`);
    writeFileSync(file, html);
    pages++;
  }
}

// Home page in both languages, from the built section data.
const read = (p) => (existsSync(join(DIST, p)) ? JSON.parse(readFileSync(join(DIST, p), 'utf8')) : null);
const data = { prices: read('prices/v1/models.json'), plans: read('plans/v1/plans.json'), status: read('status/v1/incidents.json') };
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), renderHome(data, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderHome(data, 'zh'));

writeFileSync(join(DIST, '.nojekyll'), '');
writeFileSync(join(DIST, 'llms.txt'), renderLlmsTxt());
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}sitemap.xml\n`);
const today = new Date().toISOString().slice(0, 10);
const urls = ['', 'zh/', ...SECTIONS.flatMap((s) => [`${s.id}/`, `${s.id}/zh/`])].filter((p) => p === '' || existsSync(join(DIST, p, 'index.html')));
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((p) => `  <url><loc>${BASE_URL}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
    `\n</urlset>\n`,
);
writeFileSync(
  join(DIST, '404.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title><meta name="color-scheme" content="light dark"><style>${TOPBAR_CSS}body{margin:0;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif}main{padding:64px 24px;text-align:center}@media (prefers-color-scheme:dark){body{background:#121212;color:#eee}}</style></head><body>${topBar('en', null)}<main><p>Page not found.</p></main></body></html>`,
);
console.log(`\nsite: ${pages} section pages + home → dist/`);
