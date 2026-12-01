// Build the npm and PyPI data packages from the built site data (run `npm run build` first).
//   node packages/build.mjs [--version 2026.12.2]     version defaults to today's UTC date, YYYY.M.D
// Writes packages/npm/data/ and packages/python/src/ai_almanac_data/data/ (both generated, not in git) and sets the
// version in package.json and pyproject.toml. Prints the data hash, which changes only when prices or plans change.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, '..', 'dist');
const args = process.argv.slice(2);
const vi = args.indexOf('--version');
const now = new Date();
const version = vi >= 0 ? args[vi + 1] : `${now.getUTCFullYear()}.${now.getUTCMonth() + 1}.${now.getUTCDate()}`;
if (!/^\d{4}\.\d{1,2}\.\d{1,2}$/.test(version)) throw new Error(`version must look like 2026.12.2, got ${version}`);

const read = (p) => JSON.parse(readFileSync(join(DIST, p), 'utf8'));
const prices = read('prices/v1/models.json');
const plans = read('plans/v1/plans.json');

// Converted amounts are left out: the packages convert with the fx rates in meta, so the files stay small.
const strip = (row) => {
  const { converted, ...rest } = row;
  return rest;
};
const models = prices.models.map((m) => ({ ...m, prices: m.prices.map(strip), upcoming: m.upcoming.map(strip) }));
const planList = plans.plans.map((p) => ({ ...p, prices: p.prices.map(strip) }));

const data = {
  models: { providers: prices.providers, models },
  plans: { vendors: plans.vendors, plans: planList },
};
const dataHash = createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16);
const meta = {
  version,
  data_hash: dataHash,
  generated_at: prices.generated_at,
  unit: prices.unit,
  fx: prices.fx,
  license: 'CC-BY-4.0',
  homepage: 'https://loop.firmiana.si/',
  source: prices.repository,
};

for (const out of [join(HERE, 'npm', 'data'), join(HERE, 'python', 'src', 'ai_almanac_data', 'data')]) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'models.json'), JSON.stringify(data.models));
  writeFileSync(join(out, 'plans.json'), JSON.stringify(data.plans));
  writeFileSync(join(out, 'meta.json'), JSON.stringify(meta, null, 1) + '\n');
}

const pkgFile = join(HERE, 'npm', 'package.json');
const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
pkg.version = version;
pkg.dataHash = dataHash;
writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');

const pyFile = join(HERE, 'python', 'pyproject.toml');
writeFileSync(pyFile, readFileSync(pyFile, 'utf8').replace(/^version = ".*"$/m, `version = "${version}"`));

for (const dir of [join(HERE, 'npm'), join(HERE, 'python')]) {
  cpSync(join(HERE, 'LICENSE'), join(dir, 'LICENSE'));
}
console.log(`packages: ${version}, data ${dataHash}, ${models.length} models, ${planList.length} plans`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nhash=${dataHash}\n`);
