// Write <section>/v1/news-items.json, the items a section offers to the site-wide latest page, and its schema.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const HERE = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(HERE, 'news-items.schema.json'), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
const validate = ajv.compile(schema);
export const WINDOW_DAYS = 30;

export function writeNewsItems(distV1, section, items, generatedAt) {
  const since = Date.parse(generatedAt) - WINDOW_DAYS * 86400000;
  const seen = new Set();
  const list = items
    .filter((i) => Date.parse(i.published_at) >= since && !seen.has(i.id) && seen.add(i.id))
    .sort((a, b) => b.published_at.localeCompare(a.published_at) || a.id.localeCompare(b.id));
  const doc = { schema: `https://loop.firmiana.si/${section}/v1/news-items.schema.json`, version: 1, generated_at: generatedAt, items: list };
  if (!validate(doc)) throw new Error(`${section} news-items: ${validate.errors.slice(0, 5).map((e) => `${e.instancePath} ${e.message}`).join('; ')}`);
  writeFileSync(join(distV1, 'news-items.json'), JSON.stringify(doc));
  writeFileSync(join(distV1, 'news-items.schema.json'), JSON.stringify({ ...schema, $id: doc.schema }, null, 2) + '\n');
  return list.length;
}
