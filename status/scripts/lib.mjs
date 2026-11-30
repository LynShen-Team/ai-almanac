// Shared helpers: paths, loading sources and per-provider incident files, time maths.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE_URL = (process.env.SITE_URL || 'https://lynshen-team.github.io/ai-almanac/status/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';
export const DAY = 86400000;

export function loadSources() {
  return YAML.parse(readFileSync(join(DATA, 'sources.yaml'), 'utf8'));
}

export function incidentFile(id) {
  return join(DATA, 'incidents', `${id}.json`);
}

export function loadIncidents(id) {
  const f = incidentFile(id);
  if (!existsSync(f)) return null;
  return JSON.parse(readFileSync(f, 'utf8'));
}

export function saveIncidents(doc) {
  doc.incidents.sort((a, b) => (a.started_at < b.started_at ? 1 : a.started_at > b.started_at ? -1 : a.id < b.id ? -1 : 1));
  const text = JSON.stringify(doc, null, 2) + '\n';
  const f = incidentFile(doc.provider);
  const old = existsSync(f) ? readFileSync(f, 'utf8') : null;
  if (old !== text) writeFileSync(f, text);
  return old !== text;
}

// ISO 8601 in UTC with second precision, or null.
export function iso(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = typeof v === 'number' ? new Date(v) : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function apiMatcher(source) {
  const re = new RegExp(source.api || '.', 'i');
  // With no components listed, the title decides (a "." pattern always matches).
  return (inc) => (inc.components.length ? inc.components.some((c) => re.test(c)) : re.test(inc.title));
}

// Merge overlapping [start, end) intervals (ms).
export function union(intervals) {
  const xs = intervals.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of xs) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

// Minutes of `intervals` that fall inside [from, to).
export function minutesIn(intervals, from, to) {
  let ms = 0;
  for (const [a, b] of intervals) {
    const lo = Math.max(a, from);
    const hi = Math.min(b, to);
    if (hi > lo) ms += hi - lo;
  }
  return ms / 60000;
}

export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
export const monthKey = (ms) => new Date(ms).toISOString().slice(0, 7);
