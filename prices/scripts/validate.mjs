// Validate provider files. Usage: node scripts/validate.mjs [file ...]  (no args = all files)
import { resolve } from 'node:path';
import { loadAll, loadFile, checkProvider } from './lib.mjs';
import { validateExtras } from './extra/index.mjs';

const files = process.argv.slice(2);
let errors = [];
let models = 0;
if (files.length) {
  for (const f of files) {
    try {
      const doc = loadFile(resolve(f));
      errors.push(...checkProvider(doc, resolve(f)));
      models += doc.models?.length || 0;
    } catch (e) {
      errors.push(`${f}: ${e.message}`);
    }
  }
} else {
  const r = loadAll();
  errors = r.errors;
  for (const w of r.warnings) console.warn('! ' + w);
  models = [...r.providers, ...r.platforms].reduce((n, p) => n + p.models.length, 0);
  const extra = validateExtras();
  errors.push(...extra.errors);
  models += extra.count;
}
if (errors.length) {
  for (const e of errors) console.error('✗ ' + e);
  console.error(`\n${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`ok: ${models} models`);
