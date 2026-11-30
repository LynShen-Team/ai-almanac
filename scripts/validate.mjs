// Validate data/sources.yaml and every data/incidents/<provider>.json against the schema.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, loadSources } from './lib.mjs';
import { validateProviderDoc } from './schema.mjs';
import { ADAPTERS } from './adapters.mjs';

const errors = [];
const sources = loadSources();
const ids = new Set();
for (const s of sources) {
  if (!/^[a-z0-9-]+$/.test(s.id || '')) errors.push(`sources.yaml: bad id ${s.id}`);
  if (ids.has(s.id)) errors.push(`sources.yaml: duplicate id ${s.id}`);
  ids.add(s.id);
  if (!s.name) errors.push(`sources.yaml: ${s.id} has no name`);
  if (s.status_page === null) {
    if (!s.note?.en || !s.note?.zh) errors.push(`sources.yaml: ${s.id} has no status page, so it needs a note in en and zh`);
  } else {
    if (!ADAPTERS[s.adapter]) errors.push(`sources.yaml: ${s.id} has unknown adapter ${s.adapter}`);
    try {
      new RegExp(s.api || '.');
    } catch (e) {
      errors.push(`sources.yaml: ${s.id} api pattern: ${e.message}`);
    }
  }
}
let n = 0;
for (const f of readdirSync(join(DATA, 'incidents')).filter((x) => x.endsWith('.json'))) {
  const doc = JSON.parse(readFileSync(join(DATA, 'incidents', f), 'utf8'));
  for (const e of validateProviderDoc(doc)) errors.push(`${f}: ${e}`);
  if (doc.provider + '.json' !== f) errors.push(`${f}: provider field is ${doc.provider}`);
  if (!ids.has(doc.provider)) errors.push(`${f}: provider not in sources.yaml`);
  const seen = new Set();
  for (const i of doc.incidents || []) {
    if (seen.has(i.id)) errors.push(`${f}: duplicate incident id ${i.id}`);
    seen.add(i.id);
    if (i.resolved_at && i.resolved_at < i.started_at) errors.push(`${f}: ${i.id} ends before it starts`);
  }
  n += doc.incidents?.length || 0;
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${sources.length} providers, ${n} incidents`);
