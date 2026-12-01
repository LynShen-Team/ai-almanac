// One reader per official deprecations page. Each takes the page text and returns records in the shape of
// schema/vendor.schema.json (without first_seen, which fetch.mjs keeps). Readers throw when the page no longer looks
// the way they expect, so a layout change gets reported instead of silently emptying the calendar.
import { parseDate } from './lib.mjs';

function need(cond, msg) {
  if (!cond) throw new Error(msg);
}

const codes = (s) => [...String(s || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
// Markdown cell -> plain text: links keep their text, code keeps its content, emphasis goes.
export const plain = (s) =>
  String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._\-/@]*$/;
const isModelId = (s) => MODEL_ID.test(s) && !s.startsWith('/') && /[a-z]/i.test(s) && /\d|-/.test(s);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

function replacementOf(cell) {
  const ids = codes(cell).filter(isModelId);
  const text = plain(cell);
  const bare = ids.join(', ');
  const none = /no (one-to-one )?replacement|^n\/?a$|^-+$|^$/i.test(text);
  return { replacement: ids, replacement_text: none ? (text && !/^n\/?a$|^-+$/i.test(text) ? text : null) : text && text !== bare && text !== ids.join(' or ') ? text : null };
}

// ---------------------------------------------------------------- Markdown pipe tables (with the heading above)
export function mdTables(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  const heads = [];
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      heads.length = h[1].length - 1;
      heads[h[1].length - 1] = plain(h[2]);
      continue;
    }
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|\s*:?-{3,}/.test(lines[i + 1] || '')) continue;
    const split = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
    const header = split(lines[i]).map((c) => plain(c).toLowerCase());
    const rows = [];
    let j = i + 2;
    for (; j < lines.length && /^\s*\|/.test(lines[j]); j++) {
      const cells = split(lines[j]);
      rows.push(Object.fromEntries(header.map((k, n) => [k, cells[n] ?? ''])));
    }
    out.push({ heading: heads.filter(Boolean).join(' › '), header, rows });
    i = j - 1;
  }
  return out;
}

const col = (row, ...names) => {
  for (const n of names) for (const k of Object.keys(row)) if (k.startsWith(n)) return row[k];
  return '';
};

// ---------------------------------------------------------------- OpenAI (developers.openai.com, Markdown version)
export function openai(text, src) {
  const tables = mdTables(text).filter((t) => t.header.some((h) => h.startsWith('shutdown date')));
  need(tables.length >= 2, 'openai: expected the upcoming and past deprecation tables');
  const recs = [];
  for (const t of tables) {
    const past = /past/i.test(t.heading);
    const featureTable = /feature|endpoint/i.test(t.heading) && !past;
    for (const row of t.rows) {
      const dateCell = col(row, 'shutdown date');
      const shutdown = parseDate((dateCell.match(/\*\*([^*]+)\*\*/) || [, plain(dateCell)])[1]);
      const earliest = /earliest/i.test(dateCell);
      const affected = col(row, 'affected');
      need(affected, `openai: a row in "${t.heading}" has no affected model`);
      const cleaned = affected.replace(/(Historical|Training|Usage) price[^|]*$/i, '').trim();
      const prefix = plain(cleaned.split('`')[0]);
      const ids = codes(cleaned);
      const isModel = !featureTable && ids.length > 0 && !ids[0].startsWith('/') && (prefix === '' || prefix.endsWith('('));
      const status = plain(col(row, 'status')).toLowerCase();
      recs.push({
        kind: isModel ? 'model' : 'feature',
        models: isModel ? ids : [],
        label: isModel ? (prefix.replace(/\($/, '').trim() || null) : plain(cleaned),
        state: past ? 'retired' : status.includes('restricted') ? 'restricted' : 'deprecated',
        announced: parseDate(plain(col(row, 'notice date'))),
        shutdown,
        precision: !shutdown ? 'tba' : earliest ? 'earliest' : 'exact',
        ...replacementOf(col(row, 'recommended replacement', 'listed replacement', 'replacement')),
        note: null,
        source: src.page,
      });
    }
  }
  need(recs.length > 10, `openai: only ${recs.length} rows read`);
  return recs;
}

// ---------------------------------------------------------------- Anthropic (platform.claude.com, Markdown version)
export function anthropic(text, src) {
  const tables = mdTables(text);
  const status = tables.find((t) => t.header.includes('api model name') && t.header.includes('current state'));
  need(status, 'anthropic: model status table not found');
  // Replacements come from the per-notice tables ("Retirement date | Deprecated model | Recommended replacement").
  const repl = new Map();
  const exactDate = new Map();
  for (const t of tables.filter((x) => x.header.includes('deprecated model'))) {
    for (const row of t.rows) {
      for (const id of codes(col(row, 'deprecated model'))) {
        repl.set(id, col(row, 'recommended replacement'));
        exactDate.set(id, parseDate(plain(col(row, 'retirement date'))));
      }
    }
  }
  const recs = [];
  for (const row of status.rows) {
    const id = plain(col(row, 'api model name'));
    const state = plain(col(row, 'current state')).toLowerCase();
    if (state !== 'deprecated' && state !== 'retired') continue; // active models have only a "not sooner than" date
    const dateText = plain(col(row, 'tentative retirement date', 'retirement date'));
    const shutdown = parseDate(dateText.replace(/^not sooner than\s*/i, '')) || exactDate.get(id) || null;
    recs.push({
      kind: 'model',
      models: [id],
      label: null,
      state,
      announced: parseDate(plain(col(row, 'deprecated'))),
      shutdown,
      precision: !shutdown ? 'tba' : /not sooner/i.test(dateText) ? 'earliest' : 'exact',
      ...replacementOf(repl.get(id) || ''),
      note: null,
      source: src.page,
    });
  }
  need(recs.length > 3, `anthropic: only ${recs.length} rows read`);
  return recs;
}

// ---------------------------------------------------------------- Google Gemini API (Markdoc tables)
export function markdocTables(text) {
  const out = [];
  const heads = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(#{1,4})\s+(.*?)\s*(\{%.*%\})?\s*$/);
    if (h) {
      heads.length = h[1].length - 1;
      heads[h[1].length - 1] = plain(h[2]);
      continue;
    }
    if (!/^\s*\{%\s*table\s*%\}/.test(lines[i])) continue;
    const blocks = [[]];
    let j = i + 1;
    for (; j < lines.length && !/\{%\s*\/table\s*%\}/.test(lines[j]); j++) {
      const l = lines[j];
      if (/^\s*---\s*$/.test(l)) blocks.push([]);
      else if (/^\s*\*\s?/.test(l)) blocks[blocks.length - 1].push(l.replace(/^\s*\*\s?/, '').trim());
      else if (l.trim() && blocks[blocks.length - 1].length) blocks[blocks.length - 1][blocks[blocks.length - 1].length - 1] += ' ' + l.trim();
    }
    const [header, ...rows] = blocks;
    const keys = header.map((c) => plain(c).toLowerCase());
    out.push({ heading: heads.filter(Boolean).join(' › '), header: keys, rows: rows.map((r) => Object.fromEntries(keys.map((k, n) => [k, r[n] ?? '']))) });
    i = j;
  }
  return out;
}

export function google(text, src, { now = Date.now() } = {}) {
  const tables = markdocTables(text).filter((t) => t.header.some((h) => h.startsWith('shutdown date')));
  need(tables.length >= 5, `google: expected the model tables, found ${tables.length}`);
  const todayStr = new Date(now).toISOString().slice(0, 10);
  const recs = [];
  for (const t of tables) {
    const deprecatedSection = /deprecated/i.test(t.heading.split(' › ').pop());
    for (const row of t.rows) {
      const ids = codes(col(row, 'model', 'agent'));
      if (!ids.length) continue;
      const shutdown = parseDate(plain(col(row, 'shutdown date')));
      if (!shutdown && !deprecatedSection) continue; // no date announced
      // A note in brackets after the replacement (for example automatic routing) is kept as the note.
      const cell = col(row, 'recommended replacement', 'replacement');
      const k = cell.indexOf('(');
      const r = replacementOf(k >= 0 ? cell.slice(0, k) : cell);
      const note = k >= 0 ? plain(cell.slice(k + 1).replace(/\)\s*$/, '')) : null;
      const retired = shutdown && shutdown < todayStr;
      recs.push({
        kind: /agent/i.test(t.heading) ? 'feature' : 'model',
        models: ids,
        label: /agent/i.test(t.heading) ? ids.join(', ') : null,
        state: 'deprecated',
        announced: null,
        shutdown,
        // Google lists the earliest possible date; past dates in the deprecated tables did happen.
        precision: !shutdown ? 'tba' : retired ? 'exact' : 'earliest',
        ...r,
        note,
        source: src.page,
      });
    }
  }
  need(recs.length > 5, `google: only ${recs.length} rows read`);
  return recs;
}

export const ADAPTERS = { openai, anthropic, google };

// Stable id inside a vendor: the first model id, or a slug of the feature label.
export function recordKey(r) {
  return r.models.length ? r.models[0] : slug(r.label || 'item');
}
