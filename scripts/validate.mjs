// Validate every section's source data against its JSON Schema.
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS } from './home.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
for (const s of SECTIONS) {
  process.stdout.write(`${s.id}: `);
  try {
    execFileSync(process.execPath, [join(ROOT, s.id, 'scripts', 'validate.mjs')], { stdio: 'inherit' });
  } catch {
    failed++;
  }
}
if (failed) process.exit(1);
