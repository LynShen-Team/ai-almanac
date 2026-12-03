// node --test router/test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { oauthConfig, authorizeUrl, Pending, identify, parseCookies, cookie, sha256, b64url } from '../server/auth.mjs';

const ENV = {
  LOOP_GOOGLE_CLIENT_ID: 'gid',
  LOOP_GOOGLE_CLIENT_SECRET: 'gsecret',
  LOOP_LINUXDO_CLIENT_ID: 'lid',
  LOOP_LINUXDO_CLIENT_SECRET: 'lsecret',
};

test('config: providers need both id and secret; redirect URIs on the registered origin', () => {
  const c = oauthConfig({ ...ENV, LOOP_LINUXDO_CLIENT_SECRET: '' });
  assert.deepEqual(Object.keys(c.providers), ['google']);
  assert.equal(c.providers.google.redirect, 'https://www.lynshen.org/auth/google/callback');
  assert.equal(oauthConfig({ ...ENV, LOOP_OAUTH_REDIRECT_BASE: 'https://x.test/' }).providers.linuxdo.redirect, 'https://x.test/auth/linuxdo/callback');
});

test('authorize URL carries PKCE, the loop. state and the registered redirect', () => {
  const p = oauthConfig(ENV).providers.linuxdo;
  const pend = new Pending();
  const { state, verifier } = pend.start('linuxdo');
  assert.ok(state.startsWith('loop.'));
  const u = new URL(authorizeUrl(p, { state, verifier }));
  assert.equal(u.origin + u.pathname, 'https://connect.linux.do/oauth2/authorize');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://www.lynshen.org/auth/linuxdo/callback');
  assert.equal(u.searchParams.get('code_challenge'), b64url(sha256(verifier)));
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('client_id'), 'lid');
});

test('a pending sign-in is used once, by the browser that started it, for its provider', () => {
  const pend = new Pending();
  const a = pend.start('google');
  assert.equal(pend.take(a.state, 'google', 'wrong'), null);
  const b = pend.start('google');
  assert.equal(pend.take(b.state, 'linuxdo', b.nonce), null);
  const c = pend.start('google', { lang: 'en' });
  assert.equal(pend.take(c.state, 'google', c.nonce).lang, 'en');
  assert.equal(pend.take(c.state, 'google', c.nonce), null);
});

function fakeFetch(user, seen) {
  return async (url, init = {}) => {
    seen.push({ url, init });
    if (String(url).includes('token')) return new Response(JSON.stringify({ access_token: 'at' }), { status: 200 });
    return new Response(JSON.stringify(user), { status: 200 });
  };
}

test('identify: Google sends the secret in the form and keeps only a verified email', async () => {
  const p = oauthConfig(ENV).providers.google;
  const seen = [];
  const who = await identify(p, 'code1', 'ver', { fetchImpl: fakeFetch({ sub: '42', name: 'Ann', email: 'a@x.test', email_verified: false, picture: 'http://insecure/p.png' }, seen) });
  assert.deepEqual(who, { id: 'google:42', provider: 'google', name: 'Ann', avatar: null, email: null });
  const form = new URLSearchParams(String(seen[0].init.body));
  assert.equal(form.get('client_secret'), 'gsecret');
  assert.equal(form.get('code_verifier'), 'ver');
  assert.equal(form.get('redirect_uri'), 'https://www.lynshen.org/auth/google/callback');
  assert.equal(seen[1].init.headers.authorization, 'Bearer at');
});

test('identify: LINUX DO uses basic auth and enforces the trust level', async () => {
  const p = oauthConfig(ENV).providers.linuxdo;
  const seen = [];
  const who = await identify(p, 'c', 'v', { minTrust: 1, fetchImpl: fakeFetch({ id: 7, username: 'neo', name: '', trust_level: 2, avatar_url: 'https://l.test/a.png' }, seen) });
  assert.equal(who.id, 'linuxdo:7');
  assert.equal(who.name, 'neo');
  assert.equal(seen[0].init.headers.authorization, 'Basic ' + Buffer.from('lid:lsecret').toString('base64'));
  assert.equal(new URLSearchParams(String(seen[0].init.body)).get('client_secret'), null);
  await assert.rejects(identify(p, 'c', 'v', { minTrust: 1, fetchImpl: fakeFetch({ id: 8, trust_level: 0 }, []) }), (e) => e.code === 'trust');
});

test('cookies', () => {
  assert.deepEqual(parseCookies('a=1; loop_s=x%2By'), { a: '1', loop_s: 'x+y' });
  assert.equal(cookie('loop_s', 'v', { path: '/router', maxAge: 10 }), 'loop_s=v; Path=/router; Secure; SameSite=Lax; HttpOnly; Max-Age=10');
});

test('hosted: start redirects to the provider; console API needs a session; old key endpoints are gone', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'loop-auth-'));
  writeFileSync(join(dir, 'cat.json'), JSON.stringify({ providers: [] }));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [new URL('../server/hosted.mjs', import.meta.url).pathname], {
    env: { ...process.env, ...ENV, LOOP_ROUTER_SECRET: 'ab'.repeat(32), LOOP_ROUTER_DATA: join(dir, 'data'), LOOP_ROUTER_CATALOGUE: join(dir, 'cat.json'), LOOP_ROUTER_LISTEN: `127.0.0.1:${port}` },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => child.stdout.once('data', r));
  try {
    const base = `http://127.0.0.1:${port}/router`;
    const s = await fetch(base + '/auth/google/start?lang=en', { redirect: 'manual' });
    assert.equal(s.status, 302);
    const loc = new URL(s.headers.get('location'));
    assert.equal(loc.hostname, 'accounts.google.com');
    assert.ok(loc.searchParams.get('state').startsWith('loop.'));
    assert.match(s.headers.get('set-cookie'), /^loop_o=.*Path=\/router\/auth/);
    // A callback without the browser cookie goes back to the console with an error and no session.
    const cb = await fetch(`${base}/auth/google/callback?code=x&state=${encodeURIComponent(loc.searchParams.get('state'))}`, { redirect: 'manual' });
    assert.equal(cb.status, 302);
    assert.equal(cb.headers.get('location'), 'https://loop.firmiana.si/console/zh/#error=expired');
    assert.doesNotMatch(cb.headers.get('set-cookie') || '', /loop_s=[^;]/);
    assert.deepEqual(await (await fetch(base + '/api/me')).json(), { signed_in: false });
    assert.equal((await fetch(base + '/api/me/rotate', { method: 'POST' })).status, 401);
    assert.equal((await fetch(base + '/api/keys', { method: 'POST', body: '{}' })).status, 410);
    assert.equal((await fetch(base + '/v1/models')).status, 401);
    assert.deepEqual((await (await fetch(base + '/api/providers')).json()).sign_in, ['google', 'linuxdo']);
  } finally {
    child.kill();
  }
});
