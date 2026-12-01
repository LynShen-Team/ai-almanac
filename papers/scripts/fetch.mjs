// Read Hugging Face Daily Papers (public API) for the last few days and the arXiv RSS listing of new cs.AI, cs.CL and
// cs.LG papers. Writes data/hf/<date>.json (one file per Daily Papers day, last 30 days kept) and
// data/arxiv/latest.json (the latest announcement day only).
// Usage: node papers/scripts/fetch.mjs [--days 3] [--report report.json]
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { politeGet, validatorStore, shortAbstract, linesJSON } from '../../scripts/lib/polite-fetch.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const DAYS = Number(opt('--days', 3));
const KEEP_DAYS = 30;
const report = { date: new Date().toISOString(), failed: [], changed: [] };
const store = validatorStore(join(DATA, 'http-cache.json'));

const writeIfChanged = (file, doc, label) => {
  const text = linesJSON(doc, 'papers');
  if (existsSync(file) && readFileSync(file, 'utf8').replace(/"fetched_at": "[^"]*"/, '') === text.replace(/"fetched_at": "[^"]*"/, '')) return false;
  writeFileSync(file, text);
  report.changed.push(label);
  return true;
};
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

// ---------------------------------------------------------------- Hugging Face Daily Papers
async function hfDay(date) {
  const url = `https://huggingface.co/api/daily_papers?date=${date}&limit=100`;
  const { body } = await politeGet(url, { gapMs: 1500 });
  if (!Array.isArray(body)) throw new Error(`${url}: not a list`);
  const papers = body
    .map((x) => {
      const p = x.paper || {};
      const authors = (p.authors || []).filter((a) => !a.hidden).map((a) => a.name).filter(Boolean);
      return {
        id: String(p.id),
        title: String(p.title || x.title || '').replace(/\s+/g, ' ').trim(),
        authors: authors.slice(0, 6),
        authors_total: authors.length,
        org: p.organization?.fullname || x.organization?.fullname || null,
        summary: shortAbstract(p.summary || x.summary),
        upvotes: Number(p.upvotes) || 0,
        comments: Number(x.numComments) || 0,
        github: p.githubRepo || null,
        published_at: p.publishedAt ? new Date(p.publishedAt).toISOString().replace(/\.\d{3}Z$/, 'Z') : null,
        url: `https://huggingface.co/papers/${p.id}`,
        arxiv: /^\d{4}\.\d{4,5}$/.test(String(p.id)) ? `https://arxiv.org/abs/${p.id}` : null,
      };
    })
    .filter((p) => p.id && p.title)
    .sort((a, b) => b.upvotes - a.upvotes || a.id.localeCompare(b.id));
  return { date, source: 'https://huggingface.co/papers', fetched_at: report.date, papers };
}

const today = Date.now();
for (let i = 0; i < DAYS; i++) {
  const date = dayKey(today - i * 86400000);
  try {
    const doc = await hfDay(date);
    // An empty day (weekend, or today before anything is posted) is not stored.
    if (doc.papers.length) writeIfChanged(join(DATA, 'hf', `${date}.json`), doc, `hf/${date}`);
    console.log(`✓ hf ${date}: ${doc.papers.length}`);
  } catch (e) {
    report.failed.push({ source: 'huggingface-daily-papers', url: `https://huggingface.co/api/daily_papers?date=${date}`, error: String(e.message).slice(0, 300) });
    console.error(`✗ hf ${date}: ${e.message}`);
  }
}
const cutoff = dayKey(today - KEEP_DAYS * 86400000);
for (const f of readdirSync(join(DATA, 'hf'))) if (f.endsWith('.json') && f.slice(0, 10) < cutoff) rmSync(join(DATA, 'hf', f));

// ---------------------------------------------------------------- arXiv (official RSS of new announcements)
// export.arxiv.org/robots.txt disallows all robots, so the API is not used; rss.arxiv.org is the listing arXiv
// publishes for exactly this (one daily announcement per category).
const ARXIV = 'https://rss.arxiv.org/rss/cs.AI+cs.CL+cs.LG';
const unxml = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1];
try {
  const res = await politeGet(ARXIV, { as: 'text', gapMs: 3000, store });
  if (res.notModified) console.log('= arxiv: not modified');
  else {
    const items = res.body.split('<item>').slice(1).map((s) => s.split('</item>')[0]);
    if (!items.length && !/<rss/.test(res.body)) throw new Error('not an RSS feed');
    const papers = [];
    let announced = null;
    for (const it of items) {
      if (unxml(tag(it, 'arxiv:announce_type')).trim() !== 'new') continue;
      const link = unxml(tag(it, 'link')).trim();
      const id = (link.match(/abs\/([^v\s]+)/) || [])[1];
      if (!id) continue;
      const desc = unxml(tag(it, 'description'));
      const abs = desc.split(/Abstract:\s*/)[1] || '';
      const cats = [...it.matchAll(/<category>([^<]+)<\/category>/g)].map((m) => m[1].trim());
      const creators = unxml(tag(it, 'dc:creator')).split(/,\s*|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
      const pub = Date.parse(unxml(tag(it, 'pubDate')));
      if (!Number.isNaN(pub)) announced = dayKey(pub + 5 * 3600000);
      papers.push({
        id,
        title: unxml(tag(it, 'title')).replace(/\s+/g, ' ').trim(),
        authors: creators.slice(0, 6),
        authors_total: creators.length,
        categories: cats,
        summary: shortAbstract(abs, 240),
        license: unxml(tag(it, 'dc:rights')).trim() || null,
        url: `https://arxiv.org/abs/${id}`,
      });
    }
    if (!papers.length) throw new Error('no new papers in the feed');
    papers.sort((a, b) => b.id.localeCompare(a.id));
    writeIfChanged(join(DATA, 'arxiv', 'latest.json'), { announced, source: ARXIV, fetched_at: report.date, papers }, 'arxiv');
    console.log(`✓ arxiv ${announced}: ${papers.length} new`);
  }
} catch (e) {
  report.failed.push({ source: 'arxiv-rss', url: ARXIV, error: String(e.message).slice(0, 300) });
  console.error(`✗ arxiv: ${e.message}`);
}
store.save();

const rp = opt('--report');
if (rp) writeFileSync(rp, JSON.stringify(report, null, 2));
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `changed=${report.changed.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
console.log(`changed: ${report.changed.join(', ') || 'none'}; failed: ${report.failed.length}`);
