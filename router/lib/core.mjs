// Loop router core: one OpenAI-compatible endpoint in front of many free LLM APIs.
// Zero dependencies (Node 20+). Used by the local CLI (bin/loop-router.mjs) and the hosted service (server/hosted.mjs).
//
// catalogue: the router list published at https://loop.firmiana.si/prices/v1/free-router.json
//   { providers: [{ id, name, base_url, key_url, headers?, models: [{ id, rank?, context? }], limits?: { rpm, rpd } }] }
// keys: { <provider id>: ["key", ...] }  (several keys per provider are used in turn)
//
// Routing: model "auto" (or "free", or none) tries every provider that has a key, strongest model first;
// "<provider>/<model>" goes to that provider only; any other name goes to the providers that list that model.
// A provider that answers 429, 402, 5xx or a quota error is rested and the next one is tried, as long as nothing has
// been sent to the client yet. The response is passed through unchanged (streaming too), with x-loop-provider and
// x-loop-model headers saying who answered.

const AUTO = new Set(['', 'auto', 'free', 'loop/auto', 'loop/free']);
const HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-encoding', 'content-length', 'upgrade', 'proxy-connection', 'te', 'trailer', 'set-cookie', 'alt-svc', 'strict-transport-security']);

export const canonModel = (s) => String(s || '').toLowerCase().replace(/^.*\//, '').replace(/:free$/, '').replace(/[^a-z0-9.]/g, '');

export class Router {
  constructor({ catalogue, keys, now = () => Date.now(), fetchImpl = globalThis.fetch, timeoutMs = 120000, log = () => {} }) {
    this.now = now;
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.log = log;
    this.state = new Map(); // `${provider}|${keyIndex}` -> { until, minute: [ts...], day, dayCount, dead }
    this.rr = new Map();
    this.setup(catalogue, keys);
  }

  setup(catalogue, keys) {
    this.providers = [];
    for (const p of catalogue?.providers || []) {
      const ks = (keys?.[p.id] || []).filter((k) => typeof k === 'string' && k.trim()).map((k) => k.trim());
      if (!ks.length || !p.base_url) continue;
      this.providers.push({ ...p, keys: ks, models: (p.models || []).map((m) => (typeof m === 'string' ? { id: m } : m)) });
    }
  }

  // Every (provider, model) the router can use, strongest first: catalogue rank, then provider order.
  all() {
    const out = [];
    this.providers.forEach((p, pi) => p.models.forEach((m, mi) => out.push({ p, m: m.id, rank: m.rank ?? 1000 + mi, pi })));
    return out.sort((a, b) => a.rank - b.rank || a.pi - b.pi);
  }

  candidates(model) {
    const name = String(model || '').trim();
    if (AUTO.has(name.toLowerCase())) return this.all();
    const slash = name.indexOf('/');
    if (slash > 0) {
      const p = this.providers.find((x) => x.id === name.slice(0, slash));
      if (p) return [{ p, m: name.slice(slash + 1), rank: 0, pi: 0 }];
    }
    const c = canonModel(name);
    const hits = this.all().filter((x) => canonModel(x.m) === c);
    return hits;
  }

  models() {
    const seen = new Set();
    const data = [{ id: 'auto', object: 'model', owned_by: 'loop' }];
    for (const { p, m } of this.all()) {
      const id = `${p.id}/${m}`;
      if (!seen.has(id)) (seen.add(id), data.push({ id, object: 'model', owned_by: p.id }));
    }
    return { object: 'list', data };
  }

  slot(p) {
    const t = this.now();
    const day = new Date(t).toISOString().slice(0, 10);
    const n = p.keys.length;
    const start = this.rr.get(p.id) || 0;
    for (let i = 0; i < n; i++) {
      const ki = (start + i) % n;
      const s = this.st(p.id, ki);
      if (s.dead || s.until > t) continue;
      s.minute = s.minute.filter((x) => t - x < 60000);
      if (s.day !== day) (s.day = day), (s.dayCount = 0);
      if (p.limits?.rpm && s.minute.length >= p.limits.rpm) continue;
      if (p.limits?.rpd && s.dayCount >= p.limits.rpd) continue;
      this.rr.set(p.id, ki + 1);
      return { ki, s };
    }
    return null;
  }

  st(pid, ki) {
    const k = `${pid}|${ki}`;
    if (!this.state.has(k)) this.state.set(k, { until: 0, minute: [], day: '', dayCount: 0, dead: false });
    return this.state.get(k);
  }

  rest(s, status, headers, text) {
    const t = this.now();
    if (status === 401) return void (s.dead = true);
    const ra = Number(headers?.get?.('retry-after'));
    const quota = status === 402 || /quota|insufficient|balance|exceeded your|limit.*(day|daily)|余额|额度|欠费/i.test(text || '');
    if (quota && status !== 429) s.until = t + 6 * 3600e3;
    else if (status === 429) s.until = t + (ra > 0 && ra < 86400 ? ra * 1000 : quota ? 3600e3 : 60e3);
    else s.until = t + 30e3; // 5xx, network
  }

  // Forward one request. body: parsed JSON. Returns { status, headers, body } where body is a web ReadableStream or
  // a string. path: 'chat/completions' | 'completions' | 'embeddings'.
  async forward(path, body, { signal } = {}) {
    const cands = this.candidates(body?.model);
    if (!this.providers.length) return err(400, 'no_keys', 'No provider keys configured.');
    if (!cands.length) return err(404, 'model_not_found', `No configured provider serves model "${body?.model}". GET /v1/models lists them.`);
    const tried = [];
    for (const c of cands) {
      const sl = this.slot(c.p);
      if (!sl) {
        tried.push(`${c.p.id}: resting`);
        continue;
      }
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), this.timeoutMs);
      const onAbort = () => ctl.abort();
      signal?.addEventListener('abort', onAbort);
      try {
        sl.s.minute.push(this.now());
        sl.s.dayCount++;
        const res = await this.fetch(`${c.p.base_url.replace(/\/$/, '')}/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${c.p.keys[sl.ki]}`, ...(c.p.headers || {}) },
          body: JSON.stringify({ ...body, model: c.m }),
          signal: ctl.signal,
        });
        if (res.ok) {
          const headers = {};
          res.headers.forEach((v, k) => !HOP.has(k) && (headers[k] = v));
          headers['x-loop-provider'] = c.p.id;
          headers['x-loop-model'] = c.m;
          this.log({ ok: true, provider: c.p.id, model: c.m, status: res.status });
          return { status: res.status, headers, body: res.body, provider: c.p.id, model: c.m, done: () => clearTimeout(timer) };
        }
        const text = await res.text().catch(() => '');
        clearTimeout(timer);
        tried.push(`${c.p.id}/${c.m}: ${res.status}`);
        this.log({ ok: false, provider: c.p.id, model: c.m, status: res.status });
        // A request the client got wrong fails the same way everywhere: pass it back instead of trying on.
        if ([400, 413, 422].includes(res.status) && !/model|not.?found|not.?support|unsupported|context|too long|maximum/i.test(text)) {
          return { status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'application/json', 'x-loop-provider': c.p.id }, body: text };
        }
        this.rest(sl.s, res.status, res.headers, text);
      } catch (e) {
        clearTimeout(timer);
        if (signal?.aborted) return err(499, 'client_closed', 'Client closed the request.');
        tried.push(`${c.p.id}/${c.m}: ${e.name === 'AbortError' ? 'timeout' : 'network error'}`);
        this.rest(sl.s, 0, null, '');
      } finally {
        signal?.removeEventListener('abort', onAbort);
      }
    }
    return err(503, 'all_providers_unavailable', `Every provider for "${body?.model || 'auto'}" is resting or failed: ${tried.join('; ') || 'none tried'}.`);
  }

  status() {
    const t = this.now();
    return this.providers.map((p) => ({
      provider: p.id,
      keys: p.keys.length,
      models: p.models.length,
      resting: p.keys.map((_, ki) => this.st(p.id, ki)).filter((s) => s.dead || s.until > t).length,
    }));
  }
}

const err = (status, code, message) => ({ status, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ error: { message, type: code, code } }) });

// Node http glue: handle one request against a router. auth(req) returns true when the caller may use it.
export async function serve(router, req, res, { prefix = '/v1', readLimit = 8 << 20 } = {}) {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.startsWith(prefix + '/') ? url.pathname.slice(prefix.length + 1) : null;
  if (req.method === 'GET' && path === 'models') return send(res, 200, router.models());
  if (req.method !== 'POST' || !['chat/completions', 'completions', 'embeddings'].includes(path)) return send(res, 404, { error: { message: 'Not found', type: 'not_found' } });
  let body;
  try {
    body = JSON.parse(await readBody(req, readLimit));
  } catch {
    return send(res, 400, { error: { message: 'Body must be JSON', type: 'invalid_request_error' } });
  }
  const ctl = new AbortController();
  res.on('close', () => !res.writableFinished && ctl.abort());
  const out = await router.forward(path, body, { signal: ctl.signal });
  await pipeOut(res, out);
}

export async function pipeOut(res, out) {
  res.writeHead(out.status, out.headers);
  if (typeof out.body === 'string' || !out.body) return void res.end(out.body || '');
  try {
    for await (const chunk of out.body) if (!res.write(chunk)) await new Promise((r) => res.once('drain', r));
  } catch {
    /* upstream or client went away */
  } finally {
    out.done?.();
    res.end();
  }
}

export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const parts = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > limit) return reject(new Error('too large')), req.destroy();
      parts.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

export function send(res, status, obj, extra = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...extra });
  res.end(JSON.stringify(obj));
}
