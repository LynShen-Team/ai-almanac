// Validate the news section's source data: events.yaml, sources.json, the recorded change log and the signals store.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT, DATA } from './lib.mjs';

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const ids = {};
for (const f of readdirSync(join(ROOT, 'schema'))) {
  const s = JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
  ajv.addSchema(s);
  ids[f] = s.$id;
}
let errors = 0;
function check(label, schema, data) {
  const v = ajv.getSchema(ids[schema]);
  if (!v(data)) {
    errors += v.errors.length;
    for (const e of v.errors.slice(0, 20)) console.error(`✗ ${label} ${e.instancePath} ${e.message}`);
  }
}
const events = YAML.parse(readFileSync(join(DATA, 'events.yaml'), 'utf8'), { schema: 'core' }) || [];
check('events.yaml', 'events-source.schema.json', events);
const seen = new Set();
for (const e of events) {
  if (seen.has(e.id)) (errors++, console.error(`✗ events.yaml: duplicate id ${e.id}`));
  seen.add(e.id);
  if (e.ends_at && e.ends_at < e.starts_at) (errors++, console.error(`✗ events.yaml: ${e.id} ends before it starts`));
}
const releases = YAML.parse(readFileSync(join(DATA, 'releases.yaml'), 'utf8'), { schema: 'core' }) || [];
check('releases.yaml', 'releases-source.schema.json', releases);
const rk = new Set();
for (const r of releases) {
  const k = `${r.provider}/${r.id}`;
  if (rk.has(k)) (errors++, console.error(`✗ releases.yaml: duplicate ${k}`));
  rk.add(k);
}
const cfg = JSON.parse(readFileSync(join(DATA, 'sources.json'), 'utf8'));
const { $comment, ...rest } = cfg;
check('sources.json', 'sources.schema.json', { schema: 'https://x/', version: 1, generated_at: '2026-01-01T00:00:00Z', license: 'CC-BY-4.0', status: [], ...rest });
for (const s of cfg.signals) {
  for (const p of [s.provider, ...Object.values(s.map || {}), ...Object.values(s.orgs || {})].filter(Boolean))
    if (!cfg.providers[p]) (errors++, console.error(`✗ sources.json: ${s.id} names unknown provider ${p}`));
}
for (const [id, p] of Object.entries(cfg.providers)) {
  for (const k of ['ids', 'names']) {
    try {
      if (p[k]) new RegExp(p[k]);
    } catch (e) {
      errors++;
      console.error(`✗ sources.json: providers.${id}.${k}: ${e.message}`);
    }
  }
}
if (existsSync(join(DATA, 'changes.json'))) check('changes.json', 'news.schema.json', JSON.parse(readFileSync(join(DATA, 'changes.json'), 'utf8')));
if (existsSync(join(DATA, 'signals.json'))) check('signals.json', 'signals.schema.json', JSON.parse(readFileSync(join(DATA, 'signals.json'), 'utf8')));
if (errors) process.exit(1);
console.log(`ok (${events.length} events, ${cfg.signals.length} signal sources)`);
