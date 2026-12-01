// Read the open-source sources listed in data/sources.yaml:
//   github  — GitHub search API; one star snapshot per UTC day in data/github/stars/<date>.json, repo details in
//             data/github/repos.json. Needs GITHUB_TOKEN (the Actions token is enough). Skipped when today's
//             snapshot exists, unless --force.
//   hf      — Hugging Face public API: trending models, and new models from the listed organisations.
//   ollama  — the public Ollama library listing, newest first; first_seen is when this job first saw a model.
// Usage: node opensource/scripts/fetch.mjs [--only github,hf,ollama] [--force] [--report report.json]
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { politeGet, validatorStore, linesJSON } from '../../scripts/lib/polite-fetch.mjs';
import { DATA, iso, dayKey } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const only = opt('--only', 'github,hf,ollama').split(',');
const force = args.includes('--force');
const SRC = YAML.parse(readFileSync(join(DATA, 'sources.yaml'), 'utf8'));
const now = Date.now();
const report = { date: iso(now), failed: [], changed: [] };
const store = validatorStore(join(DATA, 'http-cache.json'));
const KEEP_DAYS = 35;

const readJSON = (f, d) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d);
function writeIfChanged(file, doc, key, label) {
  const text = linesJSON(doc, key);
  const strip = (s) => s.replace(/"fetched_at": "[^"]*"/, '');
  if (existsSync(file) && strip(readFileSync(file, 'utf8')) === strip(text)) return false;
  writeFileSync(file, text);
  report.changed.push(label);
  return true;
}
const fail = (source, url, e) => {
  report.failed.push({ source, url, error: String(e.message || e).slice(0, 300) });
  console.error(`✗ ${source}: ${e.message || e}`);
};

// ---------------------------------------------------------------- GitHub
async function github() {
  const today = dayKey(now);
  const snapFile = join(DATA, 'github', 'stars', `${today}.json`);
  if (existsSync(snapFile) && !force) return console.log(`= github: snapshot for ${today} exists`);
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const g = SRC.github;
  const since7 = dayKey(now - 7 * 86400000);
  const since30 = dayKey(now - 30 * 86400000);
  const queries = [
    ...g.queries.map((q) => ({ q: `${q} stars:>=${g.min_stars} pushed:>${since7} archived:false`, pages: g.pages })),
    ...g.new_queries.map((q) => ({ q: `${q.replace('{30d}', since30)} archived:false`, pages: 1 })),
  ];
  const found = new Map();
  for (const { q, pages } of queries) {
    for (let page = 1; page <= pages; page++) {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100&page=${page}`;
      const { body } = await politeGet(url, { gapMs: 2500, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' } });
      for (const r of body.items || []) {
        if (r.fork || r.archived || r.private) continue;
        found.set(r.full_name, r);
      }
      if ((body.items || []).length < 100) break;
    }
  }
  if (found.size < 50) throw new Error(`only ${found.size} repositories found; search may be failing`);
  const reposFile = join(DATA, 'github', 'repos.json');
  const old = new Map((readJSON(reposFile, { repos: [] }).repos || []).map((r) => [r.repo, r]));
  for (const [name, r] of found) {
    old.set(name, {
      repo: name,
      description: r.description ? String(r.description).replace(/\s+/g, ' ').trim().slice(0, 200) : null,
      language: r.language || null,
      topics: (r.topics || []).slice(0, 6),
      license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null,
      created_at: iso(r.created_at),
      url: r.html_url,
      first_seen: old.get(name)?.first_seen || today,
    });
  }
  const stars = [...found.values()].map((r) => [r.full_name, r.stargazers_count]).sort((a, b) => a[0].localeCompare(b[0]));
  writeIfChanged(snapFile, { date: today, fetched_at: report.date, queries: queries.map((x) => x.q), stars }, 'stars', `github/stars/${today}`);
  // Keep KEEP_DAYS of snapshots, and details only for repositories that appear in one of them.
  const cut = dayKey(now - KEEP_DAYS * 86400000);
  const dir = join(DATA, 'github', 'stars');
  for (const f of readdirSync(dir)) if (f.slice(0, 10) < cut) rmSync(join(dir, f));
  const inSnaps = new Set(readdirSync(dir).flatMap((f) => readJSON(join(dir, f)).stars.map(([n]) => n)));
  const repos = [...old.values()].filter((r) => inSnaps.has(r.repo)).sort((a, b) => a.repo.localeCompare(b.repo));
  writeIfChanged(reposFile, { repos }, 'repos', 'github/repos');
  console.log(`✓ github: ${found.size} repositories, ${repos.length} with details`);
}

// ---------------------------------------------------------------- Hugging Face
const hfModel = (m) => ({
  id: m.id || m.modelId,
  author: m.author || String(m.id || m.modelId).split('/')[0],
  pipeline_tag: m.pipeline_tag || null,
  library: m.library_name || null,
  license: (m.tags || []).find((t) => t.startsWith('license:'))?.slice(8) || null,
  likes: Number(m.likes) || 0,
  downloads: Number(m.downloads) || 0,
  trending_score: m.trendingScore === undefined ? null : Number(m.trendingScore),
  created_at: iso(m.createdAt),
  last_modified: iso(m.lastModified),
  url: `https://huggingface.co/${m.id || m.modelId}`,
});
async function hf() {
  const h = SRC.huggingface;
  const tUrl = `https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=${h.trending_limit}&expand[]=author&expand[]=pipeline_tag&expand[]=library_name&expand[]=tags&expand[]=likes&expand[]=downloads&expand[]=trendingScore&expand[]=createdAt&expand[]=lastModified`;
  try {
    const { body } = await politeGet(tUrl, { gapMs: 1200 });
    if (!Array.isArray(body) || !body.length) throw new Error('empty trending list');
    const models = body.map(hfModel);
    writeIfChanged(join(DATA, 'hf', 'trending.json'), { source: 'https://huggingface.co/models?sort=trending', fetched_at: report.date, models }, 'models', 'hf/trending');
    console.log(`✓ hf trending: ${models.length}`);
  } catch (e) {
    fail('huggingface-trending', tUrl, e);
  }
  const since = now - 60 * 86400000;
  const newFile = join(DATA, 'hf', 'new.json');
  const prev = new Map((readJSON(newFile, { models: [] }).models || []).map((m) => [m.id, m]));
  let ok = 0;
  for (const org of h.orgs) {
    const url = `https://huggingface.co/api/models?author=${encodeURIComponent(org)}&sort=createdAt&direction=-1&limit=20&expand[]=author&expand[]=pipeline_tag&expand[]=library_name&expand[]=tags&expand[]=likes&expand[]=downloads&expand[]=createdAt&expand[]=lastModified`;
    try {
      const { body } = await politeGet(url, { gapMs: 1200 });
      if (!Array.isArray(body)) throw new Error('not a list');
      for (const m of body) {
        const x = hfModel(m);
        if (Date.parse(x.created_at) >= since) prev.set(x.id, { ...x, trending_score: null });
      }
      ok++;
    } catch (e) {
      fail(`huggingface-org:${org}`, url, e);
    }
  }
  if (ok) {
    const models = [...prev.values()].filter((m) => Date.parse(m.created_at) >= since).sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
    writeIfChanged(newFile, { source: 'https://huggingface.co/models', orgs: h.orgs, fetched_at: report.date, models }, 'models', 'hf/new');
    console.log(`✓ hf new: ${models.length} from ${ok} orgs`);
  }
}

// ---------------------------------------------------------------- Ollama
const unhtml = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function count(s) {
  const m = String(s).trim().match(/^([\d.]+)\s*([KMB]?)$/i);
  if (!m) return null;
  return Math.round(Number(m[1]) * { '': 1, K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()]);
}
async function ollama() {
  const url = SRC.ollama.url;
  const res = await politeGet(url, { as: 'text', gapMs: 2000, store });
  if (res.notModified) return console.log('= ollama: not modified');
  const html = res.body;
  const blocks = html.split(/<li[^>]*>\s*<a href="\/library\//).slice(1);
  if (blocks.length < 20) throw new Error(`only ${blocks.length} models on the page; the layout may have changed`);
  const file = join(DATA, 'ollama', 'library.json');
  const prev = new Map((readJSON(file, { models: [] }).models || []).map((m) => [m.name, m]));
  const seeding = prev.size === 0;
  const today = report.date;
  const models = blocks.map((b, rank) => {
    const body = b.split('</li>')[0];
    const name = body.match(/^([^"]+)"/)[1];
    const desc = unhtml((body.match(/<p class="max-w-lg[^"]*">([\s\S]*?)<\/p>/) || [])[1]);
    const badges = [...body.matchAll(/<span[^>]*rounded-md[^>]*>([^<]+)<\/span>/g)].map((m) => m[1].trim());
    const caps = badges.filter((x) => !/^\d|^e\d|[bmk]$/i.test(x) || ['vision', 'tools', 'thinking', 'embedding', 'cloud', 'audio'].includes(x));
    const sizes = badges.filter((x) => !caps.includes(x));
    const pulls = (body.match(/<span\s*>([\d.]+[KMB]?)<\/span>\s*<span[^>]*>&nbsp;Pulls/) || [])[1];
    const tags = (body.match(/<span\s*>(\d+)<\/span>\s*<span[^>]*>&nbsp;Tags/) || [])[1];
    const updated = (body.match(/title="([A-Z][a-z]{2} \d{1,2}, \d{4} [^"]*UTC)"/) || [])[1];
    const updatedIso = updated ? iso(Date.parse(updated.replace(' UTC', ' GMT').replace(/(\d{1,2}:\d{2}) (AM|PM)/, '$1 $2'))) : null;
    const p = prev.get(name);
    return {
      name,
      description: desc.slice(0, 240) || null,
      capabilities: caps,
      sizes,
      pulls: pulls ? count(pulls) : null,
      tags: tags ? Number(tags) : null,
      updated_at: updatedIso,
      // On the first run the page's own updated time stands in for when the model appeared.
      first_seen: p?.first_seen || (seeding ? updatedIso || today : today),
      newest_rank: rank + 1,
      url: `https://ollama.com/library/${name}`,
    };
  });
  writeIfChanged(file, { source: url, fetched_at: report.date, models }, 'models', 'ollama');
  console.log(`✓ ollama: ${models.length} models, ${models.filter((m) => !prev.has(m.name)).length} new`);
}

const jobs = { github, hf, ollama };
for (const name of only) {
  try {
    await jobs[name]();
  } catch (e) {
    fail(name, name === 'ollama' ? SRC.ollama.url : name === 'github' ? 'https://api.github.com/search/repositories' : 'https://huggingface.co/api/models', e);
  }
}
store.save();
const rp = opt('--report');
if (rp) writeFileSync(rp, JSON.stringify(report, null, 2));
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
console.log(`changed: ${report.changed.join(', ') || 'none'}; failed: ${report.failed.length}`);
