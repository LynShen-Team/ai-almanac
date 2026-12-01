// Turn the stored leaderboard snapshots (data/<source>.json) into rankings.json: every board's entries matched to
// the model keys of prices/v1/models.json, plus three composite rankings (overall, coding, math and reasoning).
//   node rankings/scripts/build.mjs            writes rankings/v1/rankings.json (validated) and prints coverage
//   node rankings/scripts/build.mjs --report   also lists every board entry that matched no model
// The prices build imports buildRankings() and validateRankings() and publishes the same file next to models.json.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const RANKINGS_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(RANKINGS_ROOT, 'data');
export const SCHEMA_PATH = join(RANKINGS_ROOT, 'schema', 'rankings.schema.json');
const SCHEMA_URL = 'https://loop.firmiana.si/prices/v1/rankings.schema.json';

// The boards read from each snapshot. `score` turns a snapshot entry into the board's number (higher is better).
const BOARDS = [
  {
    id: 'lmarena-text',
    source: 'lmarena',
    board: 'text',
    title: { en: 'LMArena Text', zh: 'LMArena 文本' },
    metric: { en: 'Arena score (style control), crowd-sourced blind votes', zh: '竞技场分（风格控制），众包盲评' },
  },
  {
    id: 'lmarena-text-math',
    source: 'lmarena',
    board: 'text-math',
    title: { en: 'LMArena Math', zh: 'LMArena 数学' },
    metric: { en: 'Arena score on math prompts in the text arena (style control)', zh: '文本竞技场里数学类提问的竞技场分（风格控制）' },
  },
  {
    id: 'lmarena-webdev',
    source: 'lmarena',
    board: 'webdev',
    title: { en: 'LMArena WebDev', zh: 'LMArena WebDev' },
    metric: { en: 'Arena score on building web apps (Code Arena), crowd-sourced blind votes', zh: '做网页应用的竞技场分（代码竞技场），众包盲评' },
  },
  {
    id: 'livebench-global',
    source: 'livebench',
    suites: null,
    title: { en: 'LiveBench Global', zh: 'LiveBench 总分' },
    metric: { en: 'Weighted mean of the suite scores, 0–100, as on livebench.ai', zh: '各题组得分的加权平均（0–100），与 livebench.ai 相同' },
  },
  {
    id: 'livebench-coding',
    source: 'livebench',
    suites: ['Coding'],
    title: { en: 'LiveBench Coding', zh: 'LiveBench 编程' },
    metric: { en: 'Coding suite score, 0–100', zh: '编程题组得分（0–100）' },
  },
  {
    id: 'livebench-reasoning',
    source: 'livebench',
    suites: ['Reasoning'],
    title: { en: 'LiveBench Reasoning', zh: 'LiveBench 推理' },
    metric: { en: 'Reasoning suite score, 0–100', zh: '推理题组得分（0–100）' },
  },
];

export const COMPOSITES = [
  { id: 'overall', title: { en: 'Overall', zh: '综合' }, inputs: ['lmarena-text', 'livebench-global'] },
  { id: 'coding', title: { en: 'Coding', zh: '编程' }, inputs: ['lmarena-webdev', 'livebench-coding'] },
  { id: 'reasoning', title: { en: 'Math and reasoning', zh: '数学与推理' }, inputs: ['lmarena-text-math', 'livebench-reasoning'] },
];

const RULE = {
  en:
    'Only models on sale (status active or preview) that appear on every input board are ranked. On each input board ' +
    'those models are ranked by the board\'s own score (a model\'s best entry counts; ties share the average rank) and ' +
    'the rank becomes a percentile, 100 × (n − rank) / (n − 1), where n is the number of ranked models. The composite ' +
    'score is the mean of the percentiles; ties are broken by the first input board\'s score. It says how a model ' +
    'places among these models, not how far ahead it is.',
  zh:
    '只排在售模型（状态为 active 或 preview），且须同时出现在每个来源榜上。在每个来源榜上按该榜自己的分数给这些模型排名' +
    '（同一模型取最好的一条；同分取平均名次），名次换成百分位：100 × (n − 名次) / (n − 1)，n 为参与排名的模型数。' +
    '综合分是各来源百分位的平均；同分时按第一个来源榜的分数排。它表示模型在这批模型里的位置，不表示领先多少。',
};

const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
export const isCurrent = (m) => m.status === 'active' || m.status === 'preview';
// Board names lose their trailing "(…)" settings; model names keep theirs ("Muse Spark 1.3 (Contributor)").
const norm = (s, board = false) =>
  String(s)
    .toLowerCase()
    .replace(board ? /(\s*\([^)]*\))+\s*$/ : /$^/, '')
    .replace(/[\s._/()]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

function readYaml(name) {
  return YAML.parse(readFileSync(join(DATA, name), 'utf8'), { schema: 'core' });
}
function readSnapshot(id) {
  const p = join(DATA, `${id}.json`);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}

// Raw entries of one board: [{ name, org, score, source_rank, ci?, votes? }], best first.
function rawEntries(def, snap) {
  if (def.source === 'lmarena') {
    const b = snap.boards[def.board];
    return {
      published: b.published,
      page: b.page,
      entries: b.entries.map((e) => ({ name: e.name, org: e.org, score: e.score, source_rank: e.rank, ci: e.ci, votes: e.votes })),
    };
  }
  // LiveBench: a suite score is the mean of its columns; the global average weights the suites as the release does.
  const suites = def.suites ? snap.suites.filter((s) => def.suites.includes(s.name)) : snap.suites;
  const scored = snap.entries
    .map((e) => {
      let sw = 0;
      let sum = 0;
      for (const s of suites) {
        const vals = s.columns.map((c) => e.scores[c]).filter((v) => typeof v === 'number');
        if (vals.length !== s.columns.length) return null; // a blank suite: no global score, as on the site
        const w = def.suites ? 1 : s.weight;
        sum += w * (vals.reduce((a, b) => a + b, 0) / vals.length);
        sw += w;
      }
      return sw ? { name: e.name, org: null, score: round(sum / sw, 2) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  scored.forEach((e) => (e.source_rank = 1 + scored.filter((x) => x.score > e.score).length));
  return { published: snap.published, page: 'https://livebench.ai/', entries: scored };
}

function matcher(models, mapping) {
  const index = new Map(); // norm → Set of keys
  const add = (n, key) => {
    if (!n) return;
    if (!index.has(n)) index.set(n, new Set());
    index.get(n).add(key);
  };
  const providerOf = new Map(models.map((m) => [m.key, m.provider]));
  for (const m of models) {
    add(norm(m.id), m.key);
    add(norm(m.name), m.key);
    for (const a of m.aliases || []) add(norm(a), m.key);
  }
  const ignore = new Set(mapping.ignore || []);
  return (source, e) => {
    const tag = `${source}:${e.name}`;
    if (ignore.has(tag)) return { key: null, why: 'ignored' };
    if (mapping.map?.[tag]) return providerOf.has(mapping.map[tag]) ? { key: mapping.map[tag], why: 'map' } : { key: null, why: `map target ${mapping.map[tag]} not in models` };
    let keys = [...(index.get(norm(e.name, true)) || [])];
    if (e.org) {
      const p = mapping.orgs?.[e.org];
      keys = keys.filter((k) => providerOf.get(k) === p);
    }
    if (keys.length === 1) return { key: keys[0], why: 'auto' };
    return { key: null, why: keys.length ? `ambiguous: ${keys.join(', ')}` : 'no model' };
  };
}

// Rank with ties sharing the average rank (1-based) by a score, higher first.
function avgRanks(items, score) {
  const sorted = [...items].sort((a, b) => score(b) - score(a));
  const out = new Map();
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && score(sorted[j + 1]) === score(sorted[i])) j++;
    for (let k = i; k <= j; k++) out.set(sorted[k], (i + j) / 2 + 1);
    i = j + 1;
  }
  return out;
}

// models: the models of models.json (key, provider, id, name, aliases, status).
export function buildRankings(models, { generatedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z') } = {}) {
  const { sources } = readYaml('sources.yaml');
  const mapping = readYaml('mapping.yaml');
  const match = matcher(models, mapping);
  const byKey = new Map(models.map((m) => [m.key, m]));
  const snaps = Object.fromEntries(sources.map((s) => [s.id, readSnapshot(s.id)]));
  const unmatched = {};
  const boards = [];
  for (const def of BOARDS) {
    const snap = snaps[def.source];
    if (!snap) continue;
    const raw = rawEntries(def, snap);
    const best = new Map();
    unmatched[def.id] = [];
    for (const e of raw.entries) {
      const { key, why } = match(def.source, e);
      if (!key) {
        unmatched[def.id].push({ name: e.name, source_rank: e.source_rank, why });
        continue;
      }
      const prev = best.get(key);
      if (!prev || e.score > prev.score) best.set(key, { ...e, key });
    }
    const entries = [...best.values()]
      .sort((a, b) => b.score - a.score)
      .map((e) => ({
        key: e.key,
        name: e.name,
        source_rank: e.source_rank,
        score: e.score,
        ...(e.ci ? { ci: e.ci } : {}),
        ...(e.votes !== undefined ? { votes: e.votes } : {}),
      }));
    boards.push({
      id: def.id,
      source: def.source,
      title: def.title,
      metric: def.metric,
      higher_is_better: true,
      url: raw.page,
      published: raw.published,
      retrieved_at: snap.retrieved_at,
      entry_count: raw.entries.length,
      unmatched_count: unmatched[def.id].length,
      entries,
    });
  }

  const boardById = new Map(boards.map((b) => [b.id, b]));
  const composites = COMPOSITES.filter((c) => c.inputs.every((i) => boardById.has(i))).map((c) => {
    const ins = c.inputs.map((i) => boardById.get(i));
    const scoreOf = ins.map((b) => new Map(b.entries.map((e) => [e.key, e.score])));
    const keys = [...scoreOf[0].keys()].filter((k) => isCurrent(byKey.get(k)) && scoreOf.every((s) => s.has(k)));
    const n = keys.length;
    const parts = ins.map((b, i) => {
      const ranks = avgRanks(keys, (k) => scoreOf[i].get(k));
      return new Map(keys.map((k) => [k, n > 1 ? (100 * (n - ranks.get(k))) / (n - 1) : 100]));
    });
    const rows = keys
      .map((k) => ({
        key: k,
        score: round(parts.reduce((s, p) => s + p.get(k), 0) / parts.length, 1),
        parts: Object.fromEntries(ins.map((b, i) => [b.id, { score: scoreOf[i].get(k), percentile: round(parts[i].get(k), 1) }])),
      }))
      .sort((a, b) => b.score - a.score || scoreOf[0].get(b.key) - scoreOf[0].get(a.key));
    rows.forEach((r, i) => (r.rank = i + 1));
    return {
      id: c.id,
      title: c.title,
      inputs: c.inputs,
      min_inputs: c.inputs.length,
      model_count: n,
      rule: RULE,
      entries: rows.map(({ rank, key, score, parts: p }) => ({ rank, key, score, parts: p })),
    };
  });

  const doc = {
    schema: SCHEMA_URL,
    version: 1,
    generated_at: generatedAt,
    license: 'CC-BY-4.0',
    attribution: sources.filter((s) => snaps[s.id]).map((s) => s.attribution),
    note:
      'Scores are copied from the public leaderboards listed in `sources`, each under its own licence and credited there; ' +
      'model keys are those of models.json. Composite rankings are computed here by the rule given with each one.',
    sources: sources
      .filter((s) => snaps[s.id])
      .map((s) => ({
        id: s.id,
        name: s.name,
        name_zh: s.name_zh,
        url: s.url,
        data_url: snaps[s.id].data_url || s.data_url,
        license: s.license,
        attribution: s.attribution,
        terms: s.terms,
        method: s.method,
        retrieved_at: snaps[s.id].retrieved_at,
        revision: snaps[s.id].revision || snaps[s.id].release || null,
      })),
    boards,
    composites,
  };
  return { doc, unmatched };
}

let validator;
export function validateRankings(doc) {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
    addFormats(ajv);
    validator = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')));
  }
  return validator(doc) ? [] : validator.errors.map((e) => `rankings.json ${e.instancePath} ${e.message}`);
}

// Minimal model list straight from the provider files, for a standalone run.
async function modelsFromPrices() {
  const { loadAll } = await import(pathToFileURL(join(RANKINGS_ROOT, '..', 'prices', 'scripts', 'lib.mjs')).href);
  const { providers } = loadAll();
  return providers.flatMap(({ provider: p, models }) =>
    models.map((m) => ({ key: `${p.id}/${m.id}`, provider: p.id, id: m.id, name: m.name, aliases: m.aliases || [], status: m.status })),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const models = await modelsFromPrices();
  const { doc, unmatched } = buildRankings(models);
  const errors = validateRankings(doc);
  if (errors.length) {
    for (const e of errors.slice(0, 50)) console.error('✗ ' + e);
    process.exit(1);
  }
  mkdirSync(join(RANKINGS_ROOT, 'v1'), { recursive: true });
  writeFileSync(join(RANKINGS_ROOT, 'v1', 'rankings.json'), JSON.stringify(doc, null, 1) + '\n');
  const cur = new Set(models.filter(isCurrent).map((m) => m.key));
  for (const b of doc.boards) {
    const onSale = b.entries.filter((e) => cur.has(e.key)).length;
    console.log(`${b.id}: ${b.entries.length} models matched (${onSale} on sale) from ${b.entry_count} entries; ${b.unmatched_count} unmatched`);
  }
  for (const c of doc.composites) console.log(`composite ${c.id}: ${c.model_count} models; top: ${c.entries.slice(0, 5).map((e) => e.key).join(', ')}`);
  if (process.argv.includes('--report')) {
    for (const [id, list] of Object.entries(unmatched)) {
      console.log(`\n${id} unmatched:`);
      for (const u of list) console.log(`  #${u.source_rank} ${u.name} — ${u.why}`);
    }
  }
}
