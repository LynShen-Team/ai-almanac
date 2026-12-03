// Free API quotas (sign-up credits, free tiers, free models): data/free/<provider>.yaml → v1/free.json.
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT, loadFile, utcToday } from '../lib.mjs';

export const FREE_DIR = join(ROOT, 'data', 'free');

let validator;
function schemaValidator() {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
    addFormats(ajv);
    validator = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'free-source.schema.json'), 'utf8')));
  }
  return validator;
}

function hostAllowed(url, domains) {
  try {
    const host = new URL(url).hostname;
    return domains.some((d) => host === d || host.endsWith('.' + d));
  } catch {
    return false;
  }
}

export function checkFree(doc, file, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const where = 'free/' + basename(file);
  const errors = [];
  const validate = schemaValidator();
  if (!validate(doc)) {
    for (const e of validate.errors) errors.push(`${where}: ${e.instancePath || '/'} ${e.message}`);
    return errors;
  }
  const p = doc.provider;
  if (basename(file, '.yaml') !== p.id) errors.push(`${where}: file name must be ${p.id}.yaml`);
  if (!hostAllowed(p.website, p.domains)) errors.push(`${where}: website is not on an official domain`);
  const ids = new Set();
  for (const o of doc.offers) {
    const at = `${where}: ${o.id}`;
    if (ids.has(o.id)) errors.push(`${at}: id used twice`);
    ids.add(o.id);
    if (!hostAllowed(o.source, p.domains)) errors.push(`${at}: source ${o.source} is not on an official domain`);
    if (o.verified > today) errors.push(`${at}: verified date is in the future`);
    if ((o.amount ?? null) !== null && !o.amount_unit) errors.push(`${at}: amount needs amount_unit`);
    if (o.from && o.until && o.from > o.until) errors.push(`${at}: from is after until`);
  }
  if (doc.api) {
    for (const k of ['key_url', 'base_url']) if (!hostAllowed(doc.api[k], p.domains)) errors.push(`${where}: api.${k} is not on an official domain`);
    if (!hostAllowed(doc.api.terms.url, p.domains)) errors.push(`${where}: api.terms.url is not on an official domain`);
    if (doc.api.verified && doc.api.verified > today) errors.push(`${where}: api.verified is in the future`);
  }
  return errors;
}

// v1/free-router.json: what the Loop router needs to call each provider's free models with one key.
// pool: true only where the provider's terms let an app serve its users with its own key.
export function buildRouter(docs, { generatedAt }) {
  const providers = docs
    .filter((d) => d.api)
    .map(({ provider: p, api: a }) => ({
      id: p.id,
      name: p.name,
      name_zh: p.name_zh ?? null,
      region: p.region,
      key_url: a.key_url,
      base_url: a.base_url.replace(/\/$/, ''),
      env: a.env ?? [p.id.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_API_KEY'],
      ...(a.headers ? { headers: a.headers } : {}),
      models: a.models.map((m, i) => ({ id: m.id, rank: m.rank ?? 100 + i })),
      limits: a.limits ?? null,
      free_summary: a.summary ?? null,
      terms: a.terms,
      pool: a.terms.verdict === 'allows_proxy_own_app' && a.terms.pool !== false,
    }))
    .sort((a, b) => Math.min(...a.models.map((m) => m.rank)) - Math.min(...b.models.map((m) => m.rank)) || a.id.localeCompare(b.id));
  return { schema: 'https://loop.firmiana.si/prices/v1/free-router.schema.json', version: 1, generated_at: generatedAt, license: 'CC-BY-4.0', providers };
}

export function loadFree() {
  let names = [];
  try {
    names = readdirSync(FREE_DIR).filter((f) => f.endsWith('.yaml')).sort();
  } catch {
    /* none yet */
  }
  const docs = [];
  const errors = [];
  for (const n of names) {
    const file = join(FREE_DIR, n);
    let doc;
    try {
      doc = loadFile(file);
    } catch (e) {
      errors.push(`free/${n}: YAML error: ${e.message}`);
      continue;
    }
    const errs = checkFree(doc, file);
    errors.push(...errs);
    if (!errs.length) docs.push(doc);
  }
  return { docs, errors };
}

const KIND_ORDER = ['free_model', 'free_tier', 'signup_credit', 'trial_credit', 'promo'];

// Offers in force today; expired promotions drop out on their own.
export function buildFree(docs, { homepage, repository, generatedAt, rank = () => 0 }) {
  const today = utcToday();
  const sorted = [...docs].sort((a, b) => rank(a.provider.id) - rank(b.provider.id) || a.provider.id.localeCompare(b.provider.id));
  const providers = [];
  const offers = [];
  for (const { provider: p, offers: list } of sorted) {
    const live = list
      .filter((o) => (!o.from || o.from <= today) && (!o.until || o.until >= today))
      .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
    if (!live.length) continue;
    providers.push({ id: p.id, name: p.name, name_zh: p.name_zh ?? null, region: p.region, website: p.website, offer_count: live.length });
    for (const o of live) {
      offers.push({
        key: `${p.id}/${o.id}`,
        provider: p.id,
        id: o.id,
        kind: o.kind,
        title: o.title,
        amount: o.amount ?? null,
        amount_unit: o.amount_unit ?? null,
        per: o.per ?? null,
        validity_days: o.validity_days ?? null,
        models: o.models ?? [],
        limits: o.limits ?? [],
        conditions: o.conditions ?? [],
        from: o.from ?? null,
        until: o.until ?? null,
        note: o.note ?? null,
        source: o.source,
        verified: o.verified,
      });
    }
  }
  return {
    schema: 'https://loop.firmiana.si/prices/v1/free.schema.json',
    version: 1,
    generated_at: generatedAt,
    license: 'CC-BY-4.0',
    homepage,
    repository,
    providers,
    offers,
  };
}
