// JSON Schema validation for the per-provider files and the built dataset.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT } from './lib.mjs';

const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
const load = (f) => JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
const provider = ajv.compile(load('provider.schema.json'));
const dataset = ajv.compile(load('incidents.schema.json'));

const fmt = (errs) => (errs || []).map((e) => `${e.instancePath || '/'} ${e.message}`);

export function validateProviderDoc(doc) {
  return provider(doc) ? [] : fmt(provider.errors);
}

export function validateDataset(doc) {
  return dataset(doc) ? [] : fmt(dataset.errors);
}
