// node --test router/test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Router } from '../lib/core.mjs';

// A fake upstream: /a answers 429 the first time, /b answers, /bad says the request is wrong, /s streams.
function upstream() {
  const seen = [];
  const srv = createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      const body = JSON.parse(b);
      seen.push({ path: req.url, auth: req.headers.authorization, model: body.model });
      if (req.url.startsWith('/a/')) return res.writeHead(429, { 'retry-after': '30' }), res.end('{"error":"rate"}');
      if (req.url.startsWith('/q/')) return res.writeHead(403, { 'content-type': 'application/json' }), res.end('{"error":{"message":"You exceeded your current quota"}}');
      if (req.url.startsWith('/bad/')) return res.writeHead(400, { 'content-type': 'application/json' }), res.end('{"error":{"message":"messages is required"}}');
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write('data: {"choices":[{"delta":{"content":"he"}}]}\n\n');
        setTimeout(() => res.end('data: {"choices":[{"delta":{"content":"llo"}}]}\n\ndata: [DONE]\n\n'), 20);
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ model: body.model, choices: [{ message: { content: 'ok from ' + req.url.split('/')[1] } }] }));
    });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, seen, url: `http://127.0.0.1:${srv.address().port}` })));
}

const catOf = (u) => ({
  providers: [
    { id: 'pa', name: 'A', base_url: u + '/a', key_url: 'https://a.example/keys', models: [{ id: 'big', rank: 1 }], pool: true },
    { id: 'pq', name: 'Q', base_url: u + '/q', key_url: 'https://q.example/keys', models: [{ id: 'big-q', rank: 2 }] },
    { id: 'pb', name: 'B', base_url: u + '/b', key_url: 'https://b.example/keys', models: [{ id: 'small', rank: 5 }, { id: 'vendor/big', rank: 3 }], pool: true },
    { id: 'pbad', name: 'Bad', base_url: u + '/bad', key_url: 'https://bad.example/keys', models: [{ id: 'oops' }] },
  ],
});
const text = async (out) => (typeof out.body === 'string' ? out.body : await new Response(out.body).text());

test('auto fails over from 429 and quota errors to the next provider', async () => {
  const up = await upstream();
  const r = new Router({ catalogue: catOf(up.url), keys: { pa: ['ka'], pq: ['kq'], pb: ['kb1', 'kb2'] } });
  const out = await r.forward('chat/completions', { model: 'auto', messages: [] });
  assert.equal(out.status, 200);
  assert.equal(out.headers['x-loop-provider'], 'pb');
  assert.equal(out.headers['x-loop-model'], 'vendor/big');
  assert.match(await text(out), /ok from b/);
  assert.deepEqual(up.seen.map((s) => s.path.split('/')[1]), ['a', 'q', 'b']);
  // pa and pq now rest: the next call goes straight to pb, with the other pb key.
  const out2 = await r.forward('chat/completions', { model: 'auto', messages: [] });
  assert.equal(out2.headers['x-loop-provider'], 'pb');
  assert.equal(up.seen.length, 4);
  assert.notEqual(up.seen[2].auth, up.seen[3].auth);
  up.srv.close();
});

test('provider/model and plain model names', async () => {
  const up = await upstream();
  const r = new Router({ catalogue: catOf(up.url), keys: { pa: ['ka'], pb: ['kb'] } });
  const out = await r.forward('chat/completions', { model: 'pb/small', messages: [] });
  assert.equal(out.headers['x-loop-model'], 'small');
  const miss = await r.forward('chat/completions', { model: 'nope', messages: [] });
  assert.equal(miss.status, 404);
  const ids = r.models().data.map((m) => m.id);
  assert.deepEqual(ids, ['auto', 'pa/big', 'pb/vendor/big', 'pb/small']);
  up.srv.close();
});

test('a malformed request is passed back, not retried', async () => {
  const up = await upstream();
  const r = new Router({ catalogue: catOf(up.url), keys: { pbad: ['k'], pb: ['kb'] } });
  const out = await r.forward('chat/completions', { model: 'oops', messages: [] });
  assert.equal(out.status, 400);
  assert.match(await text(out), /messages is required/);
  up.srv.close();
});

test('everything resting gives 503 with the reasons', async () => {
  const up = await upstream();
  const r = new Router({ catalogue: catOf(up.url), keys: { pa: ['ka'] } });
  const out = await r.forward('chat/completions', { model: 'auto', messages: [] });
  assert.equal(out.status, 503);
  assert.match(await text(out), /pa\/big: 429/);
  up.srv.close();
});

test('streams pass through', async () => {
  const up = await upstream();
  const r = new Router({ catalogue: catOf(up.url), keys: { pb: ['kb'] } });
  const out = await r.forward('chat/completions', { model: 'pb/small', stream: true, messages: [] });
  assert.equal(out.headers['content-type'], 'text/event-stream');
  assert.match(await text(out), /he.*llo.*\[DONE\]/s);
  up.srv.close();
});

// A fake LINUX DO: the token endpoint wants the code "good"; the user endpoint answers for its token.
function fakeOauth() {
  const srv = createServer((req, res) => {
    if (req.url === '/oauth2/token') {
      let b = '';
      req.on('data', (c) => (b += c));
      return req.on('end', () => {
        const ok = new URLSearchParams(b).get('code') === 'good';
        res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' });
        res.end(JSON.stringify(ok ? { access_token: 'tok' } : { error: 'invalid_grant' }));
      });
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 99, username: 'tester', name: 'Tester', trust_level: 2 }));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, url: `http://127.0.0.1:${srv.address().port}` })));
}

test('hosted: sign in, one Loop key, own keys encrypted at rest, shared pool with a daily cap', async () => {
  const up = await upstream();
  const oa = await fakeOauth();
  const dir = mkdtempSync(join(tmpdir(), 'lr-'));
  writeFileSync(join(dir, 'cat.json'), JSON.stringify(catOf(up.url)));
  writeFileSync(join(dir, 'pool.json'), JSON.stringify({ keys: { pb: ['pool-key-b'], pq: ['not-allowed'] } }));
  const port = 18000 + Math.floor(Math.random() * 2000);
  const ORIGIN = 'https://loop.test';
  const p = spawn(process.execPath, [new URL('../server/hosted.mjs', import.meta.url).pathname], {
    env: {
      ...process.env,
      LOOP_ROUTER_SECRET: 'ab'.repeat(32),
      LOOP_ROUTER_DATA: join(dir, 'data'),
      LOOP_ROUTER_CATALOGUE: join(dir, 'cat.json'),
      LOOP_ROUTER_POOL: join(dir, 'pool.json'),
      LOOP_ROUTER_LISTEN: `127.0.0.1:${port}`,
      LOOP_PUBLIC_ORIGIN: ORIGIN,
      LOOP_LINUXDO_CLIENT_ID: 'lid',
      LOOP_LINUXDO_CLIENT_SECRET: 'lsecret',
      LOOP_OAUTH_TEST_ORIGIN: oa.url,
      POOL_DAILY: '2',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => p.stdout.once('data', r));
  const base = `http://127.0.0.1:${port}/router`;
  const j = (path, opt = {}) => fetch(base + path, { redirect: 'manual', ...opt, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } });
  const cookieOf = (r, name) => (r.headers.getSetCookie().find((c) => c.startsWith(name + '=')) || '').split(';')[0];
  try {
    const start = await j('/auth/linuxdo/start?lang=zh');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const nonce = cookieOf(start, 'loop_o');
    const back = await j(`/auth/linuxdo/callback?code=good&state=${encodeURIComponent(state)}`, { headers: { cookie: nonce } });
    assert.equal(back.headers.get('location'), ORIGIN + '/console/zh/');
    const session = cookieOf(back, 'loop_s');
    assert.ok(session.length > 20);
    const S = { cookie: session };
    const W = { cookie: session, origin: ORIGIN };

    let me = await (await j('/api/me', { headers: S })).json();
    assert.equal(me.user.name, 'Tester');
    assert.match(me.api_key, /^lr-/);
    assert.deepEqual(me.pool.providers, ['pb']); // pq is not marked pool: true
    const call = (key) => j('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: JSON.stringify({ model: 'auto', messages: [] }) });

    // No keys of its own: the shared pool, two a day.
    assert.equal((await call(me.api_key)).status, 200);
    assert.equal(up.seen.at(-1).auth, 'Bearer pool-key-b');
    assert.equal((await call(me.api_key)).status, 200);
    assert.equal((await call(me.api_key)).status, 429);

    // Writes need the console's origin.
    assert.equal((await j('/api/me/keys', { method: 'PUT', headers: S, body: JSON.stringify({ provider: 'pb', key: 'user-key-b-123' }) })).status, 403);
    me = await (await j('/api/me/keys', { method: 'PUT', headers: W, body: JSON.stringify({ provider: 'pb', key: 'user-key-b-123' }) })).json();
    assert.deepEqual(me.keys.pb.hint, ['…-123']);
    const { readdirSync, readFileSync } = await import('node:fs');
    for (const d of ['accounts', 'akeys', 'sessions']) for (const f of readdirSync(join(dir, 'data', d))) {
      const raw = readFileSync(join(dir, 'data', d, f), 'utf8');
      assert.ok(!raw.includes('user-key-b-123') && !raw.includes(me.api_key) && !raw.includes('Tester'), d);
    }
    assert.equal((await call(me.api_key)).status, 200);
    assert.equal(up.seen.at(-1).auth, 'Bearer user-key-b-123');
    assert.equal((await call('lr-wrong')).status, 401);

    const old = me.api_key;
    me = await (await j('/api/me/rotate', { method: 'POST', headers: W })).json();
    assert.notEqual(me.api_key, old);
    assert.equal((await call(old)).status, 401);
    assert.equal((await call(me.api_key)).status, 200);

    me = await (await j('/api/me/keys/pb', { method: 'DELETE', headers: W })).json();
    assert.deepEqual(me.keys, {});
    assert.equal((await j('/api/me', { method: 'DELETE', headers: W })).status, 200);
    assert.equal((await (await j('/api/me', { headers: S })).json()).signed_in, false);
    assert.equal((await call(me.api_key)).status, 401);
  } finally {
    p.kill();
    up.srv.close();
    oa.srv.close();
  }
});
