// Daily check: render each vendor's official plan pages, keep the lines that carry digits as a text snapshot,
// and report which snapshots changed and which pages could not be fetched. It never edits data/vendors/.
//
//   node scripts/watch.mjs [--report out.json] [--summary pr-body.md] [--only vendor-id,...]
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, vendorFiles, loadFile } from './lib.mjs';

const SNAP_DIR = join(ROOT, 'watch', 'snapshots');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';
const PRICE_HINT = /(\$|¥|￥|€|元|USD|CNY|MTok|\/\s*1?M\b|per\s+(1M|million|1K|thousand)|百万|千\s*tokens?)/i;
// Bare one- or two-digit lines are countdown timers and counters (e.g. sale banners), not prices.
const GLOBAL_IGNORE = [/©|copyright|all rights reserved/i, /^\d{1,2}:\d{2}(:\d{2})?$/, /^\d{1,2}$/,
  /\b\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)\s+ago\b/i, /\d+\s*(秒|分钟|小时|天|周|个月)前/];
const MIN_LINES = 5;

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1];
}

export function pageId(provider, url) {
  const u = new URL(url);
  const slug = (u.hostname.replace(/^www\./, '') + u.pathname + (u.hash || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${provider}--${slug}`;
}

// Keep lines that carry digits (prices, model versions, limits); drop noise.
// Help pages without prices (expect_prices: false) keep every line, so wording changes about limits show up too.
export function normalize(text, ignore = [], keepAll = false) {
  const res = ignore.map((r) => new RegExp(r));
  const out = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/[\u00a0\u2000-\u200b\u3000]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line || (!keepAll && !/\d/.test(line))) continue;
    if (GLOBAL_IGNORE.some((r) => r.test(line)) || res.some((r) => r.test(line))) continue;
    if (line.length > 400) line = line.slice(0, 400) + ' …';
    if (out[out.length - 1] !== line) out.push(line);
  }
  return out;
}

async function fetchPage(browser, url, mainOnly = false) {
  const ctx = await browser.newContext({
    userAgent: UA,
    locale: 'en-US',
    viewport: { width: 1366, height: 1600 },
    extraHTTPHeaders: { 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7' },
  });
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const status = resp ? resp.status() : 0;
    if (status >= 400) throw new Error(`HTTP ${status}`);
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const read = () =>
      page.evaluate((mainOnly) => {
        document.querySelectorAll(mainOnly ? 'script,style,noscript,nav,footer,aside,header' : 'script,style,noscript,nav,footer').forEach((n) => n.remove());
        // Help pages: read only the article body, so sidebar and navigation edits are not reported as changes.
        if (mainOnly) {
          const main = document.querySelector('article, main, [role=main]');
          if (main && main.innerText.trim().length > 200) return main.innerText;
        }
        return document.body ? document.body.innerText : '';
      }, mainOnly);
    let text = await read();
    if (!PRICE_HINT.test(text)) {
      await page.waitForTimeout(6000);
      text = await read();
    }
    return text;
  } finally {
    await ctx.close();
  }
}

function gitDiff(file) {
  try {
    return execFileSync('git', ['diff', '--no-color', '-U1', '--', file], { cwd: ROOT, encoding: 'utf8' });
  } catch {
    return '';
  }
}

function tracked(file) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', file], { cwd: ROOT, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const only = (arg('--only') || '').split(',').filter(Boolean);
  const pages = [];
  for (const file of vendorFiles()) {
    const doc = loadFile(file);
    const p = doc.vendor;
    if (only.length && !only.includes(p.id)) continue;
    for (const pg of p.pages) pages.push({ provider: p.id, url: pg.url, ignore: pg.ignore || [], expectPrices: pg.expect_prices !== false, id: pageId(p.id, pg.url) });
  }
  mkdirSync(SNAP_DIR, { recursive: true });

  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
  const report = { date: new Date().toISOString().slice(0, 10), checked: pages.length, ok: [], changed: [], added: [], removed: [], failed: [] };
  try {
    for (const pg of pages) {
      let lines = null;
      let error = null;
      for (let attempt = 1; attempt <= 3 && !lines; attempt++) {
        try {
          const text = await fetchPage(browser, pg.url, !pg.expectPrices);
          const norm = normalize(text, pg.ignore, !pg.expectPrices);
          if (norm.length < MIN_LINES || (pg.expectPrices && !PRICE_HINT.test(norm.join('\n'))))
            throw new Error(`page loaded but no prices found (${norm.length} lines) — blocked, empty or redesigned`);
          lines = norm;
        } catch (e) {
          error = String(e.message || e).split('\n')[0].slice(0, 300);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 4000 * attempt));
        }
      }
      const file = join(SNAP_DIR, pg.id + '.txt');
      const rel = relative(ROOT, file);
      if (!lines) {
        report.failed.push({ provider: pg.provider, url: pg.url, error });
        console.log(`✗ ${pg.provider} ${pg.url}: ${error}`);
        continue;
      }
      const isNew = !existsSync(file) || !tracked(rel);
      writeFileSync(file, lines.join('\n') + '\n');
      if (isNew) {
        report.added.push({ provider: pg.provider, url: pg.url, file: rel, lines: lines.length });
        console.log(`+ ${pg.provider} ${pg.url} (new snapshot, ${lines.length} lines)`);
        continue;
      }
      const diff = gitDiff(rel);
      if (diff) {
        const plus = diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).length;
        const minus = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).length;
        report.changed.push({ provider: pg.provider, url: pg.url, file: rel, plus, minus, diff });
        console.log(`~ ${pg.provider} ${pg.url} (+${plus} −${minus})`);
      } else {
        report.ok.push({ provider: pg.provider, url: pg.url });
        console.log(`= ${pg.provider} ${pg.url}`);
      }
    }
  } finally {
    await browser.close();
  }

  // Snapshots for pages no longer listed.
  if (!only.length) {
    const live = new Set(pages.map((p) => p.id + '.txt'));
    for (const f of readdirSync(SNAP_DIR)) {
      if (f.endsWith('.txt') && !live.has(f)) {
        rmSync(join(SNAP_DIR, f));
        report.removed.push({ file: `watch/snapshots/${f}` });
      }
    }
  }

  const reportPath = arg('--report');
  if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
  const summaryPath = arg('--summary');
  if (summaryPath) writeFileSync(summaryPath, prBody(report));

  const providers = [...new Set([...report.changed, ...report.added].map((c) => c.provider))];
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `changed=${report.changed.length + report.added.length + report.removed.length}\n` +
        `providers=${providers.join(', ')}\n` +
        `failed=${report.failed.length}\n`,
    );
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, stepSummary(report));
  console.log(
    `\nchecked ${report.checked}: ${report.ok.length} unchanged, ${report.changed.length} changed, ` +
      `${report.added.length} new, ${report.removed.length} removed, ${report.failed.length} failed`,
  );
}

function prBody(r) {
  const out = [
    `The daily check on ${r.date} found differences on official plan pages.`,
    '',
    'Only the text snapshots in `watch/snapshots/` were updated (on branch `watch/plan-pages`). No data was changed.',
    '',
    '**To review:** open each page and compare it with the matching file in `data/vendors/`. If a price, model or limit really changed, ' +
      'update the data (and `verified`) in a pull request from `watch/plan-pages`. Merging that branch accepts the new snapshots as the baseline.',
    '',
  ];
  for (const c of r.changed) {
    let diff = c.diff.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l));
    const cut = diff.length > 80;
    diff = diff.slice(0, 80);
    out.push(`### ${c.provider}: ${c.url}`, '', `+${c.plus} −${c.minus} lines in \`${c.file}\``, '', '```diff', ...diff, cut ? '… (truncated)' : '', '```', '');
  }
  if (r.added.length) {
    out.push('### New snapshots (no earlier baseline)', '');
    for (const a of r.added) out.push(`- ${a.provider}: ${a.url} (${a.lines} lines)`);
    out.push('');
  }
  if (r.removed.length) {
    out.push('### Removed snapshots (page no longer listed)', '');
    for (const x of r.removed) out.push(`- \`${x.file}\``);
    out.push('');
  }
  if (r.failed.length) {
    out.push('### Pages that could not be fetched', '');
    for (const f of r.failed) out.push(`- ${f.provider}: ${f.url} — ${f.error}`);
    out.push('');
  }
  return out.join('\n');
}

function stepSummary(r) {
  const rows = [
    ...r.changed.map((c) => `| ${c.provider} | changed (+${c.plus} −${c.minus}) | ${c.url} |`),
    ...r.added.map((c) => `| ${c.provider} | new snapshot | ${c.url} |`),
    ...r.failed.map((c) => `| ${c.provider} | **failed**: ${c.error.replace(/\|/g, '/')} | ${c.url} |`),
    ...r.ok.map((c) => `| ${c.provider} | unchanged | ${c.url} |`),
  ];
  return `## Plan page check ${r.date}\n\n| vendor | result | page |\n|---|---|---|\n${rows.join('\n')}\n`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
