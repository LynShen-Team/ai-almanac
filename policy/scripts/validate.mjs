// Validate data/items.yaml: schema, unique ids, official hosts.
import { loadItems, validate, OFFICIAL } from './lib.mjs';

const items = loadItems();
const errors = validate('items', items);
const ids = new Set();
for (const it of items) {
  if (ids.has(it.id)) errors.push(`duplicate id ${it.id}`);
  ids.add(it.id);
  let host = '';
  try {
    host = new URL(it.url).hostname;
  } catch {}
  if (!OFFICIAL.test(host)) errors.push(`${it.id}: ${host} is not an official government or journal host`);
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${items.length} items`);
