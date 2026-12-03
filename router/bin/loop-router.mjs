#!/usr/bin/env node
// loop-router: run one local OpenAI-compatible endpoint (one key, one base URL) over the free LLM APIs you have keys for.
//   loop-router init            write ~/.config/loop-router/config.json and list where to get each key
//   loop-router                 start the router (default http://127.0.0.1:4141/v1)
//   loop-router keys            where to get each provider's free key
//   loop-router status          which providers are set up
// Your provider keys stay in the config file (or environment variables) on this computer.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync } from 'node:fs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router, serve, send } from '../lib/core.mjs';

const CATALOGUE_URL = process.env.LOOP_ROUTER_CATALOGUE || 'https://loop.firmiana.si/prices/v1/free-router.json';
const DIR = process.env.LOOP_ROUTER_HOME || join(homedir(), '.config', 'loop-router');
const CFG = join(DIR, 'config.json');
const CACHE = join(DIR, 'catalogue.json');
const BUNDLED = join(dirname(fileURLToPath(import.meta.url)), '..', 'catalogue.json');
const zh = /^zh/i.test(process.env.LANG || process.env.LC_ALL || Intl.DateTimeFormat().resolvedOptions().locale || '');
const t = (en, z) => (zh ? z : en);

async function catalogue() {
  try {
    const r = await fetch(CATALOGUE_URL, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    mkdirSync(DIR, { recursive: true });
    writeFileSync(CACHE, JSON.stringify(d));
    return d;
  } catch {
    for (const f of [CACHE, BUNDLED]) if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
    throw new Error(t('Could not load the provider list from ', '无法读取服务商列表：') + CATALOGUE_URL);
  }
}

function loadConfig() {
  return existsSync(CFG) ? JSON.parse(readFileSync(CFG, 'utf8')) : null;
}

// Keys from the config file, then from environment variables named in the catalogue (GROQ_API_KEY, ...).
function keysFrom(cfg, cat) {
  const keys = {};
  for (const p of cat.providers) {
    const v = [cfg?.keys?.[p.id]].flat().filter(Boolean);
    for (const e of p.env || []) if (process.env[e]) v.push(...process.env[e].split(',').map((s) => s.trim()));
    if (v.length) keys[p.id] = [...new Set(v)];
  }
  return keys;
}

function listKeys(cat, cfg) {
  const have = keysFrom(cfg, cat);
  for (const p of cat.providers) {
    const name = zh && p.name_zh ? p.name_zh : p.name;
    console.log(`${have[p.id] ? '✓' : '·'} ${name.padEnd(22)} ${p.key_url}${p.env?.length ? `  (${p.env[0]})` : ''}`);
    if (p.free_summary) console.log(`    ${zh ? p.free_summary.zh : p.free_summary.en}`);
  }
}

const cmd = process.argv[2] || 'serve';
const cat = await catalogue();
let cfg = loadConfig();

if (cmd === 'init') {
  mkdirSync(DIR, { recursive: true });
  if (!cfg) {
    cfg = { port: 4141, host: '127.0.0.1', local_key: 'sk-loop-' + randomBytes(18).toString('base64url'), keys: Object.fromEntries(cat.providers.map((p) => [p.id, ''])) };
    writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n');
    chmodSync(CFG, 0o600);
  }
  console.log(t('Config: ', '配置文件：') + CFG);
  console.log(t('Paste the keys you have into "keys" (one string, or a list of strings). Get them here:\n', '把你申请到的 key 填进 "keys"（一个字符串，或多个组成的列表）。申请地址：\n'));
  listKeys(cat, cfg);
  console.log(t('\nThen run: loop-router', '\n然后运行：loop-router'));
} else if (cmd === 'keys') {
  listKeys(cat, cfg);
} else if (cmd === 'status') {
  const r = new Router({ catalogue: cat, keys: keysFrom(cfg, cat) });
  console.log(JSON.stringify(r.status(), null, 2));
} else if (cmd === 'serve' || cmd === 'start') {
  if (!cfg) {
    console.error(t('No config yet. Run: loop-router init', '还没有配置，先运行：loop-router init'));
    process.exit(1);
  }
  const keys = keysFrom(cfg, cat);
  const router = new Router({ catalogue: cat, keys, log: (e) => process.env.LOOP_ROUTER_VERBOSE && console.error(JSON.stringify(e)) });
  if (!router.providers.length) {
    console.error(t('No provider keys in ', '配置里还没有任何 key：') + CFG);
    process.exit(1);
  }
  const want = Buffer.from(String(cfg.local_key || ''));
  const ok = (req) => {
    if (!want.length) return true;
    const got = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
    return got.length === want.length && timingSafeEqual(got, want);
  };
  const srv = createServer((req, res) => {
    if (!ok(req)) return send(res, 401, { error: { message: 'Wrong key: use local_key from ' + CFG, type: 'invalid_api_key' } });
    if (req.url === '/status') return send(res, 200, router.status());
    serve(router, req, res).catch(() => !res.headersSent && send(res, 500, { error: { message: 'router error' } }));
  });
  const port = Number(process.env.PORT || cfg.port || 4141);
  const host = cfg.host || '127.0.0.1';
  srv.listen(port, host, () => {
    console.log(t('Loop router is running.', 'Loop 路由已启动。'));
    console.log(`  base URL: http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/v1`);
    console.log(`  API key:  ${cfg.local_key}`);
    console.log(`  model:    auto  (${t('or provider/model, see', '或 服务商/模型，见')} GET /v1/models)`);
    console.log(t('  providers: ', '  服务商：') + router.providers.map((p) => p.id).join(', '));
  });
} else {
  console.log('loop-router [init|keys|status|serve]');
  process.exit(cmd === 'help' || cmd === '--help' ? 0 : 1);
}
