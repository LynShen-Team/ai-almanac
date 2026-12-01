// Static pages next to the main prices app: /prices/<name>.html and /prices/zh/<name>.html. Plain HTML and a few
// lines of script, so they read without JavaScript. The site build adds the shared theme and top bar.
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../lib.mjs';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const SYMBOL = { USD: '$', CNY: '¥', EUR: '€' };

export function num(v) {
  if (v === 0) return '0';
  if (v >= 100) return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (v >= 1) return String(+v.toFixed(2));
  return String(+v.toPrecision(2));
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

// Provider mark from prices/site/icons when there is one.
const ICONS = join(ROOT, 'site', 'icons');
const MONO = new Set(['anthropic', 'openai', 'xai', 'moonshot', 'xiaomi', 'ai21', 'reka', 'liquid', 'inception', 'groq', 'openrouter']);
export function logo(id, base, size = 18) {
  if (!existsSync(join(ICONS, `${id}.svg`))) return `<span class="lg" style="width:${size}px;height:${size}px"></span>`;
  return `<img class="lg${MONO.has(id) ? ' lg--mono' : ''}" src="${base}icons/${id}.svg" alt="" width="${size}" height="${size}" decoding="async" loading="lazy">`;
}

export const BASE_CSS = `*{box-sizing:border-box}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
a{color:inherit;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}
a:hover{text-decoration-color:currentColor}
[hidden]{display:none!important}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.ph{padding-block:clamp(28px,5vh,48px) 12px;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 32px}
.ph h1{font:600 clamp(30px,4vw,44px)/1.1 var(--aa-serif);letter-spacing:-.015em;margin:0 0 8px}
.ph p{margin:0;color:var(--aa-ink-2);max-width:44em}
.crumb{font-size:13px;color:var(--aa-ink-3);margin-bottom:10px}
.crumb a{color:inherit}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:14px 0}
.q{position:relative;flex:1 1 220px;max-width:300px}
.q svg{position:absolute;left:13px;top:50%;translate:0 -50%;color:var(--aa-ink-3)}
.q input{width:100%;height:36px;padding:0 14px 0 36px;border:1px solid var(--aa-rule-2);border-radius:999px;background:var(--aa-card);color:inherit;font:inherit;font-size:14px;outline:none}
.q input:focus{border-color:var(--aa-ink)}
.seg{display:inline-flex;max-width:100%;overflow-x:auto;scrollbar-width:none;gap:2px;padding:3px;border-radius:999px;background:var(--aa-bg-2);border:1px solid var(--aa-rule)}
.seg button,.seg a{height:30px;padding:0 13px;border:0;border-radius:999px;background:none;color:var(--aa-ink-2);font:500 13.5px/30px var(--aa-sans);text-decoration:none;cursor:pointer;white-space:nowrap}
.seg [aria-pressed=true],.seg [aria-current=true]{background:var(--aa-card);color:var(--aa-ink);box-shadow:0 1px 2px rgb(0 0 0 / 10%),0 0 0 1px var(--aa-rule)}
.box{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:16px;box-shadow:var(--aa-shadow)}
.lg{display:inline-block;flex:none;vertical-align:-3px}
:root[data-theme=dark] .lg--mono{filter:invert(1)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .lg--mono{filter:invert(1)}}
.mut{color:var(--aa-ink-3)}
code{font:12px/1.5 var(--aa-mono)}
.foot{margin-block:28px 40px;font-size:12.5px;color:var(--aa-ink-3)}
.foot a{color:inherit}
.dt{width:100%;border-collapse:collapse;font-size:13.5px}
.dt th{text-align:left;font-weight:600;font-size:12px;color:var(--aa-ink-3);padding:8px 10px;border-bottom:1px solid var(--aa-rule-2)}
.dt td{padding:8px 10px;border-bottom:1px solid var(--aa-rule);vertical-align:top}
.dt tr:last-child td{border-bottom:0}
.dt .n{text-align:right;white-space:nowrap}
.dtw{overflow-x:auto}
@media (prefers-reduced-motion:no-preference){details[open]>.det{animation:open .32s var(--aa-ease)}}
@keyframes open{from{opacity:0;transform:translateY(-4px)}}`;

export const SEARCH_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

// Writes <dist>/<name>.html and <dist>/zh/<name>.html. `build(lang, base)` returns { title, desc, css, body, js }.
export function writePages({ dist, siteUrl, name, build }) {
  for (const lang of ['en', 'zh']) {
    const base = lang === 'en' ? '' : '../';
    const p = build(lang, base);
    const url = `${siteUrl}${lang === 'zh' ? 'zh/' : ''}${name}.html`;
    const html = `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(siteUrl)}${name}.html">
<link rel="alternate" hreflang="zh-CN" href="${esc(siteUrl)}zh/${name}.html">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta name="color-scheme" content="light dark">
<style>${BASE_CSS}
${p.css}</style>
</head>
<body>
${p.body}
${p.js ? `<script>${p.js}</script>` : ''}
</body>
</html>
`;
    const dir = lang === 'zh' ? join(dist, 'zh') : dist;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${name}.html`), html);
  }
}

// Page header with a way back to the main prices page and to the same page in the other language.
export function header({ lang, base, name, h1, lede, back }) {
  const other = lang === 'zh' ? `../${name}.html` : `zh/${name}.html`;
  return `<header class="wrap ph"><div><p class="crumb"><a href="${base || './'}">${esc(back)}</a> · <a href="${other}" hreflang="${lang === 'zh' ? 'en' : 'zh-CN'}">${lang === 'zh' ? 'English' : '中文'}</a></p><h1>${esc(h1)}</h1><p>${esc(lede)}</p></div></header>`;
}
