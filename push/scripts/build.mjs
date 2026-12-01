// Build dist/: v1/events.json (the change feed the push service reads), its schema, an Atom copy, and the
// subscribe page in English and Chinese.
//
// It reads the other sections from the site's dist/ (so this section must come after them in SECTIONS) and the
// copy that is live on the site now, to find what changed. Without network the live copy is skipped: dated events
// (outages, deprecations) still come out, price and new-model events wait for the next build.
// Env: PUSH_PREV=<url or directory> to compare with another copy, PUSH_PREV=none to skip.
import { mkdirSync, writeFileSync, copyFileSync, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_ROOT, SITE_URL, BASE_URL, checkFeed, checkEvent } from './lib.mjs';
import { buildFeed } from './events.mjs';
import { renderPage } from './site.mjs';
import { UA } from '../../scripts/lib/polite-fetch.mjs';

const SITE_DIST = join(SITE_ROOT, 'dist');
const FILES = { prices: 'prices/v1/models.json', plans: 'plans/v1/plans.json', status: 'status/v1/incidents.json', deprecations: 'deprecations/v1/deprecations.json' };
const readLocal = (p) => (existsSync(join(SITE_DIST, p)) ? JSON.parse(readFileSync(join(SITE_DIST, p), 'utf8')) : null);

async function readPrev(p) {
  const src = process.env.PUSH_PREV || BASE_URL;
  if (src === 'none') return null;
  if (!/^https?:\/\//.test(src)) {
    const f = join(src, p);
    return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  }
  try {
    const res = await fetch(src.replace(/\/?$/, '/') + p, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const cur = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readLocal(p)]));
if (!cur.prices || !cur.status) console.warn('push: prices or status not built yet; put push after them in SECTIONS');
const [prevPrices, prevPlans, prevFeed] = await Promise.all([readPrev(FILES.prices), readPrev(FILES.plans), readPrev('push/v1/events.json')]);
if (!prevPrices) console.warn('push: live copy not available; price and new-model events skipped this time');

// Events written by other sections (for example livestreams).
const extra = [];
for (const dir of existsSync(SITE_DIST) ? readdirSync(SITE_DIST) : []) {
  const f = join(SITE_DIST, dir, 'v1', 'push-events.json');
  if (!existsSync(f)) continue;
  for (const e of JSON.parse(readFileSync(f, 'utf8')).events || []) {
    const errs = checkEvent({ vendor_name: { en: e.vendor, zh: e.vendor }, summary: null, page: null, change: null, subject: null, phase: null, ref: null, ...e });
    if (errs.length) console.warn(`push: skipped ${dir} event ${e.id}: ${errs[0]}`);
    else extra.push(e);
  }
}

const now = process.env.PUSH_NOW ? Date.parse(process.env.PUSH_NOW) : Date.now();
const feed = buildFeed({
  now,
  cur,
  prev: { prices: prevPrices, plans: prevPlans },
  prevFeed: prevFeed?.version === 1 ? prevFeed : null,
  extra,
  base: BASE_URL,
  generatedAt: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z'),
});
const errors = checkFeed(feed);
if (errors.length) {
  for (const e of errors.slice(0, 20)) console.error('✗ ' + e);
  process.exit(1);
}

const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'v1'), { recursive: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'v1', 'events.json'), JSON.stringify(feed));
copyFileSync(join(ROOT, 'schema', 'events.schema.json'), join(DIST, 'v1', 'events.schema.json'));

// Atom, for feed readers.
const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const typeZh = Object.fromEntries(feed.types.map((t) => [t.id, t.zh]));
const atom = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Loop</title>
<id>${SITE_URL}v1/events.xml</id>
<link rel="self" href="${SITE_URL}v1/events.xml"/>
<link href="${SITE_URL}zh/"/>
<updated>${feed.generated_at}</updated>
${feed.events
  .slice(0, 100)
  .map(
    (e) => `<entry><id>${x(SITE_URL + 'v1/events.json#' + e.id)}</id><title>[${x(typeZh[e.type])}] ${x(e.vendor_name.zh)}：${x(e.title.zh)}</title><updated>${e.time}</updated><link href="${x(e.url)}"/>${e.summary ? `<summary>${x(e.summary.zh)}</summary>` : ''}<author><name>${x(e.vendor_name.en)}</name></author></entry>`,
  )
  .join('\n')}
</feed>
`;
writeFileSync(join(DIST, 'v1', 'events.xml'), atom);

writeFileSync(join(DIST, 'index.html'), renderPage(feed, 'en'));
writeFileSync(join(DIST, 'zh', 'index.html'), renderPage(feed, 'zh'));
const n = (t) => feed.events.filter((e) => e.type === t).length;
console.log(`built: ${feed.events.length} events (new ${n('new')}, price ${n('price')}, retire ${n('retire')}, outage ${n('outage')}, live ${n('live')}) → ${SITE_URL}`);
