// Shared helpers: load vendor YAML files and validate them (schema + cross-field checks).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const VENDOR_DIR = process.env.VENDOR_DIR || join(ROOT, 'data', 'vendors');

export function makeAjv() {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
  addFormats(ajv);
  return ajv;
}

let validator;
function schemaValidator() {
  if (!validator) validator = makeAjv().compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'vendor.schema.json'), 'utf8')));
  return validator;
}

export function vendorFiles() {
  return readdirSync(VENDOR_DIR)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((f) => join(VENDOR_DIR, f));
}

export function loadFile(file) {
  // YAML 1.2 core schema keeps dates as strings, which is what the JSON schema expects.
  return YAML.parse(readFileSync(file, 'utf8'), { schema: 'core', uniqueKeys: true });
}

export function hostAllowed(url, domains) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  return domains.some((d) => host === d || host.endsWith('.' + d));
}

// Returns a list of error strings for one parsed vendor file.
// "today" allows one day of slack so a date written in UTC+14 still passes on a UTC machine.
export function checkVendor(doc, file, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const errors = [];
  const where = basename(file);
  const validate = schemaValidator();
  if (!validate(doc)) {
    for (const e of validate.errors) errors.push(`${where}: ${e.instancePath || '/'} ${e.message}`);
    return errors;
  }
  const v = doc.vendor;
  const domains = v.domains;
  const official = (url, at) => {
    if (!hostAllowed(url, domains)) errors.push(`${at}: ${url} is not on an official domain (${domains.join(', ')})`);
  };
  if (basename(file, '.yaml') !== v.id) errors.push(`${where}: file name must be ${v.id}.yaml`);
  official(v.website, `${where}: website`);
  const pageUrls = new Set();
  for (const page of v.pages) {
    official(page.url, `${where}: page`);
    if (pageUrls.has(page.url)) errors.push(`${where}: page ${page.url} listed twice`);
    pageUrls.add(page.url);
    for (const re of page.ignore || []) {
      try {
        new RegExp(re);
      } catch {
        errors.push(`${where}: bad ignore regex ${re}`);
      }
    }
  }
  const productIds = new Set();
  for (const p of doc.products) {
    if (productIds.has(p.id)) errors.push(`${where}: duplicate product id ${p.id}`);
    productIds.add(p.id);
    if (p.url) official(p.url, `${where}: ${p.id} url`);
    const planIds = new Set();
    for (const plan of p.plans) {
      const at = `${where}: ${p.id}/${plan.id}`;
      if (planIds.has(plan.id)) errors.push(`${at}: duplicate plan id`);
      planIds.add(plan.id);
      if (plan.verified > today) errors.push(`${at}: verified ${plan.verified} is in the future`);
      for (const s of plan.sources) official(s, `${at}: sources`);
      for (const key of ['models', 'limits', 'features'])
        for (const item of plan[key]) if (item.source) official(item.source, `${at}: ${key}`);
      if (!plan.free && !plan.prices.length) errors.push(`${at}: a paid plan needs at least one price row (amounts may be "unverified")`);
      const seen = new Set();
      for (const [i, row] of plan.prices.entries()) {
        const rat = `${at}: prices[${i}]`;
        official(row.source, rat);
        if (row.verified > today) errors.push(`${rat}: verified ${row.verified} is in the future`);
        const key = `${row.region || 'global'}/${row.currency}`;
        if (seen.has(key)) errors.push(`${rat}: two rows for ${key}`);
        seen.add(key);
        if (row.monthly === null && row.annual === null) errors.push(`${rat}: monthly and annual are both null`);
        if (typeof row.monthly === 'number' && typeof row.annual === 'number' && row.annual > row.monthly * 12 + 0.01)
          errors.push(`${rat}: annual ${row.annual} is more than 12 × monthly — annual must be the yearly total`);
        if (typeof row.monthly === 'number' && typeof row.annual === 'number' && row.annual < row.monthly * 3)
          errors.push(`${rat}: annual ${row.annual} looks like a per-month figure — annual must be the yearly total`);
      }
      if (plan.free && plan.prices.some((r) => typeof r.monthly === 'number' && r.monthly > 0))
        errors.push(`${at}: free plan has a non-zero price`);
    }
  }
  return errors;
}

export function loadAll() {
  const errors = [];
  const vendors = [];
  for (const file of vendorFiles()) {
    let doc;
    try {
      doc = loadFile(file);
    } catch (e) {
      errors.push(`${basename(file)}: YAML error: ${e.message}`);
      continue;
    }
    const errs = checkVendor(doc, file);
    errors.push(...errs);
    if (!errs.length) vendors.push(doc);
  }
  return { vendors, errors };
}
