// Paths, loading and schema validation for the capabilities section.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/capabilities/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

export const MODEL_FIELDS = ['context_window', 'max_output_tokens', 'knowledge_cutoff', 'tools', 'structured_output', 'vision', 'audio_in', 'audio_out', 'prompt_caching', 'batch', 'streaming', 'reasoning'];
export const API_FIELDS = ['openai_compatible', 'anthropic_compatible', 'batch_api', 'streaming', 'prompt_caching', 'structured_output'];
export const POLICY_FIELDS = ['trains_on_api_data', 'retention_days', 'zdr'];

export function loadProviders() {
  return readdirSync(DATA)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => ({ file: f, doc: YAML.parse(readFileSync(join(DATA, f), 'utf8')) }));
}

const json = (f) => JSON.parse(readFileSync(join(ROOT, 'schema', f), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false, allowUnionTypes: true });
addFormats(ajv);
ajv.addSchema(json('provider.schema.json'));
ajv.addSchema(json('capabilities.schema.json'));
const fmt = (v) => (v.errors || []).map((e) => `${e.instancePath || '/'} ${e.message}`);
export function check(name, doc) {
  const v = ajv.getSchema(`https://loop.firmiana.si/capabilities/v1/${name}.schema.json`);
  return v(doc) ? [] : fmt(v);
}
