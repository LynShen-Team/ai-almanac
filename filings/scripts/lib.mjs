// Shared helpers for the filings section: paths, polite HTTP, row clean-up.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const BATCH_DIR = join(DATA, 'batches');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/filings/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';
export const UA = 'AI-Almanac/1.0 (+https://loop.firmiana.si/)';
// The CAC page that carries every batch as an attachment, updated with each new batch.
export const NOTICE_URL = 'https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm';

export function loadBatches() {
  if (!existsSync(BATCH_DIR)) return [];
  return readdirSync(BATCH_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(BATCH_DIR, f), 'utf8')));
}

export async function get(url, { headers = {}, as = 'text', tries = 3 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
      if (res.status === 304) return { status: 304, headers: res.headers };
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const body = as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : await res.text();
      return { status: 200, body, headers: res.headers };
    } catch (e) {
      last = e;
      if (/HTTP 4\d\d/.test(e.message) && !/HTTP 429/.test(e.message)) break;
      await new Promise((r) => setTimeout(r, 3000 * 2 ** i));
    }
  }
  throw last;
}

const CJK = '\\u3000-\\u303f\\u3400-\\u9fff\\uff00-\\uffef';
const squeezeCjk = (s) =>
  String(s || '')
    .replace(new RegExp(`\\s+(?=[${CJK}])|(?<=[${CJK}])\\s+`, 'g'), '')
    .replace(/\s+/g, ' ')
    .trim();

// One parsed table row -> one record. Returns null for rows that are not records.
export function cleanRow(row, kind, scene) {
  const seq = Number(row.seq);
  if (!Number.isInteger(seq)) return null;
  const dateCell = String(row.date || '');
  const m = dateCell.match(/(\d{4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/);
  const date = m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
  let id = String(row.id || '').replace(/\s+/g, '');
  // A hyphen of the id sometimes lands in the date column ("-2025/1/7"); put it back before the number.
  if (/^-/.test(dateCell.replace(/\s+/g, '')) && !/-\d+(S\d+)?$/.test(id)) id = id.replace(/(\d+(S\d+)?)$/, '-$1');
  return {
    kind,
    scene: scene || (row.scene && row.scene !== '/' ? squeezeCjk(row.scene) : null),
    seq,
    region: squeezeCjk(row.region),
    name: squeezeCjk(row.name),
    org: squeezeCjk(row.org),
    id,
    date,
    late: /补登/.test(dateCell),
    // An id that does not end in its number (12 digits, or 8 digits + S + 4 for registrations) was cut off in the
    // PDF's text layer; it is kept as read and flagged.
    unverified: /^[A-Za-z].*(\d{8}S\d{4}|\d{12}|\d{8})$/.test(id) && !/(\d{8}S\d{4}|\d{12})[A-Za-z]/.test(id) ? [] : ['id'],
    ...(row.changed ? { changed: row.changed.replace(/\s+/g, '').replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/, (_, y, mo, d) => `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`) } : {}),
  };
}
