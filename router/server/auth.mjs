// Sign-in for the Loop console: Google and LINUX DO (OAuth 2 authorization code with PKCE). No passwords.
//
// The two OAuth apps are the LynShen ones, whose redirect URIs are registered on www.lynshen.org. The ingress there
// sends a callback whose `state` starts with "loop." on to https://loop.firmiana.si/router/auth/<p>/callback with the
// same query (deploy/server/lynshen-oauth-broker.caddy), so Loop needs no URI of its own at either provider. The token
// request repeats the registered redirect URI, as OAuth requires.
//
// Environment (deploy: /etc/loop-firmiana/oauth.env):
//   LOOP_GOOGLE_CLIENT_ID, LOOP_GOOGLE_CLIENT_SECRET, LOOP_LINUXDO_CLIENT_ID, LOOP_LINUXDO_CLIENT_SECRET
//   LOOP_OAUTH_REDIRECT_BASE   origin the redirect URIs are registered on (default https://www.lynshen.org)
//   LOOP_LINUXDO_MIN_TRUST     lowest LINUX DO trust level that may sign in (default 1)
//   LOOP_OAUTH_TEST_ORIGIN     tests only: http://127.0.0.1:<port> serves both providers' endpoints (anything else is ignored)
import { randomBytes, createHash } from 'node:crypto';

export const PROVIDERS = {
  google: {
    name: 'Google',
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    user: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile',
    basic: false,
  },
  linuxdo: {
    name: 'LINUX DO',
    authorize: 'https://connect.linux.do/oauth2/authorize',
    token: 'https://connect.linux.do/oauth2/token',
    user: 'https://connect.linux.do/api/user',
    scope: 'openid profile',
    basic: true,
  },
};

export function oauthConfig(env = process.env) {
  const base = String(env.LOOP_OAUTH_REDIRECT_BASE || 'https://www.lynshen.org').replace(/\/$/, '');
  const out = {};
  const test = /^http:\/\/127\.0\.0\.1:\d+$/.test(env.LOOP_OAUTH_TEST_ORIGIN || '') ? env.LOOP_OAUTH_TEST_ORIGIN : null;
  const at = (u) => (test ? test + new URL(u).pathname : u);
  for (const id of Object.keys(PROVIDERS)) {
    const P = id.toUpperCase();
    const clientId = String(env[`LOOP_${P}_CLIENT_ID`] || '').trim();
    const secret = String(env[`LOOP_${P}_CLIENT_SECRET`] || '').trim();
    if (clientId && secret) out[id] = { ...PROVIDERS[id], authorize: at(PROVIDERS[id].authorize), token: at(PROVIDERS[id].token), user: at(PROVIDERS[id].user), id, clientId, secret, redirect: `${base}/auth/${id}/callback` };
  }
  return { providers: out, minTrust: Number(env.LOOP_LINUXDO_MIN_TRUST ?? 1) };
}

export const b64url = (buf) => Buffer.from(buf).toString('base64url');
export const sha256 = (s) => createHash('sha256').update(s).digest();
export const STATE_PREFIX = 'loop.';

export function authorizeUrl(p, { state, verifier }) {
  const u = new URL(p.authorize);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', p.clientId);
  u.searchParams.set('redirect_uri', p.redirect);
  u.searchParams.set('scope', p.scope);
  u.searchParams.set('state', state);
  u.searchParams.set('code_challenge', b64url(sha256(verifier)));
  u.searchParams.set('code_challenge_method', 'S256');
  if (p.id === 'google') u.searchParams.set('prompt', 'select_account');
  return u.toString();
}

// Started sign-ins live in memory for ten minutes; a restart just means signing in again.
export class Pending {
  constructor(ttlMs = 600e3) {
    this.ttl = ttlMs;
    this.m = new Map();
  }
  start(provider, extra = {}) {
    const state = STATE_PREFIX + b64url(randomBytes(24));
    const verifier = b64url(randomBytes(32));
    const nonce = b64url(randomBytes(24));
    this.sweep();
    if (this.m.size > 5000) this.m.delete(this.m.keys().next().value);
    this.m.set(state, { provider, verifier, nonce: b64url(sha256(nonce)), at: Date.now(), ...extra });
    return { state, verifier, nonce };
  }
  // One use only. The browser must bring the nonce cookie set when it started.
  take(state, provider, nonce) {
    const rec = this.m.get(state);
    if (!rec) return null;
    this.m.delete(state);
    if (rec.provider !== provider || Date.now() - rec.at > this.ttl) return null;
    if (!nonce || b64url(sha256(nonce)) !== rec.nonce) return null;
    return rec;
  }
  sweep() {
    const t = Date.now();
    for (const [k, v] of this.m) if (t - v.at > this.ttl) this.m.delete(k);
  }
}

// Code → token → who. Returns { id: "<provider>:<subject>", provider, name, avatar, email? } or throws.
export async function identify(p, code, verifier, { minTrust = 1, fetchImpl = globalThis.fetch } = {}) {
  const form = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: p.redirect, code_verifier: verifier });
  const headers = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
  if (p.basic) headers.authorization = 'Basic ' + Buffer.from(`${encodeURIComponent(p.clientId)}:${encodeURIComponent(p.secret)}`).toString('base64');
  else form.set('client_id', p.clientId), form.set('client_secret', p.secret);
  const tr = await fetchImpl(p.token, { method: 'POST', headers, body: form, signal: AbortSignal.timeout(15000) });
  const tok = await tr.json().catch(() => ({}));
  if (!tr.ok || !tok.access_token) throw new Error(`token ${tr.status}`);
  const ur = await fetchImpl(p.user, { headers: { authorization: `Bearer ${tok.access_token}`, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  const u = await ur.json().catch(() => ({}));
  if (!ur.ok) throw new Error(`user ${ur.status}`);
  if (p.id === 'google') {
    if (!u.sub) throw new Error('no subject');
    return { id: `google:${u.sub}`, provider: 'google', name: String(u.name || u.email || 'Google user').slice(0, 80), avatar: safeUrl(u.picture), email: u.email_verified ? String(u.email).slice(0, 200) : null };
  }
  if (u.id === undefined || u.id === null) throw new Error('no subject');
  if (Number(u.trust_level ?? 0) < minTrust) {
    const e = new Error('trust');
    e.code = 'trust';
    throw e;
  }
  return { id: `linuxdo:${u.id}`, provider: 'linuxdo', name: String(u.name || u.username || 'LINUX DO').slice(0, 80), username: String(u.username || '').slice(0, 80), avatar: safeUrl(u.avatar_url), email: null };
}

function safeUrl(s) {
  try {
    const u = new URL(String(s || ''));
    return u.protocol === 'https:' ? u.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

export function parseCookies(h) {
  const out = {};
  for (const part of String(h || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export const cookie = (name, value, { path = '/', maxAge, httpOnly = true } = {}) =>
  `${name}=${encodeURIComponent(value)}; Path=${path}; Secure; SameSite=Lax${httpOnly ? '; HttpOnly' : ''}${maxAge !== undefined ? `; Max-Age=${maxAge}` : ''}`;
