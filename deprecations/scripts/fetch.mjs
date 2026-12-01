// Read each vendor's official deprecations page and store its records in data/vendors/<vendor>.json.
// Usage: node scripts/fetch.mjs [--only id,id] [--report file.json]
// Conditional requests: a 304 keeps the stored records. A page that cannot be read, is disallowed by robots.txt, or no
// longer parses is listed in the report (the workflow opens an issue) and its stored file is kept as it was.
import { writeFileSync } from 'node:fs';
import { loadSources, loadVendor, saveVendor, politeGet, allowedByRobots, today } from './lib.mjs';
import { ADAPTERS, recordKey } from './adapters.mjs';
import { validate } from './schema.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : null);
const only = opt('--only')?.split(',');
const reportPath = opt('--report');
const day = today();

const sources = loadSources().filter((s) => s.adapter && s.adapter !== 'manual' && (!only || only.includes(s.id)));
const report = { date: new Date().toISOString(), checked: 0, failed: [], changed: [] };

// Hosts differ for every vendor, so vendors run one after another and each makes a single request.
for (const src of sources) {
  report.checked++;
  const stored = loadVendor(src.id);
  try {
    if (!(await allowedByRobots(src.url))) throw new Error(`robots.txt disallows ${src.url}`);
    const res = await politeGet(src.url, stored?.http || {});
    let records = stored?.records || [];
    if (res.status === 200) {
      const seen = new Map(records.map((r) => [r.key, r.first_seen]));
      const keys = new Set();
      records = ADAPTERS[src.adapter](res.text, src).map((r) => {
        let key = recordKey(r);
        if (keys.has(key)) key = `${key}@${r.shutdown || 'tba'}`;
        keys.add(key);
        return { key, ...r, first_seen: seen.get(key) || day };
      });
    }
    const doc = {
      vendor: src.id,
      source: { adapter: src.adapter, url: src.url, page: src.page },
      http: { etag: res.etag || null, last_modified: res.last_modified || null },
      checked_at: day,
      records,
    };
    const errors = validate('vendor', doc);
    if (errors.length) throw new Error(`schema: ${errors.slice(0, 3).join('; ')}`);
    if (saveVendor(doc)) report.changed.push(src.id);
    console.log(`✓ ${src.id}: ${res.status === 304 ? 'not modified' : `${records.length} records`}`);
  } catch (e) {
    report.failed.push({ vendor: src.id, url: src.url, error: String(e.message || e).slice(0, 300) });
    console.error(`✗ ${src.id}: ${e.message}`);
  }
}

if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(`${report.checked} checked, ${report.failed.length} failed, changed: ${report.changed.join(', ') || 'none'}`);
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
