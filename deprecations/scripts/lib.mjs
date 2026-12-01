// Shared helpers: paths, sources, stored vendor files, polite HTTP, dates.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/deprecations/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';
export const UA = 'AI-Almanac/1.0 (+https://loop.firmiana.si/)';
export const DAY = 86400000;

export const loadSources = () => YAML.parse(readFileSync(join(DATA, 'sources.yaml'), 'utf8'));

// Records read automatically from a vendor's page: data/vendors/<id>.json
export const vendorFile = (id) => join(DATA, 'vendors', `${id}.json`);
export function loadVendor(id) {
  const f = vendorFile(id);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
export function saveVendor(doc) {
  const text = JSON.stringify(doc, null, 2) + '\n';
  const f = vendorFile(doc.vendor);
  const old = existsSync(f) ? readFileSync(f, 'utf8') : null;
  if (old !== text) writeFileSync(f, text);
  return old !== text;
}

// Records entered by hand from official notices: data/manual/<id>.yaml
export function loadManual() {
  const dir = join(DATA, 'manual');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => ({ file: f, doc: YAML.parse(readFileSync(join(dir, f), 'utf8')) }));
}

export const today = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
// "Dec 11, 2026", "December 11, 2026", "2026-12-11", "2026年12月11日" -> "2026-12-11"; anything else -> null.
export function parseDate(s) {
  if (!s) return null;
  const t = String(s).replace(/\*|_/g, '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/) || t.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  m = t.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return ymd(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
  m = t.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})$/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) return ymd(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
  return null;
}
function ymd(y, mo, d) {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1) return null;
  return dt.toISOString().slice(0, 10);
}

// One GET at a time per host, with the stored validators; returns { status: 200|304, text, etag, last_modified }.
export async function politeGet(url, cache = {}, { tries = 3 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const headers = { 'user-agent': UA, accept: 'text/markdown,text/plain,text/html;q=0.9,*/*;q=0.5' };
      if (cache.etag) headers['if-none-match'] = cache.etag;
      if (cache.last_modified) headers['if-modified-since'] = cache.last_modified;
      const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(30000) });
      if (res.status === 304) return { status: 304, text: null, etag: cache.etag || null, last_modified: cache.last_modified || null };
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return { status: 200, text: await res.text(), etag: res.headers.get('etag'), last_modified: res.headers.get('last-modified') };
    } catch (e) {
      last = e;
      if (/HTTP 4\d\d/.test(e.message) && !/HTTP 429/.test(e.message)) break;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw last;
}

// robots.txt check for one path, for the generic user agent and ours. Minimal: Allow/Disallow prefix rules.
const robotsCache = new Map();
export async function allowedByRobots(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let text = '';
    try {
      const r = await fetch(u.origin + '/robots.txt', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
      text = r.ok ? await r.text() : '';
    } catch {
      text = '';
    }
    robotsCache.set(u.origin, parseRobots(text));
  }
  const rules = robotsCache.get(u.origin);
  const path = u.pathname + u.search;
  let best = null;
  for (const r of rules) {
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return !best || best.allow;
}
function parseRobots(text) {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].trim();
    if (k === 'user-agent') {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (k === 'allow' || k === 'disallow') && v) cur.rules.push({ allow: k === 'allow', path: v });
    }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && 'ai-almanac'.includes(a)));
  const pick = mine.length ? mine : groups.filter((g) => g.agents.includes('*'));
  return pick.flatMap((g) => g.rules);
}
