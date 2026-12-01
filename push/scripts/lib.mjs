// Paths and schema checks for the push section.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE_ROOT = join(ROOT, '..');
export const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/push/').replace(/\/?$/, '/');
export const BASE_URL = SITE_URL.replace(/push\/$/, '');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

// The public Telegram channel that gets every event. Set when the channel exists, e.g. 'https://t.me/<name>'.
export const PUBLIC_CHANNEL = process.env.PUSH_PUBLIC_CHANNEL || null;

export const TYPES = ['new', 'price', 'retire', 'outage', 'live'];

const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
addFormats(ajv);
ajv.addSchema(json(join(ROOT, 'schema', 'events.schema.json')));
const fmt = (v) => (v.errors || []).map((e) => `${e.instancePath || '/'} ${e.message}`);

export function checkFeed(doc) {
  const v = ajv.getSchema('https://loop.firmiana.si/push/v1/events.schema.json');
  return v(doc) ? [] : fmt(v);
}

export function checkEvent(ev) {
  const v = ajv.getSchema('https://loop.firmiana.si/push/v1/events.schema.json#/$defs/event');
  return v(ev) ? [] : fmt(v);
}
