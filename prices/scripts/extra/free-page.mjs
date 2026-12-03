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
    aggLede: (n) => `Sign in, add the free keys you have from ${n} providers, and use them all through one OpenAI-compatible key and base URL.`,
    toConsole: 'Open the console',
    orLocal: 'or run it yourself:',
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
    aggLede: (n) => `登录后填上你在这 ${n} 家申请的免费 key，合成一个 OpenAI 兼容的 key 和 base URL。`,
    toConsole: '进入控制台',
    orLocal: '或在自己电脑上运行：',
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

function aggregate(router, lang, S, siteUrl) {
  if (!router.providers.length) return '';
  const con = new URL(siteUrl).origin + '/console/' + (lang === 'zh' ? 'zh/' : '');
  return `<section class="agg box"><div><h2>${S.agg}</h2><p class="mut">${esc(S.aggLede(router.providers.length))}</p></div><div class="agg-go"><a class="btn ink" href="${esc(con)}">${S.toConsole} →</a><p class="mut">${esc(S.orLocal)} <code>npx loop-free-router</code></p></div></section>`;
}

const CSS = `.agg{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 28px;margin:0 0 18px;padding:18px 22px}
.agg h2{margin:0 0 2px;font:600 19px/1.3 var(--aa-serif)}
.agg .mut{margin:0;font-size:13.5px;max-width:60ch}
.agg-go{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.agg-go .mut{font-size:12.5px}
.agg .btn.ink{display:inline-flex;align-items:center;height:38px;padding:0 18px;border-radius:999px;background:var(--aa-ink);color:var(--aa-card);font-weight:600;font-size:14px;text-decoration:none}
@media(max-width:640px){.agg-go{align-items:flex-start}}
.fapi a{font-size:13px;white-space:nowrap}
.fapi{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin:2px 0 6px;font-size:12px}
.fapi code{padding:1px 6px;border-radius:4px;background:var(--aa-bg-2);overflow-wrap:anywhere}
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
