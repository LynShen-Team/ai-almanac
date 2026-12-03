// Build the console into console/dist/ (index.html and zh/index.html): sign in with Google or LINUX DO, then one Loop
// key and base URL over the free provider keys you add. The page is static; everything personal comes from the hosted
// router (/router/api/me, router/server/hosted.mjs) after sign-in. It inlines the router catalogue (names, where to get
// a key, base URLs) from the built prices data, so it needs no other fetch.
// Built by scripts/post/31-console.mjs (theme, bar and control kit are added there and by 95-ui).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COPY_ICON } from '../../scripts/ui.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..');
const SITE_URL = (process.env.SITE_URL || 'https://loop.firmiana.si/console/').replace(/\/?$/, '/');
const DIST = join(ROOT, 'dist');

const src = [join(REPO, 'dist', 'prices', 'v1', 'free-router.json'), join(REPO, 'prices', 'dist', 'v1', 'free-router.json')].find(existsSync);
if (!src) {
  console.error('console: build prices first (no prices/v1/free-router.json found)');
  process.exit(1);
}
const cat = JSON.parse(readFileSync(src, 'utf8'));
const ICON = { zai: 'zhipu', sensenova: 'sensetime' };
const iconsDir = [join(REPO, 'prices', 'site', 'icons')].find(existsSync);
const MONO = new Set(['groq', 'openrouter']);
const providers = cat.providers.map((p) => {
  const ic = ICON[p.id] || p.id;
  return {
    id: p.id,
    n: p.name,
    nz: p.name_zh || p.name,
    r: p.region,
    k: p.key_url,
    b: p.base_url,
    e: p.env?.[0] || '',
    s: p.free_summary || null, // { en, zh }
    pool: !!p.pool,
    ic: iconsDir && existsSync(join(iconsDir, ic + '.svg')) ? ic : null,
    mono: MONO.has(ic),
  };
});

const STR = {
  en: {
    title: 'Console · Loop',
    desc: 'Sign in to Loop with Google or LINUX DO and put the free LLM API keys you have behind one OpenAI-compatible key and base URL.',
    signTitle: 'Sign in to the console',
    signLede: 'One key for every free LLM API.',
    google: 'Continue with Google',
    linuxdo: 'Continue with LINUX DO',
    signFine: 'Used only to know it is you. We read your name and picture, nothing else.',
    errors: { denied: 'Sign-in was cancelled.', expired: 'That sign-in expired. Try again.', failed: 'The provider did not confirm the sign-in. Try again.', trust: 'LINUX DO accounts need trust level 1 or above.', busy: 'Too many sign-ins right now. Try again in a few minutes.', provider: 'Unknown sign-in provider.', down: 'The console is not reachable right now.' },
    hello: 'Console',
    out: 'Sign out',
    endpoint: 'Your endpoint',
    baseUrl: 'Base URL',
    apiKey: 'API key',
    show: 'Show',
    hide: 'Hide',
    copy: 'Copy',
    copied: 'Copied',
    rotate: 'New key',
    rotateSure: 'Old key stops. Sure?',
    modelHint: 'Model auto picks the strongest free model and moves on when one runs out. provider/model picks one.',
    example: 'Example',
    providers: 'Provider keys',
    providersLede: (n) => `${n} connected. Get a free key from each provider and paste it here.`,
    intl: 'International',
    cn: 'China',
    connected: 'Connected',
    notConnected: 'Not connected',
    getKey: 'Get a key',
    add: 'Add',
    addMore: 'Add another',
    save: 'Save',
    cancel: 'Cancel',
    remove: 'Remove',
    resting: 'resting',
    pool: 'Shared pool',
    poolOpen: (d) => `Used when you have not added any key. ${d} requests a day.`,
    poolClosed: 'Not open yet. Add your own keys to start.',
    poolToday: (u, d) => `Today ${u} / ${d}`,
    poolInUse: 'In use',
    poolIdle: 'Not used: you have your own keys',
    local: 'Run it on your computer',
    localLede: 'Keys never leave your machine. Node.js 20+.',
    account: 'Account',
    via: { google: 'Google', linuxdo: 'LINUX DO' },
    since: (d) => `Since ${d}`,
    del: 'Delete account',
    delSure: 'Click again to delete everything',
    err: 'Something went wrong: ',
    other: 'Prices of free quotas',
  },
  zh: {
    title: '控制台 · Loop',
    desc: '用 Google 或 LINUX DO 登录 Loop，把你有的免费大模型 API key 合成一个 OpenAI 兼容的 key 和 base URL。',
    signTitle: '登录控制台',
    signLede: '一个 key，用上所有免费大模型。',
    google: '使用 Google 登录',
    linuxdo: '使用 LINUX DO 登录',
    signFine: '只用来确认是你本人，只读取名字和头像。',
    errors: { denied: '已取消登录。', expired: '登录已过期，请重试。', failed: '对方没有确认这次登录，请重试。', trust: 'LINUX DO 账号需要信任等级 1 以上。', busy: '登录的人太多，过几分钟再试。', provider: '不支持这个登录方式。', down: '控制台暂时连不上。' },
    hello: '控制台',
    out: '退出',
    endpoint: '你的接口',
    baseUrl: 'Base URL',
    apiKey: 'API Key',
    show: '显示',
    hide: '隐藏',
    copy: '复制',
    copied: '已复制',
    rotate: '换新 key',
    rotateSure: '旧 key 会失效，确定？',
    modelHint: '模型填 auto：先用最强的免费模型，额度用完自动换下一家。填 服务商/模型 则只用那一个。',
    example: '示例',
    providers: '服务商 key',
    providersLede: (n) => `已接入 ${n} 家。到各家免费申请 key，粘贴到这里。`,
    intl: '海外',
    cn: '国内',
    connected: '已接入',
    notConnected: '未接入',
    getKey: '申请 key',
    add: '添加',
    addMore: '再加一个',
    save: '保存',
    cancel: '取消',
    remove: '移除',
    resting: '暂停中',
    pool: '公用额度',
    poolOpen: (d) => `还没添加任何 key 时使用，每天 ${d} 次。`,
    poolClosed: '暂未开放，先添加自己的 key。',
    poolToday: (u, d) => `今天 ${u} / ${d}`,
    poolInUse: '使用中',
    poolIdle: '未使用：你已有自己的 key',
    local: '在自己电脑上运行',
    localLede: 'key 不离开你的电脑，需要 Node.js 20 以上。',
    account: '账号',
    via: { google: 'Google', linuxdo: 'LINUX DO' },
    since: (d) => `${d} 注册`,
    del: '删除账号',
    delSure: '再点一次，删除全部数据',
    err: '出错了：',
    other: '免费额度一览',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const G_LOGO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>';
const LD_LOGO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><defs><clipPath id="ldc"><circle cx="12" cy="12" r="11"/></clipPath></defs><g clip-path="url(#ldc)"><rect width="24" height="8" fill="#1c1c1e"/><rect y="8" width="24" height="8" fill="#f0f0f0"/><rect y="16" width="24" height="8" fill="#ffb003"/></g><circle cx="12" cy="12" r="11" fill="none" stroke="rgb(0 0 0 / 18%)"/></svg>';

const CSS = `*{box-sizing:border-box}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}
[hidden]{display:none!important}
code{font:13px/1.5 var(--aa-mono)}
.mut{color:var(--aa-ink-3)}
.box{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:16px;box-shadow:var(--aa-shadow)}
.cs{width:min(1080px,100% - 2 * var(--aa-gutter));margin-inline:auto;padding-block:clamp(24px,5vh,48px) 56px}
.cs-wait{min-height:50vh}
/* sign-in */
.si{max-width:400px;margin:clamp(24px,8vh,96px) auto 0;padding:36px 32px 28px;text-align:center}
.si h1{margin:0 0 8px;font:600 30px/1.15 var(--aa-serif);letter-spacing:-.01em}
.si>p{margin:0 0 26px;color:var(--aa-ink-2)}
.sso{display:flex;align-items:center;justify-content:center;gap:10px;height:46px;margin-top:10px;border:1px solid var(--aa-rule-2);border-radius:12px;background:var(--aa-card);color:var(--aa-ink);font-weight:500;text-decoration:none;transition:background .16s,border-color .16s}
.sso:hover{background:var(--aa-hover);border-color:var(--aa-ink-3)}
.sso svg{flex:none}
.si .fine{margin:22px 0 0;font-size:12.5px;color:var(--aa-ink-3)}
.si .err{margin:0 0 14px;padding:9px 12px;border-radius:10px;background:var(--aa-warn-bg);color:var(--aa-warn-ink);font-size:13.5px;text-align:left}
/* signed in */
.top{display:flex;align-items:center;gap:14px;margin-bottom:22px}
.top h1{margin:0;font:600 clamp(26px,3.4vw,34px)/1.1 var(--aa-serif);letter-spacing:-.01em;flex:1}
.av{width:36px;height:36px;border-radius:50%;object-fit:cover;background:var(--aa-bg-2);flex:none;display:grid;place-items:center;font-weight:600;color:var(--aa-ink-2)}
.who{display:flex;align-items:center;gap:10px;min-width:0}
.who b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
.who small{display:block;font-size:12px;color:var(--aa-ink-3)}
.lay{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}
.side{display:grid;gap:20px}
.card{padding:22px 24px}
.card h2{margin:0 0 4px;font:600 19px/1.3 var(--aa-serif)}
.card>.mut{margin:0 0 16px;font-size:13.5px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 13px;border:1px solid var(--aa-rule-2);border-radius:999px;background:var(--aa-card);color:var(--aa-ink);font:500 13px/1 var(--aa-sans);cursor:pointer;white-space:nowrap;text-decoration:none}
.btn:hover{background:var(--aa-hover)}
.btn.ink{background:var(--aa-ink);border-color:var(--aa-ink);color:var(--aa-card)}
.btn.ink:hover{opacity:.9}
.btn.warn{color:var(--aa-st3)}
.btn[disabled]{opacity:.5;cursor:default}
/* endpoint */
.ep{display:grid;gap:10px;margin:14px 0 12px}
.ep-row{display:grid;grid-template-columns:84px minmax(0,1fr) auto;align-items:center;gap:10px}
.ep-row>span{font-size:13px;color:var(--aa-ink-3)}
.val{display:flex;align-items:center;min-width:0;height:40px;padding:0 12px;border:1px solid var(--aa-rule);border-radius:10px;background:var(--aa-bg)}
.val code{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13.5px}
.acts{display:flex;gap:6px}
.hint{margin:0;font-size:13px;color:var(--aa-ink-3)}
details.ex{margin-top:12px}
details.ex summary{cursor:pointer;font-size:13px;color:var(--aa-ink-2)}
details.ex pre{margin:8px 0 0;padding:12px 14px;border-radius:10px;background:var(--aa-bg);border:1px solid var(--aa-rule);overflow-x:auto;font:12.5px/1.6 var(--aa-mono);white-space:pre}
/* providers */
.pv-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}
.grp{margin:18px 0 6px;font-size:12px;font-weight:600;letter-spacing:.04em;color:var(--aa-ink-3)}
.pl{list-style:none;margin:0;padding:0;border-top:1px solid var(--aa-rule)}
.pr{border-bottom:1px solid var(--aa-rule)}
.pr-m{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;min-height:58px;padding:8px 0}
.pn{display:flex;align-items:center;gap:11px;min-width:0}
.pn img,.pn .mk{width:24px;height:24px;flex:none;border-radius:6px}
.pn .mk{display:grid;place-items:center;background:var(--aa-bg-2);font:600 12px/1 var(--aa-sans);color:var(--aa-ink-2)}
:root[data-theme=dark] .pn img.mono{filter:invert(1)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .pn img.mono{filter:invert(1)}}
.pn b{display:block;font-weight:600;font-size:14.5px}
.pn small{display:block;font-size:12.5px;color:var(--aa-ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pn small .on{color:var(--aa-ok);font-weight:500}
.pr .acts{align-items:center}
.pr .lnk{font-size:13px;color:var(--aa-ink-2);white-space:nowrap;margin-right:4px}
.ed{display:grid;gap:8px;padding:0 0 14px 35px}
.ed .ks{display:flex;flex-wrap:wrap;gap:6px}
.ed .ks span{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 4px 0 10px;border-radius:999px;background:var(--aa-bg-2);font:12.5px/1 var(--aa-mono)}
.ed .ks button{width:22px;height:22px;border:0;border-radius:50%;background:none;color:var(--aa-ink-3);cursor:pointer;font-size:15px;line-height:1}
.ed .ks button:hover{background:var(--aa-hover);color:var(--aa-ink)}
.ed form{display:flex;gap:8px}
.ed input{flex:1;min-width:0;height:36px;padding:0 12px;border:1px solid var(--aa-rule-2);border-radius:10px;background:var(--aa-bg);color:inherit;font:13px var(--aa-mono);outline:none}
.ed input:focus{border-color:var(--aa-ink)}
.ed .bu{margin:0;font-size:12.5px;color:var(--aa-ink-3)}
.ed .bu code{font-size:12px}
/* side */
.side .card{padding:20px 22px}
.side h2{font-size:17px}
.meter{height:6px;margin:12px 0 6px;border-radius:999px;background:var(--aa-track);overflow:hidden}
.meter i{display:block;height:100%;background:var(--aa-ink);border-radius:inherit;transition:width .4s var(--aa-ease)}
.kv{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--aa-ink-3)}
.tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;background:var(--aa-bg-2);color:var(--aa-ink-2)}
.tag.on{background:rgb(61 154 91 / 14%);color:var(--aa-ok)}
.cmd{display:flex;align-items:center;gap:6px;margin-top:8px;padding:6px 6px 6px 12px;border-radius:10px;background:var(--aa-bg);border:1px solid var(--aa-rule)}
.cmd code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px}
.acct p{margin:0 0 12px;font-size:13px;color:var(--aa-ink-3)}
.msg{margin:10px 0 0;font-size:13px;color:var(--aa-st3)}
.k-copy{height:32px}
@media (max-width:880px){.lay{grid-template-columns:1fr}}
@media (max-width:560px){.card{padding:18px 16px}.ep-row{grid-template-columns:1fr auto}.ep-row>span{grid-column:1/-1;margin-bottom:-4px}.ed{padding-left:0}.pr .lnk{display:none}.who b{max-width:120px}.top h1{font-size:24px}}`;

// Copy buttons are filled in by the script (data-k-copy), so the kit's copy morph works on them.
const copyBtn = (t, attrs = '') => `<button type="button" class="k-copy btn" ${attrs}>${COPY_ICON}<span class="k-swap"><span>${esc(t.copy)}</span><span aria-hidden="true">${esc(t.copied)}</span></span></button>`;

function page(lang) {
  const t = STR[lang];
  const zh = lang === 'zh';
  const url = SITE_URL + (zh ? 'zh/' : '');
  const boot = JSON.stringify({ lang, providers, t: { ...t, title: undefined, desc: undefined, providersLede: undefined, poolOpen: undefined, poolToday: undefined, since: undefined } }).replace(/</g, '\\u003c');
  const start = (p) => `/router/auth/${p}/start?lang=${lang}`;
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(SITE_URL)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(SITE_URL)}zh/">
<meta name="color-scheme" content="light dark">
<style>${CSS}</style>
</head>
<body>
<main class="cs">
<div class="cs-wait" id="wait"></div>

<section class="si box" id="signin" hidden>
<h1>${esc(t.signTitle)}</h1>
<p>${esc(t.signLede)}</p>
<p class="err" id="err" hidden></p>
<a class="sso" href="${start('google')}">${G_LOGO}<span>${esc(t.google)}</span></a>
<a class="sso" href="${start('linuxdo')}">${LD_LOGO}<span>${esc(t.linuxdo)}</span></a>
<p class="fine">${esc(t.signFine)}</p>
</section>

<div id="app" hidden>
<div class="top"><h1>${esc(t.hello)}</h1><div class="who"><span class="av" id="av"></span><div><b id="uname"></b><small id="uvia"></small></div></div><button type="button" class="btn" id="logout">${esc(t.out)}</button></div>
<div class="lay">
<div class="main" style="display:grid;gap:20px;min-width:0">
<section class="card box">
<h2>${esc(t.endpoint)}</h2>
<div class="ep">
<div class="ep-row"><span>${esc(t.baseUrl)}</span><div class="val"><code id="base"></code></div><div class="acts">${copyBtn(t, 'id="cpBase"')}</div></div>
<div class="ep-row"><span>${esc(t.apiKey)}</span><div class="val"><code id="key"></code></div><div class="acts"><button type="button" class="btn" id="reveal">${esc(t.show)}</button>${copyBtn(t, 'id="cpKey"')}</div></div>
</div>
<p class="hint">${esc(t.modelHint)}</p>
<details class="ex"><summary>${esc(t.example)}</summary><pre id="ex"></pre></details>
</section>
<section class="card box">
<div class="pv-h"><h2>${esc(t.providers)}</h2></div>
<p class="mut" id="pvLede"></p>
<div id="plist"></div>
</section>
</div>
<aside class="side">
<section class="card box"><div class="kv"><h2 style="margin:0">${esc(t.pool)}</h2><span class="tag" id="poolTag"></span></div><p class="mut" id="poolText" style="margin:8px 0 0;font-size:13px"></p><div id="poolMeter" hidden><div class="meter"><i id="poolBar" style="width:0"></i></div><div class="kv"><span id="poolCount"></span></div></div></section>
<section class="card box"><h2>${esc(t.local)}</h2><p class="mut" style="margin:4px 0 0;font-size:13px">${esc(t.localLede)}</p><div class="cmd"><code>npx loop-free-router init</code>${copyBtn(t, 'data-k-copy="npx loop-free-router init"')}</div></section>
<section class="card box acct"><h2>${esc(t.account)}</h2><p id="since"></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="rotate">${esc(t.rotate)}</button><button type="button" class="btn warn" id="del">${esc(t.del)}</button></div><p class="msg" id="msg" hidden></p></section>
</aside>
</div>
</div>
</main>
<script type="application/json" id="boot">${boot}</script>
<script>${JS(lang)}</script>
</body>
</html>
`;
}

function JS(lang) {
  const t = STR[lang];
  return `(function(){
var B=JSON.parse(document.getElementById('boot').textContent),T=B.t,P=B.providers,$=function(i){return document.getElementById(i)};
var API='/router/api',me=null,open={},shown=false;
var lede=${t.providersLede.toString()},poolOpen=${t.poolOpen.toString()},poolToday=${t.poolToday.toString()},since=${t.since.toString()};
var E=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function req(m,path,body){return fetch(API+path,{method:m,credentials:'same-origin',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(r.status===401){me=null;view();throw new Error('401')}if(!r.ok)throw new Error(j.error&&j.error.message||r.status);return j})})}
function say(m){var x=$('msg');x.textContent=T.err+m;x.hidden=false;setTimeout(function(){x.hidden=true},6000)}
function view(){$('wait').hidden=true;$('signin').hidden=!!me;$('app').hidden=!me;if(me)render()}
var mask=function(k){return k.slice(0,6)+'••••••••••••'+k.slice(-4)};
function render(){
var u=me.user;$('uname').textContent=u.name||'';$('uvia').textContent=T.via[u.provider]+(u.username&&u.username!==u.name?' · @'+u.username:'');
var av=$('av');av.textContent='';if(u.avatar){var im=new Image();im.className='av';im.alt='';im.referrerPolicy='no-referrer';im.src=u.avatar;av.replaceWith(im);im.id='av'}else av.textContent=(u.name||'?').slice(0,1).toUpperCase();
$('base').textContent=me.base_url;$('cpBase').setAttribute('data-k-copy',me.base_url);
$('key').textContent=shown?me.api_key:mask(me.api_key);$('cpKey').setAttribute('data-k-copy',me.api_key);$('reveal').textContent=shown?T.hide:T.show;
$('ex').textContent='curl '+me.base_url+'/chat/completions \\\\\\n  -H "Authorization: Bearer '+(shown?me.api_key:'$LOOP_KEY')+'" \\\\\\n  -H "Content-Type: application/json" \\\\\\n  -d \\'{"model":"auto","messages":[{"role":"user","content":"hi"}]}\\'';
var n=Object.keys(me.keys).length;$('pvLede').textContent=lede(n);
var rows=function(reg){return P.filter(function(p){return p.r===reg}).sort(function(a,b){return (me.keys[b.id]?1:0)-(me.keys[a.id]?1:0)}).map(row).join('')};
$('plist').innerHTML='<p class="grp">'+E(T.intl)+'</p><ul class="pl">'+rows('intl')+'</ul><p class="grp">'+E(T.cn)+'</p><ul class="pl">'+rows('cn')+'</ul>';
var po=me.pool;$('poolTag').textContent=po.open?(po.used_by_key?T.poolInUse:''):'';$('poolTag').hidden=!po.open||!po.used_by_key;$('poolTag').className='tag on';
$('poolText').textContent=po.open?(po.used_by_key?poolOpen(po.daily):T.poolIdle):T.poolClosed;
$('poolMeter').hidden=!po.open||!po.used_by_key;$('poolBar').style.width=Math.min(100,po.today/po.daily*100)+'%';$('poolCount').textContent=poolToday(po.today,po.daily);
$('since').textContent=T.via[u.provider]+' · '+since((u.since||'').slice(0,10));
}
function row(p){
var k=me.keys[p.id],nm=B.lang==='zh'?p.nz:p.n,ic=p.ic?'<img src="../'+(B.lang==='zh'?'../':'')+'prices/icons/'+p.ic+'.svg" alt=""'+(p.mono?' class="mono"':'')+' width="24" height="24">':'<span class="mk">'+E(nm.slice(0,1))+'</span>';
var st=k?'<span class="on">'+E(T.connected)+'</span> · '+k.hint.map(E).join(' ')+(k.resting?' · '+E(T.resting):''):E((p.s&&p.s[B.lang])||T.notConnected);
var ed=open[p.id]?'<div class="ed">'+(k?'<div class="ks">'+k.hint.map(function(h,i){return '<span>'+E(h)+'<button type="button" data-del="'+p.id+'" data-i="'+i+'" aria-label="'+E(T.remove)+'">×</button></span>'}).join('')+'</div>':'')+'<form data-p="'+p.id+'"><input type="password" autocomplete="off" spellcheck="false" placeholder="'+E(p.e||'API key')+'" required><button type="submit" class="btn ink">'+E(T.save)+'</button></form><p class="bu">Base URL <code>'+E(p.b)+'</code></p></div>':'';
return '<li class="pr"><div class="pr-m"><div class="pn">'+ic+'<div style="min-width:0"><b>'+E(nm)+'</b><small>'+st+'</small></div></div><div class="acts"><a class="lnk" href="'+E(p.k)+'" target="_blank" rel="noopener">'+E(T.getKey)+' ↗</a><button type="button" class="btn" data-open="'+p.id+'">'+E(open[p.id]?T.cancel:(k?T.addMore:T.add))+'</button></div></div>'+ed+'</li>';
}
document.addEventListener('click',function(e){
var o=e.target.closest('[data-open]');if(o){var id=o.dataset.open;open[id]=!open[id];render();if(open[id]){var f=document.querySelector('form[data-p="'+id+'"] input');f&&f.focus()}return}
var d=e.target.closest('[data-del]');if(d){req('DELETE','/me/keys/'+d.dataset.del+'/'+d.dataset.i).then(function(j){me=j;render()},function(x){say(x.message)});return}
});
document.addEventListener('submit',function(e){var f=e.target.closest('form[data-p]');if(!f)return;e.preventDefault();var i=f.querySelector('input'),b=f.querySelector('button');b.disabled=true;req('PUT','/me/keys',{provider:f.dataset.p,key:i.value.trim()}).then(function(j){me=j;open[f.dataset.p]=false;render()},function(x){b.disabled=false;window.LoopUI&&LoopUI.shake&&LoopUI.shake(i);say(x.message)})});
$('reveal').onclick=function(){shown=!shown;render()};
function twice(btn,label,fn){var armed=false,o=btn.textContent;btn.onclick=function(){if(!armed){armed=true;btn.textContent=label;setTimeout(function(){armed=false;btn.textContent=o},4000);return}armed=false;btn.textContent=o;fn()}}
twice($('rotate'),T.rotateSure,function(){req('POST','/me/rotate').then(function(j){me=j;shown=true;render()},function(x){say(x.message)})});
twice($('del'),T.delSure,function(){req('DELETE','/me').then(function(){me=null;view()},function(x){say(x.message)})});
$('logout').onclick=function(){req('POST','/me/logout').then(function(){me=null;view()},function(){})};
var h=location.hash.match(/error=([a-z]+)/);if(h){var er=$('err');er.textContent=T.errors[h[1]]||T.errors.failed;er.hidden=false;history.replaceState(null,'',location.pathname)}
fetch(API+'/me',{credentials:'same-origin'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){me=j&&j.user?j:null;view()},function(){me=null;view();var er=$('err');er.textContent=T.errors.down;er.hidden=false});
})();`;
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'zh'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), page('en'));
writeFileSync(join(DIST, 'zh', 'index.html'), page('zh'));
console.log(`console: ${providers.length} providers → console/dist/`);
