// Paths, loading the stored data and schema validation for the papers section.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/papers/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

export const SOURCES = [
  { id: 'hf-daily-papers', name: 'Hugging Face Daily Papers', url: 'https://huggingface.co/papers', terms: 'Public API (huggingface.co/api/daily_papers); robots.txt allows all.' },
  { id: 'arxiv', name: 'arXiv new submissions (cs.AI, cs.CL, cs.LG)', url: 'https://rss.arxiv.org/rss/cs.AI+cs.CL+cs.LG', terms: 'Official arXiv RSS; arXiv metadata is CC0. Links go to arxiv.org.' },
];

const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
export function loadHf() {
  const dir = join(DATA, 'hf');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().map((f) => json(join(dir, f)));
}
export function loadArxiv() {
  const f = join(DATA, 'arxiv', 'latest.json');
  return existsSync(f) ? json(f) : null;
}

const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
for (const f of ['hf-day.schema.json', 'arxiv-day.schema.json', 'papers.schema.json']) ajv.addSchema(json(join(ROOT, 'schema', f)));
const fmt = (v) => (v.errors || []).map((e) => `${e.instancePath || '/'} ${e.message}`);
export function check(id, doc) {
  const v = ajv.getSchema(`https://loop.firmiana.si/papers/v1/${id}.schema.json`);
  return v(doc) ? [] : fmt(v);
}
