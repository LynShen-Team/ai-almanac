// Read every official status page and merge new or changed incidents into data/incidents/<provider>.json.
// Usage: node scripts/fetch.mjs [--only id,id] [--report file.json]
// A page that cannot be read is listed in the report (and the workflow opens an issue); its stored file is kept.
import { writeFileSync } from 'node:fs';
import { loadSources, loadIncidents, saveIncidents } from './lib.mjs';
import { ADAPTERS } from './adapters.mjs';
import { validateProviderDoc } from './schema.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const only = opt('--only')?.split(',');
const reportPath = opt('--report');

const sources = loadSources().filter((s) => s.adapter && (!only || only.includes(s.id)));
const report = { date: new Date().toISOString(), checked: 0, failed: [], changed: [], counts: {} };

await Promise.all(
  sources.map(async (src) => {
    const stored = loadIncidents(src.id) || { provider: src.id, source: { type: src.adapter, url: src.status_page }, incidents: [] };
    const known = new Map(stored.incidents.map((i) => [i.id, i]));
    try {
      const { incidents } = await ADAPTERS[src.adapter](src, { known });
      for (const inc of incidents) {
        if (!inc.started_at) throw new Error(`incident ${inc.id} has no start time`);
        if (!inc.title) inc.title = '(untitled)';
        // Some pages carry back-dated records whose end is before their start; trust the end and make it a
        // zero-length incident rather than invent a start.
        if (inc.resolved_at && inc.resolved_at < inc.started_at) inc.started_at = inc.resolved_at;
        known.set(inc.id, inc);
      }
      const doc = { provider: src.id, source: { type: src.adapter, url: src.status_page }, incidents: [...known.values()] };
      const errors = validateProviderDoc(doc);
      if (errors.length) throw new Error(`schema: ${errors.slice(0, 3).join('; ')}`);
      if (saveIncidents(doc)) report.changed.push(src.id);
      report.counts[src.id] = incidents.length;
      console.log(`✓ ${src.id}: ${incidents.length} read, ${doc.incidents.length} stored`);
    } catch (e) {
      report.failed.push({ provider: src.id, url: src.status_page, error: String(e.message || e).slice(0, 300) });
      console.error(`✗ ${src.id}: ${e.message}`);
    } finally {
      report.checked++;
    }
  }),
);

if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(`${report.checked} checked, ${report.failed.length} failed, changed: ${report.changed.join(', ') || 'none'}`);
if (process.env.GITHUB_OUTPUT) {
  writeFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
}
