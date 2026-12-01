// The API has no source data of its own; check that its schemas compile together with the ones they reference.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..');
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, strictTypes: false });
addFormats(ajv);
for (const f of ['prices/schema/models.schema.json', 'prices/schema/offers.schema.json', 'status/schema/incidents.schema.json', 'plans/schema/plans.schema.json', 'news/schema/news.schema.json', 'news/schema/events.schema.json', 'news/schema/events-source.schema.json', 'news/schema/sources.schema.json'])
  ajv.addSchema(JSON.parse(readFileSync(join(REPO, f), 'utf8')));
const files = readdirSync(join(ROOT, 'schema'));
for (const f of files) ajv.addSchema(JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8')));
for (const f of files) ajv.getSchema(JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8')).$id);
console.log(`ok (${files.length} schemas)`);
