// The push section has no hand-edited data. Check that the schema compiles and that sample change-list items
// become the expected push events.
import { checkFeed } from './lib.mjs';
import { buildFeed } from './events.mjs';

const now = Date.parse('2026-12-01T12:00:00Z');
const item = (o) => ({ status: 'confirmed', provider: 'acme', source_url: 'https://acme.example/pricing', links: [], summary: null, summary_zh: null, title_zh: null, published_at: '2026-12-01T10:00:00Z', metrics: null, ...o });
const feed = buildFeed({
  now,
  generatedAt: '2026-12-01T12:00:00Z',
  data: { prices: { providers: [{ id: 'acme', name: 'Acme', name_zh: 'Acme' }] } },
  changes: {
    items: [
      item({ id: 'prices:price-change:acme/one', type: 'price-change', title: 'One: price changed', title_zh: 'One 调价', metrics: { old: { input: 2, output: 8 }, new: { input: 1, output: 8 } } }),
      item({ id: 'status:incident-opened:acme/1', type: 'incident-opened', title: 'Acme: errors', metrics: { severity: 'major', components: ['Chat'] } }),
      item({ id: 'status:incident-opened:acme/2', type: 'incident-opened', title: 'Acme: API errors', metrics: { severity: 'major', components: ['Acme API'] } }),
      item({ id: 'u1', type: 'new-model', title: 'Seen', status: 'unconfirmed' }),
    ],
  },
});
const errors = checkFeed(feed);
const got = feed.events.map((e) => `${e.id}:${e.type}:${e.change ?? e.phase}`).sort().join(' ');
if (got !== 'prices:price-change:acme/one:price:cut status:incident-opened:acme/2:outage:opened') errors.push(`unexpected events: ${got}`);
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log('ok: feed schema and event rules');
