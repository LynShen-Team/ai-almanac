// The console at /console/ and /console/zh/ (console/scripts/build.mjs): sign-in and the one-key router. Built after
// the sections (it reads prices/v1/free-router.json from dist/) and given the shared theme and bar like the calculator.
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { THEME_CSS, THEME_HEAD_JS, HEAD_ICONS, DETAILS_JS, topBar, rootOf } from '../home.mjs';
import { walk } from './_lib.mjs';

export default async function consolePage({ dist, baseUrl }) {
  const root = join(dist, '..');
  execFileSync(process.execPath, [join(root, 'console', 'scripts', 'build.mjs')], { stdio: 'inherit', env: { ...process.env, SITE_URL: `${baseUrl}console/` } });
  const out = join(root, 'console', 'dist');
  cpSync(out, join(dist, 'console'), { recursive: true });
  rmSync(out, { recursive: true, force: true });
  for (const file of walk(join(dist, 'console')).filter((f) => f.endsWith('.html'))) {
    let html = readFileSync(file, 'utf8');
    const lang = /<html[^>]*lang="zh/i.test(html) ? 'zh' : 'en';
    const r = rootOf(lang, 'console');
    html = html.replace('<head>', `<head>\n<script>${THEME_HEAD_JS}</script>\n<link rel="preload" href="${r}_shared/source-serif-4.woff2" as="font" type="font/woff2" crossorigin>\n<style>${THEME_CSS(r)}</style>\n${HEAD_ICONS(r)}`);
    html = html.replace(/<body([^>]*)>/i, (m) => `${m}\n${topBar(lang, 'console')}`);
    html = html.replace('</body>', `<script>${DETAILS_JS}</script>\n</body>`);
    writeFileSync(file, html);
  }
}
