// Polite HTTP for the readers of public sources: a clear User-Agent, one request at a time per host with a minimum
// gap, conditional requests (ETag / Last-Modified kept in a small JSON file), and exponential back-off on 429/5xx.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const UA = 'AI-Almanac/1.0 (+https://loop.firmiana.si/)';

const hosts = new Map(); // host -> { chain: Promise, last: ms }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function validatorStore(file) {
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  return {
    get: (url) => data[url],
    set: (url, v) => (v ? (data[url] = v) : delete data[url]),
    save: () => writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(data).sort()), null, 2) + '\n'),
  };
}

// Returns { status, body, notModified }. body is parsed JSON when as === 'json'. With a validator store, a 304
// comes back as { notModified: true } and the caller keeps its stored data.
export async function politeGet(url, { as = 'json', gapMs = 1000, tries = 4, store = null, headers = {} } = {}) {
  const host = new URL(url).host;
  const h = hosts.get(host) || { chain: Promise.resolve(), last: 0 };
  hosts.set(host, h);
  const run = h.chain.then(async () => {
    let last;
    for (let i = 0; i < tries; i++) {
      const wait = h.last + gapMs - Date.now();
      if (wait > 0) await sleep(wait);
      const hdr = { 'user-agent': UA, accept: as === 'json' ? 'application/json' : '*/*', ...headers };
      const v = store?.get(url);
      if (v?.etag) hdr['if-none-match'] = v.etag;
      if (v?.lastModified) hdr['if-modified-since'] = v.lastModified;
      try {
        const res = await fetch(url, { headers: hdr, signal: AbortSignal.timeout(45000), redirect: 'follow' });
        h.last = Date.now();
        if (res.status === 304) return { status: 304, notModified: true, body: null };
        if (res.status === 429 || res.status >= 500) {
          const ra = Number(res.headers.get('retry-after'));
          throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { retryAfter: ra > 0 ? ra * 1000 : 0 });
        }
        if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { fatal: true });
        const text = await res.text();
        store?.set(url, res.headers.get('etag') || res.headers.get('last-modified') ? { etag: res.headers.get('etag') || undefined, lastModified: res.headers.get('last-modified') || undefined } : null);
        if (as !== 'json') return { status: res.status, body: text, headers: res.headers };
        try {
          return { status: res.status, body: JSON.parse(text), headers: res.headers };
        } catch {
          throw Object.assign(new Error(`not JSON: ${url}`), { fatal: true });
        }
      } catch (e) {
        h.last = Date.now();
        last = e;
        if (e.fatal) break;
        await sleep(Math.max(e.retryAfter || 0, 2000 * 2 ** i));
      }
    }
    throw last;
  });
  h.chain = run.catch(() => {});
  return run;
}

// Shorten a source-provided abstract to its first sentence or two, at most `max` characters.
export function shortAbstract(text, max = 280) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const sentences = t.match(/[^.!?。！？]+[.!?。！？]+(?=\s|$)|[^.!?。！？]+$/g) || [t];
  let out = '';
  for (const s of sentences) {
    const next = (out ? out + ' ' : '') + s.trim();
    if (next.length > max) break;
    out = next;
    if (out.length > max * 0.55) break;
  }
  if (!out) out = t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return out;
}

// JSON with one record per line: small files and readable diffs for lists that a job rewrites often.
export function linesJSON(doc, listKey) {
  const { [listKey]: list, ...head } = doc;
  const h = Object.entries(head).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v, null, 1).replace(/\n/g, '\n ')},\n`).join('');
  return `{\n${h} "${listKey}": [\n${list.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n ]\n}\n`;
}
