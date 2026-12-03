// /prices/free.html: free API quotas by provider (free.json).
import { esc, SYMBOL, hostOf, logo, writePages, header } from './shell.mjs';

const KINDS = ['free_model', 'free_tier', 'signup_credit', 'trial_credit', 'promo'];

const STR = {
  en: {
    title: 'Free LLM API quotas · Loop',
    desc: (o, p) => `${o} free API offers from ${p} providers: sign-up credits, free tiers and free models, with limits, conditions and official sources.`,
    h1: 'Free API quotas',
    lede: (o, p) => `${o} offers from ${p} providers: sign-up credits, free tiers and free models. Each links to the provider’s own page.`,
    back: 'API prices',
    all: 'All',
    intl: 'International',
    cn: 'China',
    kinds: { free_model: 'Free models', free_tier: 'Free tier', signup_credit: 'Sign-up credit', trial_credit: 'Trial credit', promo: 'Promotion' },
    per: { once: 'once', day: 'a day', month: 'a month' },
    units: { tokens: 'tokens', requests: 'requests', images: 'images', chars: 'chars', minutes: 'min', seconds: 's' },
    valid: (d) => `valid ${d} days`,
    until: (d) => `until ${d}`,
    more: (n) => `+${n} more`,
    checked: (d) => `checked ${d}`,
    none: 'Nothing matches.',
    data: 'Data',
    skipped: 'Checked with no free API offer on 2026-12-03: Anthropic, Mistral, Together, DeepInfra, xAI, DeepSeek, MiniMax, StepFun, SambaNova, Chutes, Novita, Hugging Face (free accounts). GitHub Models is retired.',
    getKey: 'Get a key',
    agg: 'One key for all of them',
    aggLede: 'Put the free keys you have behind one OpenAI-compatible key and base URL. model "auto" tries the strongest free model first and moves on when one runs out.',
    tabs: ['Your keys, hosted', 'Shared key', 'Run it yourself'],
    hostLede: 'Paste the keys you have. They are encrypted with your Loop key, which we do not keep, so they can only be read while a request with it is served.',
    make: 'Create my Loop key',
    making: 'Creating…',
    shown: 'Shown once. Keep it somewhere safe.',
    copy: 'Copy',
    copied: 'Copied',
    poolLede: (n) => `Keys the site keeps for providers whose terms allow an app to serve its users. ${n} requests a day per key, one key per address a day.`,
    poolBtn: 'Get a shared key',
    poolAgree: 'I will not use it to resell access, and accept that it may stop at any time.',
    poolClosed: 'The shared pool is not open yet.',
    poolIn: 'In the pool',
    localLede: 'Your keys never leave your computer. Needs Node.js 20 or later.',
    localSteps: ['Write the config and see where to get each key:', 'Paste your keys into the config file, then start it:', 'Point any OpenAI-compatible client at it:'],
    terms: { allows_proxy_own_app: 'Terms allow apps to serve users', forbids_sharing: 'Your own use only', unclear: 'Terms unclear: own use' },
    err: 'Something went wrong: ',
  },
  zh: {
    title: '大模型 API 免费额度 · Loop',
    desc: (o, p) => `${p} 家 ${o} 条大模型 API 免费额度：新用户赠额、免费档和免费模型，附限制、条件和官方来源。`,
    h1: '免费额度',
    lede: (o, p) => `${p} 家 ${o} 条：新用户赠额、免费档和免费模型。每条都链接到官方页面。`,
    back: 'API 价格',
    all: '全部',
    intl: '海外',
    cn: '国内',
    kinds: { free_model: '免费模型', free_tier: '免费档', signup_credit: '新用户赠额', trial_credit: '试用额度', promo: '限时活动' },
    per: { once: '一次性', day: '每天', month: '每月' },
    units: { tokens: 'token', requests: '次', images: '张', chars: '字符', minutes: '分钟', seconds: '秒' },
    valid: (d) => `有效期 ${d} 天`,
    until: (d) => `截至 ${d}`,
    more: (n) => `另 ${n} 个`,
    checked: (d) => `${d} 核对`,
    none: '没有符合条件的条目。',
    data: '数据',
    skipped: '2026-12-03 查过、暂无免费 API 额度的：Anthropic、Mistral、Together、DeepInfra、xAI、DeepSeek、MiniMax、阶跃星辰、SambaNova、Chutes、Novita、Hugging Face（免费账号）。GitHub Models 已下线。',
    getKey: '申请 key',
    agg: '一个 key 用全部',
    aggLede: '把你有的免费 key 合到一个 OpenAI 兼容的 key 和 base URL 后面。模型填 auto 时先用最强的免费模型，额度用完自动换下一家。',
    tabs: ['托管你的 key', '公用 key', '自己运行'],
    hostLede: '填上你申请到的 key。它们用你的 Loop key 加密保存，我们不存 Loop key，只有带着它的请求才能解开。',
    make: '生成我的 Loop key',
    making: '生成中…',
    shown: '只显示这一次，请保存好。',
    copy: '复制',
    copied: '已复制',
    poolLede: (n) => `本站为条款允许「应用给用户用」的服务商准备的 key。每个 key 每天 ${n} 次，每个地址每天领一个。`,
    poolBtn: '领取公用 key',
    poolAgree: '不拿去转卖，也接受它随时可能停用。',
    poolClosed: '公用池还没开放。',
    poolIn: '池里有',
    localLede: 'key 不离开你的电脑。需要 Node.js 20 以上。',
    localSteps: ['生成配置，并列出每家 key 的申请地址：', '把 key 填进配置文件，然后启动：', '任何 OpenAI 兼容的客户端都能接：'],
    terms: { allows_proxy_own_app: '条款允许应用给用户用', forbids_sharing: '仅限自己用', unclear: '条款未写明：自己用' },
    err: '出错了：',
  },
};

function short(n) {
  if (n >= 1e9) return +(n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return +(n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return +(n / 1e3).toFixed(0) + 'K';
  return n.toLocaleString('en-US');
}

function amount(o, lang, S) {
  if (o.amount === null) return '';
  const v = SYMBOL[o.amount_unit] ? `${SYMBOL[o.amount_unit]}${o.amount.toLocaleString('en-US')}` : `${short(o.amount)} ${S.units[o.amount_unit] || ''}`.trim();
  if (!o.per || o.per === 'once') return v;
  return lang === 'zh' ? `${S.per[o.per]} ${v}` : `${v} ${S.per[o.per]}`;
}

function offer(o, lang, S) {
  const amt = amount(o, lang, S);
  const tags = [o.validity_days ? S.valid(o.validity_days) : '', o.until ? S.until(o.until) : ''].filter(Boolean).join(' · ');
  const models = o.models.slice(0, 6);
  const lines = [...o.limits.map((x) => `<li>${esc(x[lang])}</li>`), ...o.conditions.map((x) => `<li class="cd">${esc(x[lang])}</li>`)].join('');
  return `<li class="fq" data-kind="${o.kind}">
<div class="ft"><span class="fk">${esc(S.kinds[o.kind])}</span><b>${esc(o.title[lang])}</b>${amt ? `<span class="fa">${esc(amt)}</span>` : ''}</div>
${tags ? `<p class="mut fs">${esc(tags)}</p>` : ''}
${models.length ? `<p class="fm">${models.map((m) => `<code>${esc(m)}</code>`).join('')}${o.models.length > 6 ? `<span class="mut">${S.more(o.models.length - 6)}</span>` : ''}</p>` : ''}
${lines ? `<ul class="fl">${lines}</ul>` : ''}
<p class="mut fs"><a href="${esc(o.source)}" rel="noopener" target="_blank">${esc(hostOf(o.source))}</a> · ${S.checked(o.verified)}</p></li>`;
}

const POOL_DAILY = 50;

function aggregate(router, lang, S, siteUrl) {
  if (!router.providers.length) return '';
  const name = (p) => (lang === 'zh' && p.name_zh ? p.name_zh : p.name);
  const api = new URL(siteUrl).origin + '/router';
  const rows = router.providers
    .map((p) => `<label class="kr"><span class="kn">${esc(name(p))}<small>${esc(S.terms[p.terms.verdict])}</small></span><input type="password" autocomplete="off" spellcheck="false" name="${esc(p.id)}" placeholder="${esc(p.env[0])}"><a href="${esc(p.key_url)}" rel="noopener" target="_blank">${S.getKey} ↗</a></label>`)
    .join('');
  const pool = router.providers.filter((p) => p.pool).map(name).join(lang === 'zh' ? '、' : ', ');
  const code = (t) => `<div class="cb"><code>${esc(t)}</code><button type="button" class="cp">${S.copy}</button></div>`;
  return `<section class="agg box" data-api="${esc(api)}" data-copied="${esc(S.copied)}" data-making="${esc(S.making)}" data-err="${esc(S.err)}" data-closed="${esc(S.poolClosed)}">
<h2>${S.agg}</h2><p class="mut">${esc(S.aggLede)}</p>
<div class="seg atabs" role="tablist">${S.tabs.map((t, i) => `<button type="button" role="tab" data-v="${i}" aria-pressed="${i === 0}">${esc(t)}</button>`).join('')}</div>
<div class="ap" data-p="0"><p class="mut">${esc(S.hostLede)}</p><form class="kform">${rows}<button type="submit" class="go" data-shown="${esc(S.shown)}">${S.make}</button></form><div class="out" hidden></div></div>
<div class="ap" data-p="1" hidden><p class="mut">${esc(S.poolLede(POOL_DAILY))}</p><p class="mut">${S.poolIn}: ${esc(pool || '—')}</p><label class="agree"><input type="checkbox"> ${esc(S.poolAgree)}</label><button type="button" class="go pool" disabled>${S.poolBtn}</button><div class="out" hidden></div></div>
<div class="ap" data-p="2" hidden><p class="mut">${esc(S.localLede)}</p><ol class="steps"><li>${esc(S.localSteps[0])}${code('npx loop-free-router init')}</li><li>${esc(S.localSteps[1])}${code('npx loop-free-router')}</li><li>${esc(S.localSteps[2])}${code('base URL http://127.0.0.1:4141/v1 · model auto')}</li></ol></div>
<template class="res"><p class="mut ok"></p><div class="cb"><code class="ku"></code><button type="button" class="cp">${S.copy}</button></div><div class="cb"><code class="kk"></code><button type="button" class="cp">${S.copy}</button></div><pre class="ex"></pre></template>
</section>`;
}

const CSS = `.agg{margin:0 0 18px;padding:18px 20px}
.agg h2{margin:0 0 4px;font:600 20px/1.3 var(--aa-serif)}
.agg>.mut{margin:0 0 12px;max-width:68ch}
.atabs{margin:0 0 12px}
.ap .mut{margin:0 0 10px;font-size:13.5px}
.kform{display:grid;gap:6px;max-width:760px}
.kr{display:grid;grid-template-columns:minmax(120px,190px) 1fr auto;gap:10px;align-items:center}
.kn{font-weight:600;font-size:14px;display:flex;flex-direction:column}
.kn small{font-weight:400;font-size:11.5px;color:var(--aa-ink-3)}
.kr input{min-width:0;padding:7px 10px;border:1px solid var(--aa-rule);border-radius:8px;background:var(--aa-bg);color:inherit;font:13px/1.2 var(--aa-mono,ui-monospace,monospace)}
.kr a,.fapi a{font-size:13px;white-space:nowrap}
.go{justify-self:start;margin-top:8px;padding:8px 16px;border:0;border-radius:999px;background:var(--aa-ink);color:var(--aa-bg);font:600 14px/1 inherit;cursor:pointer}
.go[disabled]{opacity:.4;cursor:default}
.agree{display:block;margin:0 0 4px;font-size:13.5px}
.out{margin-top:12px}
.cb{display:flex;gap:8px;align-items:center;margin:6px 0;max-width:760px}
.cb code{flex:1;min-width:0;overflow-x:auto;white-space:nowrap;padding:7px 10px;border-radius:8px;background:var(--aa-bg-2);font-size:13px}
.cp{padding:6px 10px;border:1px solid var(--aa-rule);border-radius:8px;background:none;color:inherit;font-size:12.5px;cursor:pointer}
.ex{max-width:760px;overflow-x:auto;margin:8px 0 0;padding:10px 12px;border-radius:8px;background:var(--aa-bg-2);font-size:12.5px}
.steps{margin:0;padding-left:20px;font-size:13.5px}.steps li{margin:0 0 8px}
.fapi{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin:2px 0 6px;font-size:12px}
.fapi code{padding:1px 6px;border-radius:4px;background:var(--aa-bg-2);overflow-wrap:anywhere}
@media(max-width:560px){.kr{grid-template-columns:1fr auto}.kr input{grid-column:1/-1;grid-row:2}}
.grid{columns:3 300px;column-gap:14px}
.fc{break-inside:avoid;margin-bottom:14px;padding:16px 18px 6px}
.fc h2{display:flex;align-items:center;gap:8px;margin:0 0 4px;font:600 18px/1.3 var(--aa-serif)}
.fc>ul{margin:0;padding:0;list-style:none}
.fq{padding:10px 0 12px;border-top:1px solid var(--aa-rule)}
.fq:first-child{border-top:0}
.ft{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}
.ft b{flex:1 1 auto;font-weight:600;font-size:14.5px}
.fk{font-size:11.5px;color:var(--aa-ink-3)}
.fa{font:600 15px/1.2 var(--aa-serif);white-space:nowrap}
.fs{margin:3px 0 0;font-size:12.5px}
.fs a{color:inherit}
.fm{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 0;font-size:12px}
.fm code{padding:1px 6px;border-radius:4px;background:var(--aa-bg-2)}
.fl{margin:6px 0 0;padding:0;list-style:none;font-size:13.5px;color:var(--aa-ink-2)}
.fl li{position:relative;padding-left:12px}
.fl li::before{content:"";position:absolute;left:2px;top:.75em;width:4px;height:1px;background:var(--aa-ink-3)}
.fl .cd{color:var(--aa-ink-3)}
.empty{padding:28px;text-align:center;color:var(--aa-ink-3)}`;

const JS = `(function(){var d=document,kind='all',reg='all',cards=[].slice.call(d.querySelectorAll('.fc'));
function run(){var n=0;cards.forEach(function(c){var k=0;[].forEach.call(c.querySelectorAll('.fq'),function(o){var ok=kind==='all'||o.dataset.kind===kind;o.hidden=!ok;if(ok)k++});var ok=k>0&&(reg==='all'||c.dataset.region===reg);c.hidden=!ok;if(ok)n++});d.querySelector('.empty').hidden=n>0}
function seg(sel,set){d.querySelector(sel).addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;[].forEach.call(this.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',x===b)});set(b.dataset.v);run()})}
seg('.kinds',function(v){kind=v});seg('.regs',function(v){reg=v});
var a=d.querySelector('.agg');if(!a)return;var API=a.dataset.api;
d.querySelector('.atabs').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;[].forEach.call(this.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',x===b)});[].forEach.call(a.querySelectorAll('.ap'),function(p){p.hidden=p.dataset.p!==b.dataset.v})});
a.addEventListener('click',function(e){var b=e.target.closest('.cp');if(!b)return;var t=b.previousElementSibling.textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){var o=b.textContent;b.textContent=a.dataset.copied;setTimeout(function(){b.textContent=o},1500)},function(){})});
function show(box,j,ok){var t=a.querySelector('template.res').content.cloneNode(true);t.querySelector('.ok').textContent=ok;t.querySelector('.ku').textContent=j.base_url;t.querySelector('.kk').textContent=j.api_key;t.querySelector('.ex').textContent=['curl '+j.base_url+'/chat/completions','-H \\'Authorization: Bearer '+j.api_key+'\\'','-H \\'Content-Type: application/json\\'','-d \\''+JSON.stringify({model:'auto',messages:[{role:'user',content:'hi'}]})+'\\''].join(' ');box.textContent='';box.appendChild(t);box.hidden=false}
function fail(box,m){box.textContent=a.dataset.err+m;box.hidden=false}
function post(path,body){return fetch(API+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error&&j.error.message||r.status);return j})})}
var f=a.querySelector('.kform');f.addEventListener('submit',function(e){e.preventDefault();var keys={};[].forEach.call(f.querySelectorAll('input'),function(i){if(i.value.trim())keys[i.name]=i.value.trim()});var g=f.querySelector('.go'),o=g.textContent,box=f.nextElementSibling;g.disabled=true;g.textContent=a.dataset.making;post('/api/keys',{keys:keys}).then(function(j){[].forEach.call(f.querySelectorAll('input'),function(i){i.value=''});show(box,j,g.dataset.shown||'')},function(x){fail(box,x.message)}).then(function(){g.disabled=false;g.textContent=o})});
var pp=a.querySelector('[data-p="1"]'),cb=pp.querySelector('.agree input'),pb=pp.querySelector('.pool');cb.addEventListener('change',function(){pb.disabled=!cb.checked});
fetch(API+'/api/pool').then(function(r){return r.json()}).then(function(j){if(!j.open){pb.disabled=true;cb.disabled=true;var b=pp.querySelector('.out');b.textContent=a.dataset.closed;b.hidden=false}},function(){});
pb.addEventListener('click',function(){pb.disabled=true;post('/api/pool-key',{agree:true}).then(function(j){show(pp.querySelector('.out'),j,'')},function(x){fail(pp.querySelector('.out'),x.message)})});
})();`;

export function renderFreePages({ free, router = { providers: [] }, dist, siteUrl }) {
  const kinds = KINDS.filter((k) => free.offers.some((o) => o.kind === k));
  writePages({
    dist,
    siteUrl,
    name: 'free',
    build: (lang, base) => {
      const S = STR[lang];
      const cards = free.providers
        .map((p) => {
          const list = free.offers.filter((o) => o.provider === p.id);
          const r = router.providers.find((x) => x.id === p.id);
          const api = r ? `<p class="fapi"><a class="kbtn" href="${esc(r.key_url)}" rel="noopener" target="_blank">${S.getKey} ↗</a><code title="base URL">${esc(r.base_url)}</code></p>` : '';
          return `<article class="fc box" data-region="${p.region}"><h2>${logo(p.id, base, 20)}${esc(lang === 'zh' && p.name_zh ? p.name_zh : p.name)}</h2>${api}<ul>${list.map((o) => offer(o, lang, S)).join('')}</ul></article>`;
        })
        .join('\n');
      const body = `${header({ lang, base, name: 'free', h1: S.h1, lede: S.lede(free.offers.length, free.providers.length), back: S.back })}
<main class="wrap">
<div class="bar"><div class="seg kinds" role="group"><button type="button" data-v="all" aria-pressed="true">${S.all}</button>${kinds.map((k) => `<button type="button" data-v="${k}" aria-pressed="false">${esc(S.kinds[k])}</button>`).join('')}</div><div class="seg regs" role="group">${[['all', S.all], ['intl', S.intl], ['cn', S.cn]].map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div></div>
${aggregate(router, lang, S, siteUrl)}
<div class="grid">${cards}</div><p class="empty" hidden>${S.none}</p>
<p class="foot">${esc(S.skipped)}<br>${S.data}: <a href="${base}v1/free.json">free.json</a> · <a href="${base}v1/free.schema.json">schema</a></p>
</main>`;
      return { title: S.title, desc: S.desc(free.offers.length, free.providers.length), css: CSS, body, js: JS };
    },
  });
}
