// Helpers shared by the post-build steps in this folder (files starting with _ are not run as steps).
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function readJson(dist, p) {
  const f = join(dist, p);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const SYMBOL = { USD: '$', CNY: '¥', EUR: '€' };

// The main price of a model: standard tier, no region, no token band or time window. Falls back to the first row.
export function mainRow(m) {
  return m.prices.find((r) => r.tier === 'standard' && !r.region && !r.when) || m.prices[0] || null;
}

export function num(x) {
  if (x === null || x === undefined) return '';
  return String(Math.round(x * 10000) / 10000);
}

export function money(x, cur) {
  if (x === null || x === undefined) return '';
  return (SYMBOL[cur] || cur + ' ') + num(x);
}

export function tokens(n) {
  if (!n) return '';
  if (n >= 1e6) return Math.round((n / 1e6) * 100) / 100 + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K';
  return String(n);
}

export const isCurrent = (m) => m.status === 'active' || m.status === 'preview';

// Markdown table cell: no pipes or line breaks.
export const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

export const day = (iso) => (iso ? String(iso).slice(0, 10) : '');
