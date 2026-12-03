// Hosted Loop router (loop.firmiana.si/router/v1): the same router as the local CLI, run for people who would rather
// not run it themselves.
//
// People sign in to the console (https://loop.firmiana.si/console/) with Google or LINUX DO (server/auth.mjs), add the
// free provider keys they have, and get one Loop key (lr-...) and one base URL. An account without keys of its own uses
// the shared pool (keys the site operator registered, for providers whose terms let an app serve its users with its
// own key: catalogue pool: true), a small number of requests a day.
//
// Accounts are files under DATA/accounts, encrypted (AES-256-GCM) with a key derived from the server secret, so the
// files alone reveal nothing. Loop keys and session tokens are stored only as HMACs. Loop keys made before the console
// (DATA/byok, encrypted with the Loop key itself) keep working; no new ones are made that way.
//
// Environment:
//   LOOP_ROUTER_LISTEN     127.0.0.1:8797
//   LOOP_ROUTER_SECRET     64 hex chars (required)
//   LOOP_ROUTER_DATA       /var/lib/loop-router
//   LOOP_ROUTER_CATALOGUE  path to free-router.json (re-read when it changes)
//   LOOP_ROUTER_POOL       path to the pool key file { "keys": { "<provider>": ["key", ...] } } (optional)
//   LOOP_ROUTER_BASE       public base, default https://loop.firmiana.si/router
//   LOOP_PUBLIC_ORIGIN     https://loop.firmiana.si (the console and the Origin a browser write must carry)
//   POOL_DAILY (50) POOL_RPM (10) BYOK_RPM (120) SIGNUPS_PER_DAY (2000)
//   Sign-in: see server/auth.mjs
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, unlinkSync, renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, createHmac, hkdfSync, createCipheriv, createDecipheriv } from 'node:crypto';
import { Router, serve, send, readBody } from '../lib/core.mjs';
import { oauthConfig, authorizeUrl, Pending, identify, parseCookies, cookie, b64url } from './auth.mjs';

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
  signupsPerDay: num('SIGNUPS_PER_DAY', 2000),
};
const ORIGIN = env('LOOP_PUBLIC_ORIGIN', new URL(BASE).origin).replace(/\/$/, '');
const OAUTH = oauthConfig();
for (const d of ['byok', 'accounts', 'akeys', 'sessions', 'usage']) mkdirSync(join(DATA, d), { recursive: true, mode: 0o700 });

const day = () => new Date().toISOString().slice(0, 10);
const idOf = (key) => createHmac('sha256', SECRET).update(key).digest('hex');
const ipTag = (ip) => createHmac('sha256', SECRET).update('ip|' + day() + '|' + ip).digest('hex').slice(0, 24);
const encKey = (key) => Buffer.from(hkdfSync('sha256', Buffer.from(key), SECRET, 'loop-router byok v1', 32));
const writeAtomic = (f, s) => (writeFileSync(f + '.tmp', s, { mode: 0o600 }), renameSync(f + '.tmp', f));

function open(key, box) {
  const d = createDecipheriv('aes-256-gcm', encKey(key), Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8'));
}

// ---------------------------------------------------------------- catalogue and pool, re-read when the files change
const byokCache = new Map(); // id -> Router (keeps rest/limit state while warm)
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

// ---------------------------------------------------------------- accounts
const ACC_KEY = Buffer.from(hkdfSync('sha256', SECRET, Buffer.from('accounts'), 'loop-router account v1', 32));
function sealAcc(obj) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', ACC_KEY, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
}
function openAcc(box) {
  const d = createDecipheriv('aes-256-gcm', ACC_KEY, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8'));
}
const accId = (uid) => idOf('account|' + uid);
const accFile = (aid) => join(DATA, 'accounts', aid + '.json');
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
function loadAcc(aid) {
  if (!/^[0-9a-f]{64}$/.test(aid) || !existsSync(accFile(aid))) return null;
  try {
    return openAcc(readJson(accFile(aid)));
  } catch (e) {
    console.error('account read failed');
    return null;
  }
}
function saveAcc(aid, acc) {
  writeAtomic(accFile(aid), JSON.stringify(sealAcc(acc)));
  byokCache.delete('a:' + aid);
}
const newLoopKey = () => 'lr-' + randomBytes(24).toString('base64url');
function setLoopKey(aid, acc, key) {
  if (acc.key) {
    try {
      unlinkSync(join(DATA, 'akeys', idOf(acc.key) + '.json'));
    } catch {}
  }
  acc.key = key;
  writeAtomic(join(DATA, 'akeys', idOf(key) + '.json'), JSON.stringify({ a: aid }));
}
function accRouter(aid, acc) {
  let r = byokCache.get('a:' + aid);
  if (!r) {
    r = new Router({ catalogue: cat, keys: acc.keys || {} });
    byokCache.set('a:' + aid, r);
    if (byokCache.size > 2000) byokCache.delete(byokCache.keys().next().value);
  }
  return r;
}
function usage(aid) {
  const f = join(DATA, 'usage', aid + '.json');
  let u = { day: day(), count: 0 };
  try {
    const x = readJson(f);
    if (x.day === day()) u = x;
  } catch {}
  return { f, u };
}
const poolOpen = () => !!pool?.providers.length;

// ---------------------------------------------------------------- sessions
const SESSION_DAYS = 30;
const sessFile = (token) => join(DATA, 'sessions', idOf('session|' + token) + '.json');
function newSession(aid) {
  const token = b64url(randomBytes(32));
  writeAtomic(sessFile(token), JSON.stringify({ a: aid, exp: Date.now() + SESSION_DAYS * 864e5 }));
  return token;
}
function sessionOf(req) {
  const token = parseCookies(req.headers.cookie).loop_s;
  if (!token || token.length > 100) return null;
  try {
    const s = readJson(sessFile(token));
    if (s.exp < Date.now()) return unlinkSync(sessFile(token)), null;
    const acc = loadAcc(s.a);
    return acc ? { token, aid: s.a, acc } : null;
  } catch {
    return null;
  }
}
setInterval(() => {
  const dir = join(DATA, 'sessions');
  for (const n of readdirSync(dir)) {
    try {
      if (readJson(join(dir, n)).exp < Date.now()) unlinkSync(join(dir, n));
    } catch {}
  }
}, 6 * 3600e3).unref();

// ---------------------------------------------------------------- sign-in
const pending = new Pending();
const consoleUrl = (lang) => `${ORIGIN}/console/${lang === 'zh' ? 'zh/' : ''}`;
function redirect(res, to, cookies = []) {
  res.writeHead(302, { location: to, 'cache-control': 'no-store', ...(cookies.length ? { 'set-cookie': cookies } : {}) });
  res.end();
}

async function auth(req, res, rest, url) {
  const [pid, step] = rest.split('/');
  const p = OAUTH.providers[pid];
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
  if (!p) return redirect(res, consoleUrl(lang) + '#error=provider');
  if (step === 'start' && req.method === 'GET') {
    if (!hit('signin|' + ipTag(clientIp(req)), 30, 600e3)) return redirect(res, consoleUrl(lang) + '#error=busy');
    const { state, verifier, nonce } = pending.start(pid, { lang });
    return redirect(res, authorizeUrl(p, { state, verifier }), [cookie('loop_o', nonce, { path: '/router/auth', maxAge: 600 })]);
  }
  if (step === 'callback' && req.method === 'GET') {
    const state = url.searchParams.get('state') || '';
    const rec = pending.take(state, pid, parseCookies(req.headers.cookie).loop_o);
    const clear = cookie('loop_o', '', { path: '/router/auth', maxAge: 0 });
    if (!rec) return redirect(res, consoleUrl(lang) + '#error=expired', [clear]);
    const back = consoleUrl(rec.lang);
    if (url.searchParams.get('error') || !url.searchParams.get('code')) return redirect(res, back + '#error=denied', [clear]);
    let who;
    try {
      who = await identify(p, url.searchParams.get('code'), rec.verifier, { minTrust: OAUTH.minTrust });
    } catch (e) {
      console.error(`sign-in ${pid}: ${e.message}`);
      return redirect(res, back + (e.code === 'trust' ? '#error=trust' : '#error=failed'), [clear]);
    }
    const aid = accId(who.id);
    let acc = loadAcc(aid);
    if (!acc) {
      if (!hit('signup-all', L.signupsPerDay, 864e5)) return redirect(res, back + '#error=busy', [clear]);
      acc = { uid: who.id, created: new Date().toISOString(), keys: {} };
      setLoopKey(aid, acc, newLoopKey());
    }
    Object.assign(acc, { provider: who.provider, name: who.name, username: who.username || null, avatar: who.avatar, email: who.email, seen: new Date().toISOString() });
    saveAcc(aid, acc);
    return redirect(res, back, [clear, cookie('loop_s', newSession(aid), { path: '/router', maxAge: SESSION_DAYS * 86400 })]);
  }
  return bad(res, 404, 'Not found', 'not_found');
}

// ---------------------------------------------------------------- console API (same origin, session cookie)
function meView(s) {
  const { acc, aid } = s;
  const r = accRouter(aid, acc);
  const st = new Map(r.status().map((x) => [x.provider, x]));
  const own = Object.keys(acc.keys || {}).length;
  return {
    signed_in: true,
    user: { name: acc.name, username: acc.username, avatar: acc.avatar, provider: acc.provider, email: acc.email, since: acc.created },
    api_key: acc.key,
    base_url: BASE + '/v1',
    keys: Object.fromEntries(Object.entries(acc.keys || {}).map(([p, ks]) => [p, { count: ks.length, hint: ks.map((k) => '…' + k.slice(-4)), resting: st.get(p)?.resting || 0 }])),
    pool: { open: poolOpen(), used_by_key: !own, daily: L.poolDaily, today: usage(aid).u.count, providers: pool ? pool.providers.map((p) => p.id) : [] },
  };
}

async function me(req, res, rest) {
  const s = sessionOf(req);
  if (!s && rest === '' && req.method === 'GET') return send(res, 200, { signed_in: false }, { 'cache-control': 'no-store' });
  if (!s) return send(res, 401, { error: { message: 'Not signed in', type: 'unauthenticated' } }, { 'cache-control': 'no-store' });
  if (req.method !== 'GET') {
    // Writes come only from the console page itself.
    if (req.headers.origin !== ORIGIN) return bad(res, 403, 'Wrong origin', 'forbidden');
    if (!hit('write|' + s.aid, 60, 60e3)) return bad(res, 429, 'Slow down.', 'rate_limited');
  }
  const { acc, aid } = s;
  const nc = { 'cache-control': 'no-store' };
  if (rest === '' && req.method === 'GET') return send(res, 200, meView(s), nc);
  if (rest === 'keys' && req.method === 'PUT') {
    const body = JSON.parse((await readBody(req, 16 << 10)) || '{}');
    const clean = cleanKeys({ [body.provider]: body.key });
    if (!clean[body.provider]) return bad(res, 400, 'Unknown provider or malformed key.');
    const list = acc.keys[body.provider] || [];
    if (!list.includes(clean[body.provider][0])) list.push(clean[body.provider][0]);
    acc.keys[body.provider] = list.slice(-5);
    saveAcc(aid, acc);
    return send(res, 200, meView({ acc, aid }), nc);
  }
  const m = /^keys\/([a-z0-9-]+)(?:\/(\d+))?$/.exec(rest);
  if (m && req.method === 'DELETE') {
    const list = acc.keys[m[1]] || [];
    if (m[2] !== undefined) list.splice(Number(m[2]), 1);
    if (m[2] === undefined || !list.length) delete acc.keys[m[1]];
    saveAcc(aid, acc);
    return send(res, 200, meView({ acc, aid }), nc);
  }
  if (rest === 'rotate' && req.method === 'POST') {
    setLoopKey(aid, acc, newLoopKey());
    saveAcc(aid, acc);
    return send(res, 200, meView({ acc, aid }), nc);
  }
  if (rest === 'logout' && req.method === 'POST') {
    try {
      unlinkSync(sessFile(s.token));
    } catch {}
    return send(res, 200, { ok: true }, { ...nc, 'set-cookie': cookie('loop_s', '', { path: '/router', maxAge: 0 }) });
  }
  if (rest === '' && req.method === 'DELETE') {
    for (const f of [join(DATA, 'akeys', idOf(acc.key) + '.json'), accFile(aid), sessFile(s.token), join(DATA, 'usage', aid + '.json')]) {
      try {
        unlinkSync(f);
      } catch {}
    }
    byokCache.delete('a:' + aid);
    return send(res, 200, { deleted: true }, { ...nc, 'set-cookie': cookie('loop_s', '', { path: '/router', maxAge: 0 }) });
  }
  return bad(res, 404, 'Not found', 'not_found');
}

const bearer = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
// Caddy sets X-Real-IP to the client address (it trusts only the HAProxy in front of it).
const clientIp = (req) => String(req.headers['x-real-ip'] || '').trim() || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const bad = (res, status, message, type = 'invalid_request_error') => send(res, status, { error: { message, type } }, CORS);

async function api(req, res, path) {
  if (path === 'providers' && req.method === 'GET') {
    return send(res, 200, { sign_in: Object.keys(OAUTH.providers), pool: { open: poolOpen(), daily: L.poolDaily } }, { 'cache-control': 'no-store' });
  }
  if (path === 'me' || path.startsWith('me/')) return await me(req, res, path.slice(3));
  if (path === 'keys' || path === 'pool-key') return bad(res, 410, `Loop keys are made in the console now: ${ORIGIN}/console/`, 'gone');
  return bad(res, 404, 'Not found', 'not_found');
}

async function proxy(req, res, p) {
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  const key = bearer(req);
  if (!key.startsWith('lr-') || key.length > 100) return bad(res, 401, `Use your Loop key (lr-...) as the Bearer token. Get one at ${ORIGIN}/console/`, 'invalid_api_key');
  const kid = idOf(key);
  if (existsSync(join(DATA, 'akeys', kid + '.json'))) {
    const aid = readJson(join(DATA, 'akeys', kid + '.json')).a;
    const acc = loadAcc(aid);
    if (!acc || acc.key !== key) return bad(res, 401, 'Unknown key.', 'invalid_api_key');
    req.url = p;
    if (Object.keys(acc.keys || {}).length) {
      if (!hit('rpm|' + aid, L.byokRpm, 60e3)) return bad(res, 429, `More than ${L.byokRpm} requests a minute.`, 'rate_limited');
      return await serve(accRouter(aid, acc), req, res);
    }
    if (!poolOpen()) return bad(res, 402, `Add a provider key in the console first: ${ORIGIN}/console/ (the shared pool is not open yet).`, 'no_keys');
    if (p === '/v1/models') return await serve(pool, req, res);
    const { f, u } = usage(aid);
    if (u.count >= L.poolDaily) return bad(res, 429, `The shared pool gives ${L.poolDaily} requests a day. Add your own free keys in the console for more.`, 'daily_limit');
    if (!hit('rpm|' + aid, L.poolRpm, 60e3)) return bad(res, 429, `The shared pool allows ${L.poolRpm} requests a minute.`, 'rate_limited');
    u.count++;
    writeAtomic(f, JSON.stringify(u));
    return await serve(pool, req, res);
  }
  const b = byokRouter(key);
  if (!b) return bad(res, 401, 'Unknown key.', 'invalid_api_key');
  if (!hit('rpm|' + b.id, L.byokRpm, 60e3)) return bad(res, 429, `More than ${L.byokRpm} requests a minute.`, 'rate_limited');
  req.url = p;
  return await serve(b.r, req, res);
}

const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname.replace(/^\/router/, '');
    if (req.method === 'OPTIONS') return res.writeHead(204, p.startsWith('/v1/') ? CORS : {}), res.end();
    if (p === '/health') return send(res, 200, { ok: true, providers: cat.providers.length, pool: pool?.providers.length || 0, sign_in: Object.keys(OAUTH.providers) });
    if (p.startsWith('/auth/')) return await auth(req, res, p.slice(6), url);
    if (p.startsWith('/api/')) return await api(req, res, p.slice(5));
    if (p.startsWith('/v1/')) return await proxy(req, res, p);
    return bad(res, 404, 'Not found', 'not_found');
  } catch (e) {
    console.error('request:', e.message);
    if (!res.headersSent) bad(res, 500, 'Router error', 'server_error');
    else res.end();
  }
});
const [h, port] = env('LOOP_ROUTER_LISTEN', '127.0.0.1:8797').split(':');
srv.listen(Number(port), h, () => console.log(`loop-router hosted on ${h}:${port}, ${cat.providers.length} providers, pool ${pool?.providers.length || 0}, sign-in: ${Object.keys(OAUTH.providers).join(', ') || 'none'}`));
