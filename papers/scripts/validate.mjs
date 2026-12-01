// Validate data/hf/*.json and data/arxiv/latest.json against their schemas.
import { loadHf, loadArxiv, check } from './lib.mjs';

const errors = [];
const days = loadHf();
for (const d of days) {
  for (const e of check('hf-day', d)) errors.push(`hf/${d.date}: ${e}`);
  const ids = new Set();
  for (const p of d.papers) {
    if (ids.has(p.id)) errors.push(`hf/${d.date}: duplicate ${p.id}`);
    ids.add(p.id);
  }
}
const ax = loadArxiv();
if (ax) for (const e of check('arxiv-day', ax)) errors.push(`arxiv/latest: ${e}`);
if (errors.length) {
  for (const e of errors.slice(0, 30)) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${days.length} Daily Papers days, ${ax ? ax.papers.length : 0} arXiv papers`);
