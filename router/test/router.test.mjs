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

test('hosted: own keys are encrypted at rest; pool keys have a daily cap', async () => {
  const up = await upstream();
  const dir = mkdtempSync(join(tmpdir(), 'lr-'));
  writeFileSync(join(dir, 'cat.json'), JSON.stringify(catOf(up.url)));
  writeFileSync(join(dir, 'pool.json'), JSON.stringify({ keys: { pb: ['pool-key-b'], pq: ['not-allowed'] } }));
  const port = 18000 + Math.floor(Math.random() * 2000);
  const p = spawn(process.execPath, [new URL('../server/hosted.mjs', import.meta.url).pathname], {
    env: { ...process.env, LOOP_ROUTER_SECRET: 'ab'.repeat(32), LOOP_ROUTER_DATA: join(dir, 'data'), LOOP_ROUTER_CATALOGUE: join(dir, 'cat.json'), LOOP_ROUTER_POOL: join(dir, 'pool.json'), LOOP_ROUTER_LISTEN: `127.0.0.1:${port}`, POOL_DAILY: '2' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => p.stdout.once('data', r));
  const base = `http://127.0.0.1:${port}/router`;
  const j = (path, opt = {}) => fetch(base + path, { ...opt, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } });
  try {
    const made = await (await j('/api/keys', { method: 'POST', body: JSON.stringify({ keys: { pb: 'user-key-b-123', unknown: 'x-123456789' } }) })).json();
    assert.match(made.api_key, /^lr-/);
    assert.deepEqual(made.providers, ['pb']);
    const { readdirSync, readFileSync } = await import('node:fs');
    const f = readdirSync(join(dir, 'data', 'byok'))[0];
    assert.ok(!readFileSync(join(dir, 'data', 'byok', f), 'utf8').includes('user-key-b-123'));
    const chat = await j('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + made.api_key }, body: JSON.stringify({ model: 'auto', messages: [] }) });
    assert.equal(chat.status, 200);
    assert.equal(up.seen.at(-1).auth, 'Bearer user-key-b-123');
    assert.equal((await j('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer lr-wrong' }, body: '{}' })).status, 401);

    const pk = await (await j('/api/pool-key', { method: 'POST', body: JSON.stringify({ agree: true }) })).json();
    assert.match(pk.api_key, /^lrp-/);
    assert.deepEqual(pk.providers, ['pb']); // pq is not marked pool: true
    assert.equal((await j('/api/pool-key', { method: 'POST', body: JSON.stringify({ agree: true }) })).status, 429);
    const call = () => j('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + pk.api_key }, body: JSON.stringify({ messages: [] }) });
    assert.equal((await call()).status, 200);
    assert.equal(up.seen.at(-1).auth, 'Bearer pool-key-b');
    assert.equal((await call()).status, 200);
    assert.equal((await call()).status, 429);

    assert.equal((await j('/api/keys', { method: 'DELETE', headers: { authorization: 'Bearer ' + made.api_key } })).status, 200);
    assert.equal((await j('/api/keys', { headers: { authorization: 'Bearer ' + made.api_key } })).status, 401);
  } finally {
    p.kill();
    up.srv.close();
  }
});
