// Shared helpers for the policy section.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/policy/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

// Official hosts only: government sites and official journals.
export const OFFICIAL = /(^|\.)(gov\.cn|npc\.gov\.cn|cac\.gov\.cn|tc260\.org\.cn|europa\.eu|whitehouse\.gov|federalregister\.gov|congress\.gov|govinfo\.gov|[a-z]+\.gov)$/;

export const loadItems = () => YAML.parse(readFileSync(join(ROOT, 'data', 'items.yaml'), 'utf8'), { schema: 'core' }) || [];

const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
const load = (f) => JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
ajv.addSchema(load('items.schema.json'));
const compiled = { items: ajv.getSchema('https://loop.firmiana.si/policy/v1/items.schema.json'), dataset: ajv.compile(load('policy.schema.json')) };
const fmt = (errs) => (errs || []).map((e) => `${e.instancePath || '/'} ${e.message}`);
export const validate = (kind, doc) => (compiled[kind](doc) ? [] : fmt(compiled[kind].errors));
