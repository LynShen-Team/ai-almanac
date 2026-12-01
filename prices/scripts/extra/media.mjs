// Non-text model prices (image, video, speech, embedding, rerank): data/media/<vendor>.yaml → v1/media.json.
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT, loadFile, utcToday, effectiveRows } from '../lib.mjs';

export const MEDIA_DIR = join(ROOT, 'data', 'media');

export const UNITS = {
  image: 'per generated image',
  second: 'per second of generated video or audio',
  video: 'per generated clip; `duration` gives its length in seconds',
  minute: 'per minute of input audio',
  hour: 'per hour of input audio',
  '1m_chars': 'per 1M characters of input text',
  '1m_tokens': 'per 1M tokens (`meter` says which tokens when a model has several)',
  '1k_requests': 'per 1,000 requests',
};
export const MODALITIES = ['image', 'video', 'tts', 'asr', 'embedding', 'rerank', 'music'];
const ROW_FIELDS = ['resolution', 'size', 'quality', 'duration', 'audio', 'mode', 'meter', 'note'];

let validator;
function schemaValidator() {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
    addFormats(ajv);
    validator = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', 'media-source.schema.json'), 'utf8')));
  }
  return validator;
}

function hostAllowed(url, domains) {
  try {
    const host = new URL(url).hostname;
    return domains.some((d) => host === d || host.endsWith('.' + d));
  } catch {
    return false;
  }
}

// Same conditions → same key; two rows with one key may not overlap in time.
function rowKey(r) {
  return JSON.stringify([r.tier || 'standard', r.currency, r.unit, ...ROW_FIELDS.slice(0, 7).map((f) => r[f] ?? null)]);
}

export function checkMedia(doc, file, today = new Date(Date.now() + 864e5).toISOString().slice(0, 10)) {
  const where = 'media/' + basename(file);
  const errors = [];
  const validate = schemaValidator();
  if (!validate(doc)) {
    for (const e of validate.errors) errors.push(`${where}: ${e.instancePath || '/'} ${e.message}`);
    return errors;
  }
  const p = doc.provider;
  if (basename(file, '.yaml') !== p.id) errors.push(`${where}: file name must be ${p.id}.yaml`);
  if (!hostAllowed(p.website, p.domains)) errors.push(`${where}: website is not on an official domain`);
  for (const page of p.pricing_pages) if (!hostAllowed(page.url, p.domains)) errors.push(`${where}: pricing page ${page.url} is not on an official domain`);
  const ids = new Set();
  for (const m of doc.models) {
    const at = `${where}: ${m.id}`;
    for (const id of [m.id, ...(m.aliases || [])]) {
      if (ids.has(id)) errors.push(`${at}: "${id}" is used twice`);
      ids.add(id);
    }
    for (const [k, url] of Object.entries(m.sources)) if (!hostAllowed(url, p.domains)) errors.push(`${at}: sources.${k} is not on an official domain`);
    if (m.verified > today) errors.push(`${at}: verified date ${m.verified} is in the future`);
    const spans = new Map();
    for (const [i, r] of m.prices.entries()) {
      const rat = `${at}: prices[${i}]`;
      if (r.source && !hostAllowed(r.source, p.domains)) errors.push(`${rat}: source is not on an official domain`);
      if (r.duration !== undefined && r.unit !== 'video') errors.push(`${rat}: duration is only for unit video`);
      if (r.unit === 'video' && r.duration === undefined) errors.push(`${rat}: unit video needs duration (seconds)`);
      if (r.meter && r.unit !== '1m_tokens') errors.push(`${rat}: meter is only for unit 1m_tokens`);
      const span = [r.from || '0000-00-00', r.until || '9999-12-31'];
      if (span[0] > span[1]) errors.push(`${rat}: from is after until`);
      const k = rowKey(r);
      for (const o of spans.get(k) || []) if (span[0] <= o[1] && o[0] <= span[1]) errors.push(`${rat}: same conditions as another row`);
      spans.set(k, [...(spans.get(k) || []), span]);
    }
    if (!effectiveRows(m.prices, utcToday()).length) errors.push(`${at}: no price row in force today`);
  }
  return errors;
}

export function loadMedia() {
  let names = [];
  try {
    names = readdirSync(MEDIA_DIR).filter((f) => f.endsWith('.yaml')).sort();
  } catch {
    /* no media files yet */
  }
  const docs = [];
  const errors = [];
  const seen = new Set();
  for (const n of names) {
    const file = join(MEDIA_DIR, n);
    let doc;
    try {
      doc = loadFile(file);
    } catch (e) {
      errors.push(`media/${n}: YAML error: ${e.message}`);
      continue;
    }
    const errs = checkMedia(doc, file);
    errors.push(...errs);
    if (errs.length) continue;
    if (seen.has(doc.provider.id)) errors.push(`media/${n}: duplicate provider id`);
    seen.add(doc.provider.id);
    docs.push(doc);
  }
  return { docs, errors };
}

const round = (x, d = 6) => Math.round(x * 10 ** d) / 10 ** d;

// Build the media.json object. `rank` orders vendors the same way as the text table.
export function buildMedia(docs, fx, { homepage, repository, generatedAt, rank = () => 0 }) {
  const today = utcToday();
  const sorted = [...docs].sort((a, b) => rank(a.provider.id) - rank(b.provider.id) || a.provider.id.localeCompare(b.provider.id));
  const providers = [];
  const models = [];
  for (const { provider: p, models: list } of sorted) {
    providers.push({
      id: p.id,
      name: p.name,
      name_zh: p.name_zh ?? null,
      region: p.region,
      website: p.website,
      pricing_pages: p.pricing_pages.map((x) => x.url),
      model_count: list.length,
    });
    for (const m of list) {
      const toRow = (r) => {
        const row = { tier: r.tier || 'standard', currency: r.currency, unit: r.unit, price: r.price };
        for (const f of ROW_FIELDS) row[f] = r[f] ?? null;
        row.source = r.source ?? m.sources.pricing;
        row.from = r.from ?? null;
        row.until = r.until ?? null;
        const converted = { fx_date: fx.date };
        for (const cur of ['USD', 'CNY', 'EUR']) {
          if (cur === r.currency) continue;
          const rate = fx.per_usd[cur] / fx.per_usd[r.currency];
          converted[cur] = { rate: round(rate), price: round(r.price * rate, 6) };
        }
        row.converted = converted;
        return row;
      };
      models.push({
        key: `${p.id}/${m.id}`,
        provider: p.id,
        id: m.id,
        name: m.name,
        modality: m.modality,
        status: m.status,
        family: m.family ?? null,
        aliases: m.aliases ?? [],
        release_date: m.release_date ?? null,
        open_weights: m.open_weights ?? null,
        prices: effectiveRows(m.prices, today).map(toRow),
        upcoming: m.prices.filter((r) => r.from && r.from > today).map(toRow),
        sources: { pricing: m.sources.pricing, specs: m.sources.specs ?? null },
        verified: m.verified,
        notes: m.notes ?? null,
      });
    }
  }
  return {
    schema: 'https://loop.firmiana.si/prices/v1/media.schema.json',
    version: 1,
    generated_at: generatedAt,
    license: 'CC-BY-4.0',
    homepage,
    repository,
    units: UNITS,
    fx,
    providers,
    models,
  };
}

const CSV = ['provider', 'model_id', 'model_name', 'modality', 'status', 'tier', 'currency', 'unit', 'price', ...ROW_FIELDS, 'from', 'until', 'source', 'verified'];

export function mediaCsv(set) {
  const cell = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [CSV.join(',')];
  for (const m of set.models) {
    for (const r of [...m.prices, ...m.upcoming]) {
      const rec = { ...r, provider: m.provider, model_id: m.id, model_name: m.name, modality: m.modality, status: m.status, verified: m.verified };
      lines.push(CSV.map((c) => cell(rec[c])).join(','));
    }
  }
  return lines.join('\n') + '\n';
}
