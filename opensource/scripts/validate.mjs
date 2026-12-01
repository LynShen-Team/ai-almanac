// Check the stored open-source data: sources.yaml shape, snapshot files, repo details, model lists.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { DATA, loadAll } from './lib.mjs';

const errors = [];
const src = YAML.parse(readFileSync(join(DATA, 'sources.yaml'), 'utf8'));
if (!Array.isArray(src.github?.queries) || !src.github.queries.length) errors.push('sources.yaml: github.queries is empty');
if (!Array.isArray(src.huggingface?.orgs)) errors.push('sources.yaml: huggingface.orgs missing');
if (!/^https:\/\/ollama\.com\/library/.test(src.ollama?.url || '')) errors.push('sources.yaml: ollama.url must be the library page');
const { repos, snaps, hfTrending, hfNew, ollama } = loadAll();
const names = new Set();
for (const r of repos.repos) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(r.repo)) errors.push(`repos.json: bad repo ${r.repo}`);
  if (names.has(r.repo)) errors.push(`repos.json: duplicate ${r.repo}`);
  names.add(r.repo);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.first_seen)) errors.push(`repos.json: ${r.repo} first_seen`);
}
for (const s of snaps) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) errors.push(`stars: bad date ${s.date}`);
  for (const [n, c] of s.stars) {
    if (!Number.isInteger(c) || c < 0) errors.push(`stars/${s.date}: ${n} has ${c}`);
    if (!names.has(n)) errors.push(`stars/${s.date}: ${n} has no entry in repos.json`);
  }
}
for (const [label, doc] of [['hf/trending', hfTrending], ['hf/new', hfNew]]) {
  for (const m of doc?.models || []) if (!/^[\w.-]+\/[\w.-]+$/.test(m.id)) errors.push(`${label}: bad id ${m.id}`);
}
for (const m of ollama?.models || []) if (!/^[\w.:-]+$/.test(m.name)) errors.push(`ollama: bad name ${m.name}`);
if (errors.length) {
  for (const e of errors.slice(0, 30)) console.error('✗ ' + e);
  process.exit(1);
}
console.log(`ok: ${repos.repos.length} repositories, ${snaps.length} star snapshots, ${hfTrending?.models.length ?? 0}+${hfNew?.models.length ?? 0} HF models, ${ollama?.models.length ?? 0} Ollama models`);
