// The control kit (scripts/ui/): tokens, styles and behaviour shared by every page. build.mjs puts UI_CSS in each
// page's <head> and UI_JS right after the bar; the home page does the same. Rules: docs/DESIGN.md.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'ui');
export const TOKENS = JSON.parse(readFileSync(join(DIR, 'tokens.json'), 'utf8'));

// "--aa-bg:#f4f1ea;…;color-scheme:light" for one theme.
export function paletteCss(mode) {
  const c = TOKENS.color[mode];
  return Object.entries(c).map(([k, v]) => `--aa-${k}:${v}`).join(';') + `;color-scheme:${mode}`;
}

const m = TOKENS.motion;
const svg = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const tick = (stroke) => svg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path d='M3.5 8.4 6.6 11.3 12.5 4.9' fill='none' stroke='${stroke}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>`);
const chev = (stroke) => svg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M3 4.5 6 7.5 9 4.5' fill='none' stroke='${stroke}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/></svg>`);

const vars = [
  ...Object.entries(TOKENS.radius).map(([k, v]) => `--k-r-${k}:${v}px`),
  `--k-h-sm:${TOKENS.size['control-sm']}px`,
  `--k-h-md:${TOKENS.size['control-md']}px`,
  `--k-h-lg:${TOKENS.size['control-lg']}px`,
  `--k-sw-w:${TOKENS.size['switch-w']}px`,
  `--k-sw-h:${TOKENS.size['switch-h']}px`,
  `--k-check:${TOKENS.size.check}px`,
  ...Object.entries(m.duration).map(([k, v]) => `--k-d-${k}:${v}ms`),
  `--k-handoff:${m.handoff}ms`,
  ...Object.entries(m.easing).map(([k, v]) => `--k-e-${k}:${v}`),
  `--k-focus-w:${TOKENS.focus.width}px`,
  `--k-focus-o:${TOKENS.focus.offset}px`,
  `--k-ring:${TOKENS.focus['ring-px']}px`,
  `--k-ring-a:${TOKENS.focus['ring-alpha'] * 100}%`,
  `--k-tick-mask:${tick('#000')}`,
  `--k-x-mask:${svg("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><path d='M2 2l6 6M8 2 2 8' stroke='#000' stroke-width='1.6' stroke-linecap='round'/></svg>")}`,
].join(';');
const still = Object.keys(m.duration).map((k) => `--k-d-${k}:0ms`).join(';') + ';--k-handoff:0ms';
// The sliding piece of a segmented control: a lighter sheet on paper; at night ink at 14 % over the trough, so it
// is lighter than the trough there too.
const themed = (mode) => `--k-thumb:${mode === 'light' ? 'var(--aa-card)' : 'color-mix(in srgb,var(--aa-ink) 14%,var(--aa-bg-2))'};--k-tick:${tick(TOKENS.color[mode].bg)};--k-chev:${chev(TOKENS.color[mode]['ink-3'])}`;

export const UI_CSS = `@property --k-ink{syntax:"<length>";inherits:false;initial-value:0px}
:root{${vars};${themed('light')}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${themed('dark')}}}
:root[data-theme=dark]{${themed('dark')}}
@media (prefers-reduced-motion:reduce){:root{${still}}}
${readFileSync(join(DIR, 'kit.css'), 'utf8')}`;

// Only what the script needs from the tokens.
const JS_TOKENS = JSON.stringify({ d: m.duration, e: m.easing, press: m['press-scale'], handoff: m.handoff });
export const UI_JS = readFileSync(join(DIR, 'kit.js'), 'utf8').replace('var T = __TOKENS__;', () => `var T = ${JS_TOKENS};`);

// Server-rendered copy button (the markup kit.css animates). `attrs` is raw attribute text, already escaped.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const COPY_ICON = `<span class="k-copy__ico" aria-hidden="true"><svg class="k-clip" viewBox="0 0 16 16"><rect x="5.5" y="5.5" width="8" height="8" rx="2"/><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/></svg><svg class="k-check" viewBox="0 0 16 16"><path d="M3.5 8.5 6.5 11.5 12.5 5"/></svg></span>`;
export function copyButtonHtml(label, done, attrs = '', cls = 'k-copy k-copy--bare') {
  return `<button type="button" class="${cls}" ${attrs}>${COPY_ICON}<span class="k-swap"><span>${esc(label)}</span><span aria-hidden="true">${esc(done)}</span></span></button>`;
}
