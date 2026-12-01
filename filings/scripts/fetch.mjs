// Check the CAC announcement page for new batch attachments; read each new PDF into data/batches/<YYYY-MM>.json.
// Usage: node filings/scripts/fetch.mjs [--report file.json] [--redo 2026-10,...]
// One request at a time with a pause between files. A file that cannot be read or parsed goes into the report
// (the workflow opens an issue); nothing is written for it.
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { NOTICE_URL, BATCH_DIR, DATA, get, cleanRow } from './lib.mjs';
import { parsePdf } from './pdf.mjs';
import { validate } from './schema.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : null);
const redo = new Set((opt('--redo') || '').split(',').filter(Boolean));
const reportPath = opt('--report');
const report = { date: new Date().toISOString(), checked: 0, added: [], failed: [] };
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// Attachments: links to downloadfile.jsp whose text names the month, e.g. "…已登记信息（2026年10月）".
export function attachments(html) {
  const out = [];
  for (const m of html.matchAll(/<a[^>]+href="([^"]*downloadfile\.jsp[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const label = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, '').replace(/^附件\d+[：:]/, '');
    const ym = label.match(/（(\d{4})年(\d{1,2})月）/);
    if (!ym) continue;
    out.push({ key: `${ym[1]}-${ym[2].padStart(2, '0')}`, label, url: new URL(unescape(m[1]), NOTICE_URL).href });
  }
  return out;
}

const KIND = { filing: ['filing', null], 'filing:device': ['filing', 'device'], 'filing:companion': ['filing', 'companion'], registration: ['registration', null], change: ['change', null] };

export async function readBatch(a, pdf) {
  const tables = await parsePdf(pdf);
  const records = [];
  const changes = [];
  let period = null;
  for (const t of tables) {
    const [kind, scene] = KIND[t.type];
    period = period || t.period;
    const rows = t.rows.map((r) => cleanRow(r, kind, scene)).filter(Boolean);
    // Numbers inside one table run without gaps; anything else means the layout was misread.
    // Numbers inside one table form an unbroken run (the list itself is not always in order); a gap or a
    // repeat means the layout was misread.
    const nums = rows.map((r) => r.seq).sort((x, y) => x - y);
    for (let i = 1; i < nums.length; i++) if (nums[i] !== nums[i - 1] + 1) throw new Error(`${a.key} ${t.type}: number ${nums[i]} after ${nums[i - 1]}`);
    for (const r of rows) {
      if (!r.name || !r.org || !r.id || !r.region || !r.date) throw new Error(`${a.key} ${t.type} #${r.seq}: empty field in ${JSON.stringify(r)}`);
      if (kind === 'change') changes.push(r);
      else records.push(r);
    }
  }
  return {
    batch: a.key,
    label: a.label,
    period: period || null,
    notice: NOTICE_URL,
    file: a.url,
    sha256: createHash('sha256').update(pdf).digest('hex'),
    counts: {
      filing: records.filter((r) => r.kind === 'filing').length,
      registration: records.filter((r) => r.kind === 'registration').length,
      change: changes.length,
    },
    records,
    changes,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    // Conditional request with the validators from the last read; a 304 means no new batch.
    const stateFile = join(DATA, 'http.json');
    const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
    const headers = {};
    if (state.etag) headers['if-none-match'] = state.etag;
    if (state.last_modified) headers['if-modified-since'] = state.last_modified;
    const page = await get(NOTICE_URL, { headers: redo.size ? {} : headers });
    report.checked++;
    if (page.status === 304) {
      console.log('announcement page not modified');
      if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
      if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, 'added=0\nfailed=0\n', { flag: 'a' });
      process.exit(0);
    }
    const list = attachments(page.body);
    if (!list.length) throw new Error('no attachments found on the announcement page');
    for (const a of list) {
      const file = join(BATCH_DIR, `${a.key}.json`);
      if (existsSync(file) && !redo.has(a.key)) continue;
      try {
        await new Promise((r) => setTimeout(r, 3000));
        const res = await get(a.url, { as: 'buffer' });
        if (res.body.subarray(0, 5).toString() !== '%PDF-') throw new Error('not a PDF');
        const doc = await readBatch(a, res.body);
        const errors = validate('batch', doc);
        if (errors.length) throw new Error(`schema: ${errors.slice(0, 3).join('; ')}`);
        const text = JSON.stringify(doc, null, 1) + '\n';
        if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
          writeFileSync(file, text);
          report.added.push(a.key);
        }
        console.log(`✓ ${a.key}: ${doc.counts.filing} filings, ${doc.counts.registration} registrations, ${doc.counts.change} changes`);
      } catch (e) {
        report.failed.push({ batch: a.key, url: a.url, error: String(e.message || e).slice(0, 300) });
        console.error(`✗ ${a.key}: ${e.message}`);
      }
    }
    // Validators are kept only when every batch was read, so a failed batch is tried again next week.
    if (!report.failed.length) {
      const next = { etag: page.headers.get('etag'), last_modified: page.headers.get('last-modified') };
      writeFileSync(stateFile, JSON.stringify(next, null, 2) + '\n');
    }
  } catch (e) {
    report.failed.push({ batch: 'page', url: NOTICE_URL, error: String(e.message || e).slice(0, 300) });
    console.error(`✗ ${e.message}`);
  }
  if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`added: ${report.added.join(', ') || 'none'}; failed: ${report.failed.length}`);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `added=${report.added.length}\nfailed=${report.failed.length}\n`, { flag: 'a' });
}
