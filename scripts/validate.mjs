// Validate vendor files. Usage: node scripts/validate.mjs [file ...]  (no args = all files)
import { resolve } from 'node:path';
import { loadAll, loadFile, checkVendor } from './lib.mjs';

const files = process.argv.slice(2);
let errors = [];
let plans = 0;
const count = (doc) => doc.products.reduce((n, p) => n + p.plans.length, 0);
if (files.length) {
  for (const f of files) {
    try {
      const doc = loadFile(resolve(f));
      const errs = checkVendor(doc, resolve(f));
      errors.push(...errs);
      if (!errs.length) plans += count(doc);
    } catch (e) {
      errors.push(`${f}: ${e.message}`);
    }
  }
} else {
  const r = loadAll();
  errors = r.errors;
  plans = r.vendors.reduce((n, d) => n + count(d), 0);
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  console.error(`\n${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`ok: ${plans} plans`);
