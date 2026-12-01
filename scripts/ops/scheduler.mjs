// Keep the repository's workflow schedules running. GitHub's own cron triggers fire late or not at all on this
// repository, so a long-running "Scheduler" workflow runs this loop: every minute it checks the cron lines in
// .github/workflows/*.yml and starts each due workflow with workflow_dispatch (allowed with GITHUB_TOKEN). Before the
// job's time limit it starts a fresh Scheduler run and exits. No secret is needed.
//   node scripts/ops/scheduler.mjs [--minutes 340]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';

const DIR = '.github/workflows';
const SELF = 'scheduler.yml';
const i = process.argv.indexOf('--minutes');
const MINUTES = i > 0 ? Number(process.argv[i + 1]) : 340;

function field(spec, v) {
  return spec.split(',').some((part) => {
    let [range, step] = part.split('/');
    step = Number(step || 1);
    if (range === '*') return v % step === 0;
    if (range.includes('-')) {
      const [a, b] = range.split('-').map(Number);
      return v >= a && v <= b && (v - a) % step === 0;
    }
    return Number(range) === v;
  });
}
export function due(expr, d) {
  const [mi, h, dom, mo, dow] = expr.trim().split(/\s+/);
  return field(mi, d.getUTCMinutes()) && field(h, d.getUTCHours()) && field(dom, d.getUTCDate()) && field(mo, d.getUTCMonth() + 1) && field(dow, d.getUTCDay());
}

function schedules() {
  const out = [];
  for (const f of readdirSync(DIR).filter((n) => /\.ya?ml$/.test(n) && n !== SELF)) {
    const doc = YAML.parse(readFileSync(join(DIR, f), 'utf8'));
    const on = doc?.on ?? doc?.true; // YAML 1.1 parsers read a bare `on` key as true
    if (!on || typeof on !== 'object' || !('workflow_dispatch' in on)) continue;
    for (const s of on.schedule || []) out.push({ file: f, cron: s.cron });
  }
  return out;
}

function run(file) {
  try {
    execFileSync('gh', ['workflow', 'run', file, '--ref', 'main'], { stdio: 'pipe' });
    console.log(`${new Date().toISOString()} started ${file}`);
  } catch (e) {
    console.log(`::warning::could not start ${file}: ${String(e.stderr || e.message).trim().slice(0, 200)}`);
  }
}

const list = schedules();
console.log(`${list.length} schedules: ${list.map((s) => `${s.file} (${s.cron})`).join(', ')}`);
const end = Date.now() + MINUTES * 60000;
let last = '';
while (Date.now() < end) {
  const now = new Date();
  const key = now.toISOString().slice(0, 16);
  if (key !== last) {
    last = key;
    for (const s of list) if (due(s.cron, now)) run(s.file);
  }
  await new Promise((r) => setTimeout(r, 60000 - (Date.now() % 60000) + 2000));
}
run(SELF); // hand over to a fresh run before the 6-hour job limit
