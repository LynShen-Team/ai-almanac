// Build dist/: v1/events.json (the push events, made from the site's change list), its schema, an Atom copy,
// and the subscribe page in English and Chinese.
//
// It reads news/v1/changes.json and the other sections from the site's dist/, so this section comes after news
// in SECTIONS. The push service reads the same change list (api/v1/changes.json) with the same rules.
import { mkdirSync, writeFileSync, copyFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, SITE_ROOT, SITE_URL, checkFeed } from './lib.mjs';
import { buildFeed } from './events.mjs';
import { renderPage } from './site.mjs';

const SITE_DIST = join(SITE_ROOT, 'dist');
const readLocal = (p) => (existsSync(join(SITE_DIST, p)) ? JSON.parse(readFileSync(join(SITE_DIST, p), 'utf8')) : null);

const changes = readLocal('news/v1/changes.json');
if (!changes) console.warn('push: news/v1/changes.json not built yet; put push after news in SECTIONS');
const data = { prices: readLocal('prices/v1/models.json'), plans: readLocal('plans/v1/plans.json'), status: readLocal('status/v1/incidents.json'), deprecations: readLocal('deprecations/v1/deprecations.json') };
const now = process.env.PUSH_NOW ? Date.parse(process.env.PUSH_NOW) : Date.now();
const feed = buildFeed({ now, changes, data, generatedAt: new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z') });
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
