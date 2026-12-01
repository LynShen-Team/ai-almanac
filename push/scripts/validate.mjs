// The push section has no hand-edited data. Check that the schema compiles and that a sample feed passes it.
import { checkFeed } from './lib.mjs';
import { buildFeed } from './events.mjs';

const now = Date.parse('2026-12-01T12:00:00Z');
const model = (price) => ({ key: 'acme/one', provider: 'acme', name: 'One', release_date: '2026-11-30', context_window: 128000, status: 'active', sources: { pricing: 'https://acme.example/pricing' }, prices: [{ tier: 'standard', region: null, when: null, currency: 'USD', input: price, output: price * 4, source: 'https://acme.example/pricing' }] });
const feed = buildFeed({
  now,
  cur: { prices: { providers: [{ id: 'acme', name: 'Acme', name_zh: 'Acme' }], models: [model(1)] } },
  prev: { prices: { models: [model(2)] } },
  base: 'https://loop.firmiana.si/',
  generatedAt: '2026-12-01T12:00:00Z',
});
const errors = checkFeed(feed);
if (feed.events.length !== 1 || feed.events[0].type !== 'price' || !feed.events[0].title.zh.includes('降价')) errors.push('sample price cut not found');
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log('ok: feed schema and event rules');
