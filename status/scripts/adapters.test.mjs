// Run with: node --test status/scripts/*.test.mjs   (CI runs it; adapters are tested on saved feed snippets, no network)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseXai } from './adapters.mjs';

const item = (title, guid, status, resolved, pub, sev = 'disruption') => `<item>
  <title>${title}</title><link>https://status.x.ai/x/${guid}</link><guid isPermaLink="false">${guid}</guid>
  <description><![CDATA[<h3>Status: ${status}</h3><p>Severity: ${sev}</p>${resolved ? `<p>Resolved: ${resolved}</p>` : ''}]]></description>
  <pubDate>${pub}</pubDate><category>${sev}</category></item>`;
const feed = (...items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items.join('')}</channel></rss>`;

test('an open incident has no resolved_at', () => {
  const { incidents } = parseXai(feed(item('[Origin] Webhooks impacted', 'ps_1', 'INVESTIGATING', null, 'Mon, 30 Nov 2026 15:12:35 GMT')));
  assert.equal(incidents.length, 1);
  assert.equal(incidents[0].resolved_at, null);
  assert.deepEqual(incidents[0].components, ['Origin']);
  assert.equal(incidents[0].severity, 'major');
});

test('the same incident marked RESOLVED later gets its resolved_at', () => {
  const { incidents } = parseXai(feed(item('[Origin] Webhooks impacted', 'ps_1', 'RESOLVED', 'Tue, 01 Dec 2026 16:29:05 GMT', 'Mon, 30 Nov 2026 15:12:35 GMT')));
  assert.equal(incidents[0].id, 'ps_1');
  assert.equal(incidents[0].resolved_at, '2026-12-01T16:29:05Z');
  assert.equal(incidents[0].started_at, '2026-11-30T15:12:35Z');
});

test('one incident listed under several components becomes one record', () => {
  const { incidents } = parseXai(
    feed(
      item('[Grok API] Elevated errors', 'ps_2', 'RESOLVED', 'Tue, 01 Dec 2026 10:00:00 GMT', 'Tue, 01 Dec 2026 09:00:00 GMT', 'outage'),
      item('[Grok Build] Elevated errors', 'ps_2', 'RESOLVED', 'Tue, 01 Dec 2026 10:00:00 GMT', 'Tue, 01 Dec 2026 09:00:00 GMT', 'outage'),
    ),
  );
  assert.equal(incidents.length, 1);
  assert.deepEqual(incidents[0].components.sort(), ['Grok API', 'Grok Build']);
  assert.equal(incidents[0].severity, 'critical');
});

test('maintenance items are skipped', () => {
  const { incidents } = parseXai(feed(item('[Grok API] Planned work', 'ps_3', 'SCHEDULED', null, 'Tue, 01 Dec 2026 09:00:00 GMT', 'maintenance')));
  assert.equal(incidents.length, 0);
});

test('xAI: only Grok API components count as API incidents', async () => {
  const { apiMatcher } = await import('./lib.mjs');
  const isApi = apiMatcher({ api: '^Grok API' });
  assert.equal(isApi({ components: ['Origin'], title: 'Origin Webhooks and PR Page Impacted' }), false);
  assert.equal(isApi({ components: ['Grok Build and Cursor: Automations'], title: 'Elevated errors' }), false);
  assert.equal(isApi({ components: ['Grok API'], title: 'Elevated errors' }), true);
});
