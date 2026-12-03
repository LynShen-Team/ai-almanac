// Hosted Loop router (loop.firmiana.si/router/v1): the same router as the local CLI, run for people who would rather
// not run it themselves.
//
// Two kinds of key:
//   lr-...   "bring your own keys": the person stores their own provider keys and gets one Loop key back. The provider
//            keys are encrypted with a key derived from the Loop key (HKDF, with a server secret as salt), so the
//            server can read them only while a request carrying that Loop key is being served; the files on disk
//            alone are not enough. We keep a hash of the Loop key, never the key.
//   lrp-...  shared pool: keys the site operator registered, for providers whose terms let an app serve its users
//            with its own key (catalogue: pool: true). Each pool key has a small daily cap.
//
// Environment:
//   LOOP_ROUTER_LISTEN     127.0.0.1:8797
//   LOOP_ROUTER_SECRET     64 hex chars (required)
//   LOOP_ROUTER_DATA       /var/lib/loop-router
//   LOOP_ROUTER_CATALOGUE  path to free-router.json (re-read when it changes)
//   LOOP_ROUTER_POOL       path to the pool key file { "keys": { "<provider>": ["key", ...] } } (optional)
//   LOOP_ROUTER_BASE       public base, default https://loop.firmiana.si/router
//   POOL_DAILY (50) POOL_RPM (10) BYOK_RPM (120) POOL_ISSUE_PER_IP (1 per day) POOL_ISSUE_PER_DAY (500) BYOK_ISSUE_PER_IP (20 per day)
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, unlinkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, createHash, createHmac, hkdfSync, createCipheriv, createDecipheriv } from 'node:crypto';
import { Router, serve, send, readBody } from '../lib/core.mjs';

const env = (k, d) => process.env[k] ?? d;
const num = (k, d) => Number(env(k, d));
const SECRET = Buffer.from(env('LOOP_ROUTER_SECRET', ''), 'hex');
if (SECRET.length < 32) throw new Error('LOOP_ROUTER_SECRET must be at least 32 bytes of hex');
const DATA = env('LOOP_ROUTER_DATA', '/var/lib/loop-router');
const BASE = env('LOOP_ROUTER_BASE', 'https://loop.firmiana.si/router').replace(/\/$/, '');
const CAT_PATH = env('LOOP_ROUTER_CATALOGUE', '/srv/loop-firmiana/current/prices/v1/free-router.json');
const POOL_PATH = env('LOOP_ROUTER_POOL', '');
const L = {
  poolDaily: num('POOL_DAILY', 50),
  poolRpm: num('POOL_RPM', 10),
  byokRpm: num('BYOK_RPM', 120),
  poolIssuePerIp: num('POOL_ISSUE_PER_IP', 1),
  poolIssuePerDay: num('POOL_ISSUE_PER_DAY', 500),
  byokIssuePerIp: num('BYOK_ISSUE_PER_IP', 20),
};
for (const d of ['byok', 'pool']) mkdirSync(join(DATA, d), { recursive: true, mode: 0o700 });

const day = () => new Date().toISOString().slice(0, 10);
const idOf = (key) => createHmac('sha256', SECRET).update(key).digest('hex');
const ipTag = (ip) => createHmac('sha256', SECRET).update('ip|' + day() + '|' + ip).digest('hex').slice(0, 24);
const encKey = (key) => Buffer.from(hkdfSync('sha256', Buffer.from(key), SECRET, 'loop-router byok v1', 32));
const writeAtomic = (f, s) => (writeFileSync(f + '.tmp', s, { mode: 0o600 }), renameSync(f + '.tmp', f));

function seal(key, obj) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', encKey(key), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
}
function open(key, box) {
  const d = createDecipheriv('aes-256-gcm', encKey(key), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8'));
}

// ---------------------------------------------------------------- catalogue and pool, re-read when the files change
let cat = { providers: [] };
let catM = 0;
let pool = null;
let poolM = 0;
function refresh() {
  try {
    const m = statSync(CAT_PATH).mtimeMs;
    if (m !== catM) (cat = JSON.parse(readFileSync(CAT_PATH, 'utf8'))), (catM = m), (byokCache.clear()), (pool = null);
  } catch (e) {
    console.error('catalogue:', e.message);
  }
  if (POOL_PATH && existsSync(POOL_PATH)) {
    const m = statSync(POOL_PATH).mtimeMs;
    if (m !== poolM || !pool) {
      const keys = JSON.parse(readFileSync(POOL_PATH, 'utf8')).keys || {};
      const allowed = Object.fromEntries(Object.entries(keys).filter(([p]) => cat.providers.find((x) => x.id === p && x.pool)));
      pool = new Router({ catalogue: cat, keys: allowed });
      poolM = m;
    }
  }
}
refresh();
setInterval(refresh, 60e3).unref();

// ---------------------------------------------------------------- counters (in memory; reset on restart is fine)
const counters = new Map();
function hit(k, limit, windowMs) {
  const t = Date.now();
  const a = (counters.get(k) || []).filter((x) => t - x < windowMs);
  if (a.length >= limit) return counters.set(k, a), false;
  a.push(t);
  counters.set(k, a);
  return true;
}
setInterval(() => {
  const t = Date.now();
  for (const [k, a] of counters) if (!a.length || t - a[a.length - 1] > 864e5) counters.delete(k);
}, 3600e3).unref();

const byokCache = new Map(); // id -> Router (keeps rest/limit state while warm)
function byokRouter(key) {
  const id = idOf(key);
  const f = join(DATA, 'byok', id + '.json');
  if (!existsSync(f)) return null;
  let r = byokCache.get(id);
  if (!r) {
    let keys;
    try {
      keys = open(key, JSON.parse(readFileSync(f, 'utf8'))).keys;
    } catch {
      return null;
    }
    r = new Router({ catalogue: cat, keys });
    byokCache.set(id, r);
    if (byokCache.size > 2000) byokCache.delete(byokCache.keys().next().value);
  }
  return { id, r };
}

function poolRecord(key) {
  const f = join(DATA, 'pool', idOf(key) + '.json');
  if (!existsSync(f)) return null;
  const rec = JSON.parse(readFileSync(f, 'utf8'));
  if (rec.day !== day()) (rec.day = day()), (rec.count = 0);
  return { f, rec };
}

function cleanKeys(input) {
  const out = {};
  for (const [p, v] of Object.entries(input || {})) {
    if (!cat.providers.find((x) => x.id === p)) continue;
    const list = [v]
      .flat()
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 8 && s.length <= 400 && /^[\x21-\x7e]+$/.test(s))
      .slice(0, 10);
    if (list.length) out[p] = list;
  }
  return out;
}

const bearer = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
// Caddy sets X-Real-IP to the client address (it trusts only the HAProxy in front of it).
const clientIp = (req) => String(req.headers['x-real-ip'] || '').trim() || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS' };
const bad = (res, status, message, type = 'invalid_request_error') => send(res, status, { error: { message, type } }, CORS);

async function api(req, res, path) {
  if (path === 'keys' && req.method === 'POST') {
    if (!hit('issue|' + ipTag(clientIp(req)), L.byokIssuePerIp, 864e5)) return bad(res, 429, 'Too many keys created from this address today.', 'rate_limited');
    const body = JSON.parse((await readBody(req, 64 << 10)) || '{}');
    const keys = cleanKeys(body.keys);
    if (!Object.keys(keys).length) return bad(res, 400, 'Give at least one provider key: {"keys": {"groq": "gsk_..."}}');
    const key = 'lr-' + randomBytes(24).toString('base64url');
    writeAtomic(join(DATA, 'byok', idOf(key) + '.json'), JSON.stringify(seal(key, { keys, created: new Date().toISOString() })));
    return send(res, 201, { api_key: key, base_url: BASE + '/v1', providers: Object.keys(keys), note: 'Shown once. We keep only a hash of it; lose it and create a new one.' }, CORS);
  }
  if (path === 'keys' && ['GET', 'PUT', 'DELETE'].includes(req.method)) {
    const key = bearer(req);
    const b = key.startsWith('lr-') && byokRouter(key);
    if (!b) return bad(res, 401, 'Unknown key.', 'invalid_api_key');
    const f = join(DATA, 'byok', b.id + '.json');
    if (req.method === 'DELETE') return unlinkSync(f), byokCache.delete(b.id), send(res, 200, { deleted: true }, CORS);
    if (req.method === 'PUT') {
      const keys = cleanKeys(JSON.parse((await readBody(req, 64 << 10)) || '{}').keys);
      if (!Object.keys(keys).length) return bad(res, 400, 'Give at least one provider key.');
      writeAtomic(f, JSON.stringify(seal(key, { keys, updated: new Date().toISOString() })));
      byokCache.delete(b.id);
      return send(res, 200, { providers: Object.keys(keys) }, CORS);
    }
    return send(res, 200, { base_url: BASE + '/v1', providers: b.r.status() }, CORS);
  }
  if (path === 'pool-key' && req.method === 'POST') {
    if (!pool || !pool.providers.length) return bad(res, 503, 'The shared pool is not open yet.', 'pool_closed');
    const body = JSON.parse((await readBody(req, 4 << 10)) || '{}');
    if (body.agree !== true) return bad(res, 400, 'Send {"agree": true} to accept the pool rules.');
    if (!hit('pool-issue|' + ipTag(clientIp(req)), L.poolIssuePerIp, 864e5)) return bad(res, 429, 'One shared key per address per day.', 'rate_limited');
    if (!hit('pool-issue-all', L.poolIssuePerDay, 864e5)) return bad(res, 429, 'No more shared keys today. Try tomorrow, or bring your own keys.', 'rate_limited');
    const key = 'lrp-' + randomBytes(24).toString('base64url');
    writeAtomic(join(DATA, 'pool', idOf(key) + '.json'), JSON.stringify({ created: new Date().toISOString(), day: day(), count: 0 }));
    return send(res, 201, { api_key: key, base_url: BASE + '/v1', daily_requests: L.poolDaily, providers: pool.providers.map((p) => p.id) }, CORS);
  }
  if (path === 'pool' && req.method === 'GET') {
    return send(res, 200, { open: !!pool?.providers.length, daily_requests: L.poolDaily, providers: pool ? pool.status().map((s) => ({ provider: s.provider, available: s.keys - s.resting })) : [] }, CORS);
  }
  return bad(res, 404, 'Not found', 'not_found');
}

const srv = createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return res.writeHead(204, CORS), res.end();
    const url = new URL(req.url, 'http://x');
    const p = url.pathname.replace(/^\/router/, '');
    if (p === '/health') return send(res, 200, { ok: true, providers: cat.providers.length, pool: pool?.providers.length || 0 });
    if (p.startsWith('/api/')) return await api(req, res, p.slice(5));
    if (!p.startsWith('/v1/')) return bad(res, 404, 'Not found', 'not_found');
    for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
    const key = bearer(req);
    if (key.startsWith('lr-')) {
      const b = byokRouter(key);
      if (!b) return bad(res, 401, 'Unknown key.', 'invalid_api_key');
      if (!hit('rpm|' + b.id, L.byokRpm, 60e3)) return bad(res, 429, `More than ${L.byokRpm} requests a minute.`, 'rate_limited');
      req.url = p;
      return await serve(b.r, req, res);
    }
    if (key.startsWith('lrp-')) {
      const pr = poolRecord(key);
      if (!pr || !pool) return bad(res, 401, 'Unknown key.', 'invalid_api_key');
      if (p === '/v1/models') return (req.url = p), await serve(pool, req, res);
      if (pr.rec.count >= L.poolDaily) return bad(res, 429, `Shared keys get ${L.poolDaily} requests a day. Bring your own keys for more.`, 'daily_limit');
      if (!hit('rpm|' + idOf(key), L.poolRpm, 60e3)) return bad(res, 429, `Shared keys get ${L.poolRpm} requests a minute.`, 'rate_limited');
      pr.rec.count++;
      writeAtomic(pr.f, JSON.stringify(pr.rec));
      req.url = p;
      return await serve(pool, req, res);
    }
    return bad(res, 401, 'Use a Loop key (lr-... or lrp-...) as the Bearer token. Get one at https://loop.firmiana.si/prices/free.html', 'invalid_api_key');
  } catch (e) {
    console.error('request:', e.message);
    if (!res.headersSent) bad(res, 500, 'Router error', 'server_error');
    else res.end();
  }
});
const [h, port] = env('LOOP_ROUTER_LISTEN', '127.0.0.1:8797').split(':');
srv.listen(Number(port), h, () => console.log(`loop-router hosted on ${h}:${port}, ${cat.providers.length} providers, pool ${pool?.providers.length || 0}`));
