// Paths, helpers and schema validation for the open-source section.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/opensource/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

export const iso = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.\d{3}Z$/, 'Z');
};
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

const json = (f, d = null) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d);
export function loadAll() {
  const starsDir = join(DATA, 'github', 'stars');
  const snaps = existsSync(starsDir) ? readdirSync(starsDir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map((f) => json(join(starsDir, f))) : [];
  return {
    repos: json(join(DATA, 'github', 'repos.json'), { repos: [] }),
    snaps,
    hfTrending: json(join(DATA, 'hf', 'trending.json')),
    hfNew: json(join(DATA, 'hf', 'new.json')),
    ollama: json(join(DATA, 'ollama', 'library.json')),
  };
}

const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
ajv.addSchema(json(join(ROOT, 'schema', 'opensource.schema.json')));
const fmt = (v) => (v.errors || []).map((e) => `${e.instancePath || '/'} ${e.message}`);
export function check(ref, doc) {
  const v = ajv.getSchema(`https://loop.firmiana.si/opensource/v1/opensource.schema.json${ref}`);
  return v(doc) ? [] : fmt(v);
}
