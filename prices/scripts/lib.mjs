// Shared helpers: load provider YAML files and validate them (schema + cross-field checks).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PROVIDER_DIR = join(ROOT, 'data', 'providers');
export const PLATFORM_DIR = join(ROOT, 'data', 'platforms');

const PRICE_FIELDS = ['input', 'output', 'cache_write', 'cache_write_long', 'cache_read', 'cache_storage_per_hour'];
export { PRICE_FIELDS };

let validator;
function schemaValidator() {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
    addFormats(ajv);
    const schema = JSON.parse(readFileSync(join(ROOT, 'schema', 'provider.schema.json'), 'utf8'));
    validator = ajv.compile(schema);
  }
  return validator;
}

export function providerFiles(dir = PROVIDER_DIR) {
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => join(dir, f));
}

export function allFiles() {
  return [...providerFiles(PROVIDER_DIR), ...providerFiles(PLATFORM_DIR)];
}

export function loadFile(file) {
  const text = readFileSync(file, 'utf8');
  // YAML 1.2 core schema keeps dates as strings, which is what the JSON schema expects.
  return YAML.parse(text, { schema: 'core', uniqueKeys: true });
}

function hostAllowed(url, domains) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  return domains.some((d) => host === d || host.endsWith('.' + d));
}

export function utcToday() {
  return process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
}

// Rows in force on a given date (UTC, inclusive bounds).
export function effectiveRows(rows, date) {
  return rows.filter((r) => (!r.from || r.from <= date) && (!r.until || r.until >= date));
}

function rowKey(row) {
  const w = row.when || {};
  return JSON.stringify([
    row.tier || 'standard',
    row.region || '',
    row.currency,
    w.input_tokens_gt ?? null,
    w.input_tokens_lte ?? null,
    w.output_tokens_gt ?? null,
    w.output_tokens_lte ?? null,
    w.mode || '',
    w.time || '',
  ]);
}

// Returns a list of error strings for one parsed provider file.
// "today" allows one day of slack so a date written in UTC+14 still passes on a UTC machine.
export function checkProvider(doc, file, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const errors = [];
  const where = basename(file);
  const validate = schemaValidator();
  if (!validate(doc)) {
    for (const e of validate.errors) errors.push(`${where}: ${e.instancePath || '/'} ${e.message}`);
    return errors;
  }
  const p = doc.provider;
  const kind = p.kind || 'maker';
  if (basename(file, '.yaml') !== p.id) errors.push(`${where}: file name must be ${p.id}.yaml`);
  const inPlatforms = basename(dirname(file)) === 'platforms';
  if (inPlatforms !== (kind !== 'maker'))
    errors.push(`${where}: kind ${kind} files belong in data/${kind === 'maker' ? 'providers' : 'platforms'}/`);
  const domains = p.domains;
  for (const page of p.pricing_pages) {
    if (!hostAllowed(page.url, domains)) errors.push(`${where}: pricing page ${page.url} is not on an official domain`);
    for (const re of page.ignore || []) {
      try {
        new RegExp(re);
      } catch {
        errors.push(`${where}: bad ignore regex ${re}`);
      }
    }
  }
  if (!hostAllowed(p.website, domains)) errors.push(`${where}: website is not on an official domain`);

  const ids = new Map();
  const claim = (name, owner) => {
    if (ids.has(name)) errors.push(`${where}: "${name}" is used by both ${ids.get(name)} and ${owner}`);
    else ids.set(name, owner);
  };
  for (const m of doc.models) {
    const at = `${where}: ${m.id}`;
    claim(m.id, m.id);
    for (const a of m.aliases || []) {
      if (a === m.id) errors.push(`${at}: alias repeats the id`);
      else claim(a, m.id);
    }
    for (const [k, url] of Object.entries(m.sources)) {
      if (!hostAllowed(url, domains)) errors.push(`${at}: sources.${k} ${url} is not on an official domain`);
    }
    if (m.verified > today) errors.push(`${at}: verified date ${m.verified} is in the future`);
    const unverified = new Set(m.unverified || []);
    if (kind === 'maker' && !m.capabilities) errors.push(`${at}: capabilities are required in a maker file`);
    if (kind === 'maker' && m.canonical) errors.push(`${at}: canonical is only for cloud and router files`);
    if (kind !== 'maker' && !m.canonical) errors.push(`${at}: canonical (maker/id) is required in a platform file`);
    for (const f of ['context_window', 'max_output']) {
      if (m[f] !== undefined && unverified.has(f)) errors.push(`${at}: ${f} has a value but is listed as unverified`);
    }
    for (const [cap, v] of Object.entries(m.capabilities || {})) {
      if (v !== null && unverified.has(cap)) errors.push(`${at}: capability ${cap} is set but listed as unverified`);
    }
    const byKey = new Map();
    for (const [i, row] of m.prices.entries()) {
      const rat = `${at}: prices[${i}]`;
      const key = rowKey(row);
      const span = [row.from || '0000-00-00', row.until || '9999-12-31'];
      if (span[0] > span[1]) errors.push(`${rat}: from is after until`);
      for (const other of byKey.get(key) || []) {
        if (span[0] <= other[1] && other[0] <= span[1])
          errors.push(`${rat}: overlaps another row with the same tier, region, currency and conditions`);
      }
      byKey.set(key, [...(byKey.get(key) || []), span]);
      if (row.source && !hostAllowed(row.source, domains)) errors.push(`${rat}: source ${row.source} is not on an official domain`);
      const w = row.when || {};
      if (w.input_tokens_gt !== undefined && w.input_tokens_lte !== undefined && w.input_tokens_gt >= w.input_tokens_lte)
        errors.push(`${rat}: input_tokens_gt must be below input_tokens_lte`);
      if (w.output_tokens_gt !== undefined && w.output_tokens_lte !== undefined && w.output_tokens_gt >= w.output_tokens_lte)
        errors.push(`${rat}: output_tokens_gt must be below output_tokens_lte`);
      if (row.cache_read !== undefined && row.input !== undefined && row.cache_read > row.input)
        errors.push(`${rat}: cache_read is higher than input`);
    }
    // The main-price rules must hold today and on every announced change date.
    const isMain = (r) => (r.tier || 'standard') === 'standard' && !r.region;
    const dates = [...new Set([utcToday(), ...m.prices.map((r) => r.from).filter((d) => d && d > utcToday())])];
    for (const d of dates) {
      const rows = effectiveRows(m.prices, d);
      const hasDefault = rows.some(isMain);
      if (!hasDefault && !(unverified.has('input') && unverified.has('output')))
        errors.push(`${at}: needs a standard price row in force on ${d} (or list input and output as unverified)`);
      if (hasDefault && !isMain(rows[0]))
        errors.push(`${at}: on ${d} the first price row in force must be the main price (standard tier, no region)`);
    }
    if (m.capabilities?.prompt_caching === true) {
      const anyCache = m.prices.some((r) => r.cache_read !== undefined || r.cache_write !== undefined);
      if (!anyCache && !unverified.has('cache_read')) errors.push(`${at}: prompt_caching is true but no cache price (or unverified cache_read)`);
    }
  }
  return errors;
}

export const OPEN_WEIGHTS_FILE = join(ROOT, 'data', 'open-weights.yaml');

// data/open-weights.yaml: open-weight models whose maker sells no API for them. Returns { models, errors }.
export function loadOpenWeights(makerIds = null) {
  const errors = [];
  let doc;
  try {
    doc = loadFile(OPEN_WEIGHTS_FILE);
  } catch (e) {
    if (e.code === 'ENOENT') return { models: [], errors };
    return { models: [], errors: [`open-weights.yaml: YAML error: ${e.message}`] };
  }
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const v = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'open-weights.schema.json'), 'utf8')));
  if (!v(doc)) return { models: [], errors: v.errors.map((e) => `open-weights.yaml: ${e.instancePath || '/'} ${e.message}`) };
  const seen = new Set();
  for (const m of doc.models) {
    if (seen.has(m.key)) errors.push(`open-weights.yaml: ${m.key} is listed twice`);
    seen.add(m.key);
    const [maker, ...rest] = m.key.split('/');
    if (makerIds?.get(maker)?.has(rest.join('/'))) errors.push(`open-weights.yaml: ${m.key} is already in data/providers/${maker}.yaml`);
    if (m.verified > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) errors.push(`open-weights.yaml: ${m.key}: verified date is in the future`);
  }
  return { models: doc.models, errors };
}

export function loadAll() {
  const errors = [];
  const providers = [];
  const platforms = [];
  const seenIds = new Set();
  for (const file of allFiles()) {
    let doc;
    try {
      doc = loadFile(file);
    } catch (e) {
      errors.push(`${basename(file)}: YAML error: ${e.message}`);
      continue;
    }
    const errs = checkProvider(doc, file);
    errors.push(...errs);
    if (!errs.length) {
      if (seenIds.has(doc.provider.id)) errors.push(`${basename(file)}: duplicate provider id ${doc.provider.id}`);
      seenIds.add(doc.provider.id);
      ((doc.provider.kind || 'maker') === 'maker' ? providers : platforms).push(doc);
    }
  }
  // A platform offer should point at a maker model. Older or platform-only variants the maker no longer lists are
  // allowed, but reported as warnings so they can be checked.
  const warnings = [];
  const makers = new Map(providers.map((d) => [d.provider.id, new Set(d.models.flatMap((m) => [m.id, ...(m.aliases || [])]))]));
  const open = loadOpenWeights(makers);
  errors.push(...open.errors);
  const openKeys = new Set(open.models.map((m) => m.key));
  for (const d of platforms) {
    for (const m of d.models) {
      if (openKeys.has(m.canonical)) continue;
      const [maker, ...rest] = m.canonical.split('/');
      const id = rest.join('/');
      if (makers.has(maker) && !makers.get(maker).has(id))
        warnings.push(`${d.provider.id}.yaml: ${m.id}: canonical ${m.canonical} is not listed in data/providers/${maker}.yaml`);
    }
  }
  return { providers, platforms, openWeights: open.models, errors, warnings };
}
