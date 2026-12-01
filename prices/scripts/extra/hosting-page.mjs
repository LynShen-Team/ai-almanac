// /prices/hosting.html: the same open-weight model on every hosting platform, cheapest first.
import { esc, num, SYMBOL, logo, writePages, header, SEARCH_SVG } from './shell.mjs';

const CLOSED_MAKERS = new Set(['anthropic', 'openai', 'google', 'xai', 'amazon', 'perplexity', 'inception', 'reka', 'ai21']);

// USD value of one price field of a row (converted for other currencies).
function usd(r, f) {
  if (!r || r[f] === null || r[f] === undefined) return null;
  return r.currency === 'USD' ? r[f] : r.converted?.USD?.[f] ?? null;
}
// Blended 3 parts input to 1 part output, USD per 1M tokens.
function blend(r) {
  const a = usd(r, 'input');
  const b = usd(r, 'output');
  return a !== null && b !== null ? (3 * a + b) / 4 : null;
}
const mainRow = (m) => (m.prices[0] && m.prices[0].tier === 'standard' && !m.prices[0].region ? m.prices[0] : null);

// One entry per open-weight model: maker models marked open_weights, models in open-weights.yaml (no maker API),
// and models platforms still serve that the maker no longer lists. Each platform appears once, with its cheapest listing.
export function hostingBoard(models, offersSet, openWeights = []) {
  const owner = new Map();
  for (const m of models) {
    owner.set(m.key, m);
    for (const a of m.aliases) owner.set(`${m.provider}/${a}`, m);
  }
  const reg = new Map(openWeights.map((w) => [w.key, w]));
  const groups = new Map();
  for (const o of offersSet.offers) {
    if (o.status === 'legacy' || o.status === 'deprecated') continue;
    const r = o.prices.find((x) => x.tier === 'standard' && !x.region);
    const v = r ? blend(r) : null;
    if (v === null) continue;
    const m = owner.get(o.canonical);
    if (m && m.open_weights !== true) continue;
    const key = m ? m.key : o.canonical;
    if (!m && !reg.has(key) && CLOSED_MAKERS.has(key.split('/')[0])) continue;
    if (!groups.has(key)) {
      const w = reg.get(key);
      const [maker, ...rest] = key.split('/');
      groups.set(key, {
        key,
        maker,
        name: m ? m.name : w ? w.name : rest.join('/'),
        kind: m ? 'api' : w ? 'weights' : 'unlisted',
        official: m ? blend(mainRow(m)) : null,
        rows: [],
      });
    }
    const g = groups.get(key);
    const prev = g.rows.find((x) => x.platform === o.provider);
    const row = { platform: o.provider, id: o.id, v, input: r.input, output: r.output, currency: r.currency, source: r.source };
    if (!prev) g.rows.push(row);
    else if (v < prev.v) g.rows.splice(g.rows.indexOf(prev), 1, row);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, rows: g.rows.sort((a, b) => a.v - b.v) }))
    .sort((a, b) => b.rows.length - a.rows.length || a.rows[0].v - b.rows[0].v);
}

const STR = {
  en: {
    title: 'Open models on hosting platforms · Loop',
    desc: (n) => `What each hosting platform charges for the same open-weight model: ${n} models, cheapest first, against the maker's own API price.`,
    h1: 'Open models, platform by platform',
    lede: (n) => `${n} open-weight models. Each dot is one platform’s price, blended 3:1 input to output per 1M tokens; the ring is the maker’s own API.`,
    back: 'API prices',
    official: 'Maker’s API',
    weights: 'Weights only',
    unlisted: 'Not on the maker’s list',
    platforms: (n) => `${n} platform${n > 1 ? 's' : ''}`,
    platform: 'Platform',
    input: 'Input',
    output: 'Output',
    blended: 'Blended',
    vs: 'vs maker',
    search: 'Filter models',
    none: 'No model matches.',
    data: 'Data',
    note: 'Platform prices are reference prices from each platform’s own page or price API. Blended prices in other currencies are converted at the ECB rate.',
  },
  zh: {
    title: '开源模型各平台托管价 · Loop',
    desc: (n) => `同一个开源模型在各托管平台的价格：${n} 个模型，从低到高，并对比原厂 API 价。`,
    h1: '开源模型，各平台怎么卖',
    lede: (n) => `${n} 个开源模型。每个点是一个平台的价格（输入:输出按 3:1 折算每百万 token），圆圈是原厂 API。`,
    back: 'API 价格',
    official: '原厂 API',
    weights: '仅开放权重',
    unlisted: '原厂未列价',
    platforms: (n) => `${n} 个平台`,
    platform: '平台',
    input: '输入',
    output: '输出',
    blended: '折算',
    vs: '比原厂',
    search: '筛选模型',
    none: '没有符合条件的模型。',
    data: '数据',
    note: '平台价是各平台自己页面或价格接口公布的参考价。非美元价按欧洲央行汇率换算后比较。',
  },
};

const CSS = `.hr{border-top:1px solid var(--aa-rule)}
.hr:first-child{border-top:0}
.hr summary{display:grid;grid-template-columns:minmax(180px,1.1fr) minmax(140px,2fr) minmax(110px,auto) 16px;gap:16px;align-items:center;padding:11px 16px;cursor:pointer;list-style:none}
.hr summary::-webkit-details-marker{display:none}
.hr summary:hover,.hr[open] summary{background:var(--aa-hover)}
.hn{display:flex;gap:9px;align-items:flex-start;font-weight:600}
.hn .lg{margin-top:3px}
.hm{display:block;font-weight:400;font-size:12.5px;color:var(--aa-ink-3)}
.st{position:relative;height:14px;border-radius:7px;background:var(--aa-track)}
.sp{position:absolute;top:6px;height:2px;background:var(--aa-s-a);opacity:.45}
.dot{position:absolute;top:3px;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:var(--aa-s-a)}
.dot.off{background:none;box-shadow:inset 0 0 0 1.5px var(--aa-ink)}
.hb{text-align:right;font:600 15px/1.25 var(--aa-serif);white-space:nowrap}
.hb span{display:block;font:400 12px/1.4 var(--aa-sans);color:var(--aa-ink-3)}
.ch{color:var(--aa-ink-3);transition:transform .3s var(--aa-ease)}
.hr[open] .ch{transform:rotate(180deg)}
.det{padding:4px 16px 14px 42px;background:var(--aa-hover)}
.det .dt{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:10px;border-collapse:separate;border-spacing:0}
.pn{display:flex;gap:7px;align-items:center}
.lgd{display:flex;gap:16px;font-size:12.5px;color:var(--aa-ink-3)}
.lgd .dot{position:static;display:inline-block;margin:0 6px 0 0;vertical-align:-1px}
.empty{padding:28px;text-align:center;color:var(--aa-ink-3)}
.dt code{color:var(--aa-ink-3);display:block}
@media (prefers-reduced-motion:no-preference){.dot{transition:transform .2s var(--aa-ease)}.hr summary:hover .dot{transform:scale(1.25)}}
@media (max-width:720px){.hr summary{grid-template-columns:minmax(0,1fr) auto 16px;padding:10px 12px}.st{grid-column:1/-1;grid-row:2}.det{padding:4px 10px 12px}.det .dt th:nth-child(2),.det .dt td:nth-child(2),.det .dt th:nth-child(3),.det .dt td:nth-child(3){display:none}}`;

const JS = `(function(){var d=document,q=d.getElementById('q'),rows=[].slice.call(d.querySelectorAll('.hr')),e=d.querySelector('.empty');
q.addEventListener('input',function(){var w=q.value.toLowerCase().split(/\\s+/).filter(Boolean),n=0;rows.forEach(function(r){var ok=w.every(function(x){return r.dataset.hay.indexOf(x)>=0});r.hidden=!ok;if(ok)n++});e.hidden=n>0});})();`;

export function renderHostingPages({ models, offersSet, openWeights, dist, siteUrl }) {
  const board = hostingBoard(models, offersSet, openWeights);
  const vals = board.flatMap((g) => [...g.rows.map((r) => r.v), g.official].filter((v) => v > 0));
  const lo = Math.log10(Math.min(...vals) * 0.9);
  const hi = Math.log10(Math.max(...vals) * 1.1);
  const x = (v) => (((Math.log10(v) - lo) / (hi - lo)) * 100).toFixed(2);
  const rate = offersSet.fx.per_usd.CNY;
  writePages({
    dist,
    siteUrl,
    name: 'hosting',
    build: (lang, base) => {
      const S = STR[lang];
      const pname = Object.fromEntries(offersSet.platforms.map((p) => [p.id, lang === 'zh' && p.name_zh ? p.name_zh : p.name]));
      const show = (v) => (lang === 'zh' ? `≈¥${num(v * rate)}` : `$${num(v)}`);
      const signed = (d) => (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + '%';
      const items = board
        .map((g) => {
          const best = g.rows[0];
          const last = g.rows[g.rows.length - 1];
          const meta = `${g.kind === 'api' && g.official ? `${S.official} ${show(g.official)}` : g.kind === 'weights' ? S.weights : S.unlisted} · ${S.platforms(g.rows.length)}`;
          const dots = g.rows.map((r) => `<i class="dot" style="left:${x(r.v)}%" title="${esc(pname[r.platform] || r.platform)}"></i>`).join('');
          const rows = g.rows
            .map(
              (r) => `<tr><td><span class="pn">${logo(r.platform, base, 14)}<a href="${esc(r.source)}" rel="noopener" target="_blank">${esc(pname[r.platform] || r.platform)}</a></span><code>${esc(r.id)}</code></td><td class="n">${SYMBOL[r.currency]}${num(r.input)}</td><td class="n">${SYMBOL[r.currency]}${num(r.output)}</td><td class="n">${show(r.v)}</td>${g.official ? `<td class="n">${signed(Math.round((r.v / g.official - 1) * 100))}</td>` : ''}</tr>`,
            )
            .join('');
          return `<details class="hr" data-hay="${esc(`${g.name} ${g.key}`.toLowerCase())}"><summary>
<span class="hn">${logo(g.maker, base, 16)}<span>${esc(g.name)}<span class="hm">${esc(meta)}</span></span></span>
<span class="st" aria-hidden="true"><span class="sp" style="left:${x(best.v)}%;width:${(x(last.v) - x(best.v)).toFixed(2)}%"></span>${g.official ? `<i class="dot off" style="left:${x(g.official)}%"></i>` : ''}${dots}</span>
<span class="hb">${show(best.v)}<span>${esc(pname[best.platform] || best.platform)}</span></span>
<svg class="ch" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
</summary><div class="det"><div class="dtw"><table class="dt"><thead><tr><th>${S.platform}</th><th class="n">${S.input}</th><th class="n">${S.output}</th><th class="n">${S.blended}</th>${g.official ? `<th class="n">${S.vs}</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div></div></details>`;
        })
        .join('\n');
      const body = `${header({ lang, base, name: 'hosting', h1: S.h1, lede: S.lede(board.length), back: S.back })}
<main class="wrap">
<div class="bar"><label class="q"><span hidden>${S.search}</span>${SEARCH_SVG}<input id="q" type="search" placeholder="${S.search}" autocomplete="off" spellcheck="false"></label><span class="lgd" aria-hidden="true"><span><i class="dot"></i>${S.platform}</span><span><i class="dot off"></i>${S.official}</span></span></div>
<div class="box">${items}<p class="empty" hidden>${S.none}</p></div>
<p class="foot">${esc(S.note)}<br>${S.data}: <a href="${base}v1/offers.json">offers.json</a> (<code>weights_only</code>) · <a href="${base}v1/models.json">models.json</a></p>
</main>`;
      return { title: S.title, desc: S.desc(board.length), css: CSS, body, js: JS };
    },
  });
  return board.length;
}
