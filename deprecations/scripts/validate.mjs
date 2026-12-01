// Validate data/sources.yaml, data/vendors/*.json and data/manual/*.yaml.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, loadSources, loadManual } from './lib.mjs';
import { ADAPTERS } from './adapters.mjs';
import { validate } from './schema.mjs';

const errors = [];
const sources = loadSources();
const ids = new Set();
for (const s of sources) {
  if (!/^[a-z0-9-]+$/.test(s.id || '')) errors.push(`sources.yaml: bad id ${s.id}`);
  if (ids.has(s.id)) errors.push(`sources.yaml: duplicate id ${s.id}`);
  ids.add(s.id);
  if (!s.name || !s.name_zh || !/^https:\/\//.test(s.page || '')) errors.push(`sources.yaml: ${s.id} needs name, name_zh and an https page`);
  if (s.adapter !== 'manual' && !ADAPTERS[s.adapter]) errors.push(`sources.yaml: ${s.id} has unknown adapter ${s.adapter}`);
  if (s.adapter !== 'manual' && !/^https:\/\//.test(s.url || '')) errors.push(`sources.yaml: ${s.id} needs a url to fetch`);
}
let n = 0;
for (const f of readdirSync(join(DATA, 'vendors')).filter((x) => x.endsWith('.json'))) {
  const doc = JSON.parse(readFileSync(join(DATA, 'vendors', f), 'utf8'));
  for (const e of validate('vendor', doc)) errors.push(`vendors/${f}: ${e}`);
  if (`${doc.vendor}.json` !== f) errors.push(`vendors/${f}: vendor field is ${doc.vendor}`);
  if (!ids.has(doc.vendor)) errors.push(`vendors/${f}: vendor not in sources.yaml`);
  const keys = new Set();
  for (const r of doc.records || []) {
    if (keys.has(r.key)) errors.push(`vendors/${f}: duplicate key ${r.key}`);
    keys.add(r.key);
  }
  n += doc.records?.length || 0;
}
for (const { file, doc } of loadManual()) {
  for (const e of validate('manual', doc)) errors.push(`manual/${file}: ${e}`);
  if (`${doc.vendor}.yaml` !== file) errors.push(`manual/${file}: vendor field is ${doc.vendor}`);
  const src = sources.find((s) => s.id === doc.vendor);
  if (!src) errors.push(`manual/${file}: vendor not in sources.yaml`);
  else if (src.adapter !== 'manual') errors.push(`manual/${file}: ${doc.vendor} is read automatically; fix the reader instead`);
  for (const r of doc.records || []) {
    if ((r.kind || 'model') === 'model' && !r.models?.length) errors.push(`manual/${file}: a model record has no model ids`);
    if (r.kind === 'feature' && !r.label) errors.push(`manual/${file}: a feature record needs a label`);
    if (r.announced && r.shutdown && r.shutdown < r.announced) errors.push(`manual/${file}: ${r.models?.[0]} shuts down before it was announced`);
  }
  n += doc.records?.length || 0;
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${sources.length} vendors, ${n} records`);
