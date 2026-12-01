// One-off seed of the change log from git history: data/state.json and data/changes.json.
// The log starts when this repository was created (the commit that merged the three earlier repositories): the
// data at that commit is the baseline and gives no items. Every later commit on the first-parent history of main
// that touched prices/data or plans/data is replayed in order and diffed, dated with the commit time.
//   node news/scripts/backfill.mjs [--base <commit>] [--dry-run]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { effectiveRows } from '../../prices/scripts/lib.mjs';
import { DATA, SITE, stateText, stateFromBuild, diffStates, mergeItems, isoSec } from './lib.mjs';

const REPO = join(DATA, '..', '..');
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 256 << 20 });
const args = process.argv.slice(2);
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : git('log', '--format=%H', '--grep=^Combine into one site', '-n1').trim();
if (!base) throw new Error('base commit not found; pass --base');

function filesAt(rev, dir) {
  const out = git('ls-tree', '--name-only', `${rev}:${dir}`).split('\n').filter((f) => f.endsWith('.yaml'));
  return out.map((f) => YAML.parse(git('show', `${rev}:${dir}/${f}`), { schema: 'core' }));
}

// The same records the section builds produce, reduced to what the state keeps.
function builtAt(rev, date) {
  const prices = (docs) => {
    const providers = docs.map((d) => ({ id: d.provider.id, name: d.provider.name }));
    const models = docs.flatMap((d) =>
      d.models.map((m) => ({
        key: `${d.provider.id}/${m.id}`,
        provider: d.provider.id,
        id: m.id,
        name: m.name,
        canonical: m.canonical ?? null,
        status: m.status,
        release_date: m.release_date ?? null,
        prices: effectiveRows(m.prices, date).map((r) => ({ ...r, source: r.source ?? m.sources.pricing })),
        upcoming: m.prices.filter((r) => r.from && r.from > date),
        sources: m.sources,
      })),
    );
    return { providers, models };
  };
  const p = prices(filesAt(rev, 'prices/data/providers'));
  const o = prices(filesAt(rev, 'prices/data/platforms'));
  const plans = [];
  for (const d of filesAt(rev, 'plans/data/vendors')) {
    const v = d.vendor;
    for (const pr of d.products) {
      for (const pl of pr.plans) {
        const rows = pl.prices.map((r) => ({ region: r.region || 'global', currency: r.currency, monthly: r.monthly, annual: r.annual, source: r.source }));
        rows.sort((a, b) => (a.region === 'global' ? 0 : 1) - (b.region === 'global' ? 0 : 1));
        plans.push({
          key: `${v.id}/${pr.id}/${pl.id}`,
          vendor: v.id,
          vendor_name: v.name,
          product_name: pr.name,
          product_name_zh: pr.name_zh ?? pr.name,
          plan_name: pl.name,
          plan_name_zh: pl.name_zh ?? pl.name,
          prices: rows,
          sources: pl.sources,
        });
      }
    }
  }
  return stateFromBuild({ models: p, offers: { platforms: o.providers, offers: o.models }, plans: { plans } });
}

const commits = git('rev-list', '--first-parent', '--reverse', `${base}..HEAD`, '--', 'prices/data', 'plans/data')
  .split('\n')
  .filter(Boolean);
const dateOf = (rev) => isoSec(Date.parse(git('show', '-s', '--format=%cI', rev).trim()));
let state = builtAt(base, dateOf(base).slice(0, 10));
console.log(`baseline ${base.slice(0, 7)} (${dateOf(base)}): ${Object.keys(state.models).length} models, ${Object.keys(state.offers).length} offers, ${Object.keys(state.plans).length} plans`);
let items = [];
for (const c of commits) {
  const at = dateOf(c);
  const next = builtAt(c, at.slice(0, 10));
  const found = diffStates(state, next, at);
  console.log(`${c.slice(0, 7)} ${at} ${git('show', '-s', '--format=%s', c).trim().slice(0, 60)}: ${found.length} item(s)`);
  items = mergeItems(found, items);
  state = next;
}
if (args.includes('--dry-run')) {
  for (const i of items.slice(0, 40)) console.log(`  ${i.published_at} ${i.type} ${i.title}`);
  process.exit(0);
}
const doc = {
  schema: `${SITE}news/v1/news.schema.json`,
  version: 1,
  generated_at: isoSec(Date.now()),
  license: 'CC-BY-4.0',
  description: `Recorded change log (prices and plans), newest first. Seeded from git history after ${base.slice(0, 7)}.`,
  items,
};
writeFileSync(join(DATA, 'changes.json'), JSON.stringify(doc, null, 1) + '\n');
writeFileSync(join(DATA, 'state.json'), stateText(state));
console.log(`wrote ${items.length} item(s) and the state at HEAD`);
