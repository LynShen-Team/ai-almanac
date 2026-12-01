// Weekly: list new AI-related documents in the US Federal Register (official API) that are not in data/items.yaml
// yet, as candidates for a person to read and add. Nothing is added automatically.
// Usage: node policy/scripts/watch.mjs [--days 14] [--summary out.md]
import { writeFileSync } from 'node:fs';
import { loadItems } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : d);
const days = Number(opt('--days', 14));
const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const known = new Set(loadItems().map((it) => it.url));
const UA = 'AI-Almanac/1.0 (+https://loop.firmiana.si/)';

const terms = ['"artificial intelligence"', '"super intelligence"'];
const found = new Map();
for (const term of terms) {
  const u = new URL('https://www.federalregister.gov/api/v1/documents.json');
  u.searchParams.set('conditions[term]', term);
  u.searchParams.set('conditions[publication_date][gte]', since);
  for (const t of ['RULE', 'PRORULE', 'PRESDOCU']) u.searchParams.append('conditions[type][]', t);
  u.searchParams.set('per_page', '100');
  u.searchParams.set('order', 'newest');
  for (const f of ['title', 'html_url', 'publication_date', 'type', 'agencies']) u.searchParams.append('fields[]', f);
  const res = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Federal Register API: HTTP ${res.status}`);
  for (const d of (await res.json()).results || []) if (!known.has(d.html_url)) found.set(d.html_url, d);
  await new Promise((r) => setTimeout(r, 1500));
}
const list = [...found.values()].sort((a, b) => b.publication_date.localeCompare(a.publication_date));
const md = list.map((d) => `- ${d.publication_date} · ${d.type} · ${(d.agencies || []).map((a) => a.name).join(', ')}\n  [${d.title}](${d.html_url})`).join('\n');
const opt2 = opt('--summary', null);
if (opt2) writeFileSync(opt2, `Federal Register documents since ${since} that mention AI and are not in \`policy/data/items.yaml\`. Add the ones that matter (official link, one or two sentences in our own words); ignore the rest.\n\n${md}\n`);
console.log(`${list.length} candidate(s) since ${since}`);
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `count=${list.length}\n`, { flag: 'a' });
