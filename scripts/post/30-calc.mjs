// The cost calculator at /calc/ and /calc/zh/ while it is not in SECTIONS (no entry in the top bar yet). Builds it
// like a section and adds the shared theme and bar the same way scripts/build.mjs does. Does nothing once 'calc'
// is in SECTIONS, because the main build has then done all of this.
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECTIONS, THEME_CSS, THEME_HEAD_JS, HEAD_ICONS, DETAILS_JS, topBar, rootOf } from '../home.mjs';
import { walk } from './_lib.mjs';

export default async function calc({ dist, baseUrl }) {
  if (SECTIONS.some((s) => s.id === 'calc')) return;
  const root = join(dist, '..');
  execFileSync(process.execPath, [join(root, 'calc', 'scripts', 'build.mjs')], { stdio: 'inherit', env: { ...process.env, SITE_URL: `${baseUrl}calc/` } });
  const out = join(root, 'calc', 'dist');
  cpSync(out, join(dist, 'calc'), { recursive: true });
  rmSync(out, { recursive: true, force: true });
  for (const file of walk(join(dist, 'calc')).filter((f) => f.endsWith('.html'))) {
    let html = readFileSync(file, 'utf8');
    const lang = /<html[^>]*lang="zh/i.test(html) ? 'zh' : 'en';
    const r = rootOf(lang, 'calc');
    html = html.replace('<head>', `<head>\n<script>${THEME_HEAD_JS}</script>\n<link rel="preload" href="${r}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>\n<style>${THEME_CSS(r)}</style>\n${HEAD_ICONS(r)}`);
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n${topBar(lang, 'calc')}`);
    html = html.replace('</body>', `<script>${DETAILS_JS}</script>\n</body>`);
    writeFileSync(file, html);
  }
}
