// JSON Schema validation for batch files and the built dataset.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT } from './lib.mjs';

const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
const load = (f) => JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
const compiled = { batch: ajv.compile(load('batch.schema.json')), dataset: ajv.compile(load('filings.schema.json')) };
const fmt = (errs) => (errs || []).map((e) => `${e.instancePath || '/'} ${e.message}`);
export const validate = (kind, doc) => (compiled[kind](doc) ? [] : fmt(compiled[kind].errors));
