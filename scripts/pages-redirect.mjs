// Build the copy of the site that stays on GitHub Pages (lynshen-team.github.io/ai-almanac) after the move to
// https://loop.firmiana.si/: every HTML page becomes a redirect to the same path on the new domain, while data files
// (JSON, CSV, schemas) are served unchanged so existing consumers keep working until the old URLs are retired.
//   node scripts/pages-redirect.mjs [dist] [out]
import { readdirSync, statSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const NEW_BASE = 'https://loop.firmiana.si/';
const src = process.argv[2] || 'dist';
const out = process.argv[3] || 'dist-pages';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let pages = 0;
let files = 0;
for (const file of walk(src)) {
  const rel = relative(src, file).split('\\').join('/');
  const dest = join(out, rel);
  mkdirSync(dirname(dest), { recursive: true });
  if (rel.endsWith('.html')) {
    const path = rel.endsWith('index.html') ? rel.slice(0, -'index.html'.length) : rel;
    const target = NEW_BASE + path;
    writeFileSync(
      dest,
      `<!doctype html><html><head><meta charset="utf-8"><title>Moved</title>` +
        `<link rel="canonical" href="${target}"><meta name="robots" content="noindex">` +
        `<meta http-equiv="refresh" content="0; url=${target}">` +
        `<script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script>` +
        `</head><body><p>This site moved to <a href="${target}">${target}</a>.</p></body></html>\n`,
    );
    pages++;
  } else if (!rel.startsWith('assets/') && !rel.includes('/assets/') && !rel.endsWith('.woff2')) {
    copyFileSync(file, dest);
    files++;
  }
}
writeFileSync(join(out, '.nojekyll'), '');
console.log(`pages-redirect: ${pages} redirect pages, ${files} data files → ${out}/`);
