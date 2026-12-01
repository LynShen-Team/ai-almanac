// Validate capabilities/data/*.yaml: schema, file name = id, unique model ids, and that every field is either
// given (with a source) or listed as unverified, never both.
import { loadProviders, check, MODEL_FIELDS, API_FIELDS, POLICY_FIELDS } from './lib.mjs';

const errors = [];
const ids = new Set();
let models = 0;
function coverage(where, obj, fields) {
  const un = new Set(obj?.unverified || []);
  for (const f of fields) {
    if (obj?.[f] && un.has(f)) errors.push(`${where}: ${f} has a value and is also listed as unverified`);
  }
  for (const f of un) if (!fields.includes(f)) errors.push(`${where}: unknown field ${f} in unverified`);
}
for (const { file, doc } of loadProviders()) {
  for (const e of check('provider', doc)) errors.push(`${file}: ${e}`);
  if (`${doc.id}.yaml` !== file) errors.push(`${file}: id is ${doc.id}`);
  if (ids.has(doc.id)) errors.push(`${file}: duplicate id`);
  ids.add(doc.id);
  coverage(`${file} api`, doc.api, API_FIELDS);
  coverage(`${file} data_policy`, doc.data_policy, POLICY_FIELDS);
  const mids = new Set();
  for (const m of doc.models || []) {
    if (mids.has(m.id)) errors.push(`${file}: duplicate model ${m.id}`);
    mids.add(m.id);
    coverage(`${file} ${m.id}`, m, MODEL_FIELDS);
    models++;
  }
}
if (errors.length) {
  for (const e of errors.slice(0, 40)) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${ids.size} providers, ${models} models`);
