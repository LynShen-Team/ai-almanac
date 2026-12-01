// Validate data/batches/*.json: schema, file names, and that official numbers run without gaps across batches.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BATCH_DIR } from './lib.mjs';
import { validate } from './schema.mjs';

const errors = [];
const seqs = new Map();
let n = 0;
for (const f of readdirSync(BATCH_DIR).filter((x) => x.endsWith('.json')).sort()) {
  const doc = JSON.parse(readFileSync(join(BATCH_DIR, f), 'utf8'));
  for (const e of validate('batch', doc)) errors.push(`${f}: ${e}`);
  if (`${doc.batch}.json` !== f) errors.push(`${f}: batch field is ${doc.batch}`);
  for (const r of doc.records || []) {
    const k = `${r.kind}:${r.scene || ''}`;
    if (!seqs.has(k)) seqs.set(k, []);
    seqs.get(k).push(r.seq);
  }
  n += doc.records?.length || 0;
}
for (const [k, list] of seqs) {
  list.sort((a, b) => a - b);
  for (let i = 0; i < list.length; i++) if (list[i] !== i + 1) {
    errors.push(`${k}: official numbers should run 1..${list.length}; found ${list[i]} at position ${i + 1}`);
    break;
  }
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${n} records`);
