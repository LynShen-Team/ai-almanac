// Render the static site: English at /, Chinese at /zh/. Every table row is in the HTML, so the page reads without
// JavaScript; site/app.js only filters, sorts and switches the display currency.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const SITE = join(ROOT, 'site');
const DISPLAY = ['USD', 'CNY', 'EUR'];
const TIER_LOW = 15;
const TIER_HIGH = 25;

const STR = {
  en: {
    title: 'AI Plans — prices and limits of ChatGPT, Claude, Gemini, Cursor, Copilot, Kimi and other AI subscriptions',
    brand: 'AI Plans',
    tagline: 'Consumer AI subscriptions compared: price, models and usage limits, each from the vendor’s own pages.',
    other: '中文',
    otherHref: 'zh/',
    heroTitle: 'What $20 a month gets you',
    heroSub: (n, lo, hi) => `${n} individual plans priced between $${lo} and $${hi} a month (list price, or converted at the ECB rate for other currencies).`,
    tableTitle: 'All plans',
    category: 'Type',
    all: 'All',
    chat: 'Chat',
    coding: 'Coding',
    vendor: 'Vendor',
    allVendors: 'All vendors',
    region: 'Market',
    intl: 'Global',
    cn: 'China',
    price: 'Price / month',
    priceAny: 'Any price',
    priceFree: 'Free',
    priceLt10: 'Under $10',
    price10_30: '$10 – $30',
    price30_100: '$30 – $100',
    priceGt100: 'Over $100',
    currency: 'Show in',
    original: 'Official currency',
    sort: 'Sort',
    sortDefault: 'By vendor',
    sortAsc: 'Price, low to high',
    sortDesc: 'Price, high to low',
    team: 'Include team plans',
    colProduct: 'Product',
    colPlan: 'Plan',
    colMonthly: 'Monthly',
    colAnnual: 'Yearly',
    colModels: 'Models',
    colLimits: 'Usage limits',
    colFeatures: 'Main features',
    free: 'Free',
    notOffered: '—',
    unverified: 'Unverified',
    perSeat: 'per seat',
    perYear: '/yr',
    perMonth: '/mo',
    source: 'Source',
    checked: 'checked',
    regions: (n) => `${n} regional price${n > 1 ? 's' : ''}`,
    teamTag: 'Team',
    approx: '≈',
    converted: (d) => `Converted at the ECB reference rate of ${d}. Not an official price.`,
    shown: (n, t) => `${n} of ${t} plans`,
    none: 'No plan matches these filters.',
    data: 'Data',
    footData: 'Official prices are kept in the currency each vendor publishes. Anything an official page does not state clearly is marked Unverified.',
    footLicense: 'Data CC BY 4.0 · Code MIT',
    made: 'Made by LynShen-Team',
    nameRegion: { global: 'List price', US: 'United States', CN: 'China', IN: 'India', EU: 'EU', GB: 'UK', JP: 'Japan', BR: 'Brazil', ID: 'Indonesia', TR: 'Turkey', MX: 'Mexico' },
    noteTag: 'Note',
    includes: (n) => `Includes ${n}:`,
    showAll: (n) => `Show all ${n}`,
    showLess: 'Show fewer',
    more: (n) => `+${n} more`,
    less: 'Fewer',
    loadMore: 'Show more plans',
    navTier: 'Around $20',
    navAll: 'All plans',
    navData: 'Data',
    navCoding: 'Coding tools',
    codingTitle: 'Coding tools side by side',
    codingSub: (n) => `${n} coding assistants and agents, cheapest paid plan first. Individual plans, monthly price in the official currency.`,
    colTool: 'Tool',
    colFree: 'Free',
    colEntry: 'Cheapest paid plan',
    colHigher: 'Higher plans',
    colEntryModels: 'Models (cheapest paid plan)',
    noFree: 'No free plan',
    quotaUnit: { requests: 'requests', credits: 'credits', usd: 'of usage', tokens: 'tokens', prompts: 'prompts', messages: 'messages', hours: 'hours' },
    quotaPer: { month: '/mo', week: '/wk', day: '/day', '5h': '/5h' },
  },
  zh: {
    title: 'AI 会员价格对比：ChatGPT、Claude、Gemini、Cursor、Copilot、Kimi 等订阅的价格和额度',
    brand: 'AI 会员对比',
    tagline: '面向个人的 AI 会员：价格、模型和用量额度，全部出自各家官网。',
    other: 'English',
    otherHref: '../',
    heroTitle: '每月 20 美元左右，各家给什么',
    heroSub: (n, lo, hi) => `月付 ${lo}–${hi} 美元的个人套餐共 ${n} 个（非美元价格按欧洲央行汇率换算后比较）。`,
    tableTitle: '全部套餐',
    category: '类别',
    all: '全部',
    chat: '聊天',
    coding: '编程',
    vendor: '厂商',
    allVendors: '全部厂商',
    region: '市场',
    intl: '海外',
    cn: '国内',
    price: '月价',
    priceAny: '不限价格',
    priceFree: '免费',
    priceLt10: '10 美元以下',
    price10_30: '10–30 美元',
    price30_100: '30–100 美元',
    priceGt100: '100 美元以上',
    currency: '币种',
    original: '官方币种',
    sort: '排序',
    sortDefault: '按厂商',
    sortAsc: '价格从低到高',
    sortDesc: '价格从高到低',
    team: '包括团队版',
    colProduct: '产品',
    colPlan: '档位',
    colMonthly: '月付',
    colAnnual: '年付',
    colModels: '模型',
    colLimits: '用量额度',
    colFeatures: '主要功能',
    free: '免费',
    notOffered: '—',
    unverified: '待核实',
    perSeat: '每人',
    perYear: '/年',
    perMonth: '/月',
    source: '来源',
    checked: '核对于',
    regions: (n) => `另有 ${n} 个地区价`,
    teamTag: '团队',
    approx: '约',
    converted: (d) => `按欧洲央行 ${d} 参考汇率换算，不是官方价格。`,
    shown: (n, t) => `显示 ${n} / ${t} 个套餐`,
    none: '没有符合条件的套餐。',
    data: '数据',
    footData: '官方价格按各家公布的原币种记录；官网没写清楚的一律标“待核实”。',
    footLicense: '数据 CC BY 4.0 · 代码 MIT',
    made: 'Made by LynShen-Team',
    nameRegion: { global: '标价', US: '美国', CN: '中国', IN: '印度', EU: '欧盟', GB: '英国', JP: '日本', BR: '巴西', ID: '印尼', TR: '土耳其', MX: '墨西哥' },
    noteTag: '说明',
    includes: (n) => `含 ${n}：`,
    showAll: (n) => `展开全部 ${n} 个`,
    showLess: '收起',
    more: (n) => `还有 ${n} 项`,
    less: '收起',
    loadMore: '显示更多套餐',
    navTier: '20 美元档',
    navAll: '全部套餐',
    navData: '数据',
    navCoding: '编程工具',
    codingTitle: '编程工具对比',
    codingSub: (n) => `${n} 个编程助手和智能体，按最便宜的付费档从低到高排。个人套餐，月付，官方币种。`,
    colTool: '工具',
    colFree: '免费档',
    colEntry: '最便宜的付费档',
    colHigher: '更高档位',
    colEntryModels: '可用模型（最便宜的付费档）',
    noFree: '无免费档',
    quotaUnit: { requests: '次请求', credits: '点', usd: '用量', tokens: 'token', prompts: '次提示', messages: '条消息', hours: '小时' },
    quotaPer: { month: '/月', week: '/周', day: '/天', '5h': '/5 小时' },
  },
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function money(v, cur, lang) {
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
    style: 'currency',
    currency: cur,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(v);
}

const pick = (o, lang) => (o ? o[lang] : '');
const short = (d) => d;

function amountText(v, cur, lang, S) {
  if (v === 'unverified') return `<span class="tag tag-unv">${S.unverified}</span>`;
  if (v === null || v === undefined) return `<span class="na">${S.notOffered}</span>`;
  if (v === 0) return `<span class="amt">${S.free}</span>`;
  return `<span class="amt">${esc(money(v, cur, lang))}</span>`;
}

// One price cell: official amount plus pre-rendered conversions (switched by app.js).
function priceCell(plan, field, lang, S, fxDate) {
  const r = plan.prices[0];
  if (!r) return plan.free ? `<span class="amt">${S.free}</span>` : `<span class="tag tag-unv">${S.unverified}</span>`;
  const v = r[field];
  const views = [`<span class="pv" data-cur="orig">${amountText(v, r.currency, lang, S)}</span>`];
  for (const cur of DISPLAY) {
    if (cur === r.currency) {
      views.push(`<span class="pv" data-cur="${cur}" hidden>${amountText(v, cur, lang, S)}</span>`);
      continue;
    }
    const c = r.converted[cur]?.[field];
    const conv = typeof c === 'number' && c > 0
      ? `<span class="amt" title="${esc(S.converted(fxDate))}">${S.approx} ${esc(money(c, cur, lang))}</span><span class="orig">${esc(money(v, r.currency, lang))}</span>`
      : amountText(v, r.currency, lang, S);
    views.push(`<span class="pv" data-cur="${cur}" hidden>${conv}</span>`);
  }
  const seat = r.per_seat && typeof v === 'number' && v > 0 ? `<span class="unit">${S.perSeat}</span>` : '';
  return views.join('') + seat;
}

function sourceLine(row, plan, S) {
  const url = row ? row.source : plan.sources[0];
  const date = row ? row.verified : plan.verified;
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {}
  return `<a class="src" href="${esc(url)}" rel="noopener nofollow" target="_blank" title="${esc(url)}">${S.source}: ${esc(host)}</a><span class="chk">${S.checked} ${esc(short(date))}</span>`;
}

function itemList(list, lang, S, max = 99) {
  if (!list.length) return '<span class="na">—</span>';
  return `<ul>${list
    .slice(0, max)
    .map((i) => {
      const t = esc(i[lang]);
      const unv = i.unverified ? ` <span class="tag tag-unv">${S.unverified}</span>` : '';
      const src = i.source ? ` <a class="isrc" href="${esc(i.source)}" rel="noopener nofollow" target="_blank" aria-label="${S.source}">↗</a>` : '';
      return `<li>${t}${unv}${src}</li>`;
    })
    .join('')}</ul>`;
}

function regionList(plan, lang, S) {
  const rest = plan.prices.slice(1);
  if (!rest.length) return '';
  const rows = rest
    .map((r) => {
      const name = S.nameRegion[r.region] || r.region;
      const m = typeof r.monthly === 'number' ? `${money(r.monthly, r.currency, lang)}${S.perMonth}` : r.monthly === 'unverified' ? S.unverified : '';
      const y = typeof r.annual === 'number' ? `${money(r.annual, r.currency, lang)}${S.perYear}` : r.annual === 'unverified' ? S.unverified : '';
      return `<li><b>${esc(name)}</b> ${esc([m, y].filter(Boolean).join(' · '))} <a href="${esc(r.source)}" rel="noopener nofollow" target="_blank">${S.source}</a> <span class="chk">${esc(r.verified)}</span></li>`;
    })
    .join('');
  return `<details class="regions"><summary>${S.regions(rest.length)}</summary><ul>${rows}</ul></details>`;
}

function planName(plan, lang) {
  return lang === 'zh' ? plan.plan_name_zh : plan.plan_name;
}
function productName(plan, lang) {
  return lang === 'zh' ? plan.product_name_zh : plan.product_name;
}
function vendorName(plan, lang) {
  return lang === 'zh' ? plan.vendor_name_zh : plan.vendor_name;
}

function row(plan, i, lang, S, fxDate) {
  const r = plan.prices[0];
  const note = [pick(plan.note, lang), r?.note ? pick(r.note, lang) : ''].filter(Boolean).join(' ');
  const usd = plan.monthly_usd_equiv;
  return `<tr data-cat="${plan.category}" data-vendor="${plan.vendor}" data-region="${plan.vendor_region}" data-aud="${plan.audience}" data-usd="${usd ?? ''}" data-free="${plan.free ? 1 : 0}" data-i="${i}"${plan.audience === 'team' ? ' hidden' : ''}>
<td class="c-prod" data-label="${S.colProduct}"><a class="pname" href="${esc(plan.product_url)}" rel="noopener nofollow" target="_blank">${esc(productName(plan, lang))}</a><span class="vname">${esc(vendorName(plan, lang))}</span><span class="cat cat-${plan.category}">${S[plan.category]}</span></td>
<td class="c-plan" data-label="${S.colPlan}"><b>${esc(planName(plan, lang))}</b>${plan.audience === 'team' ? ` <span class="tag">${S.teamTag}</span>` : ''}${note ? `<p class="note">${esc(note)}</p>` : ''}${regionList(plan, lang, S)}</td>
<td class="c-price" data-label="${S.colMonthly}">${priceCell(plan, 'monthly', lang, S, fxDate)}${sourceLine(r, plan, S)}</td>
<td class="c-price" data-label="${S.colAnnual}">${priceCell(plan, 'annual', lang, S, fxDate)}</td>
<td class="c-list" data-label="${S.colModels}">${itemList(plan.models, lang, S)}</td>
<td class="c-list" data-label="${S.colLimits}">${itemList(plan.limits, lang, S)}</td>
<td class="c-list" data-label="${S.colFeatures}">${itemList(plan.features, lang, S)}</td>
</tr>`;
}

function card(plan, lang, S, fxDate, also, i = 0) {
  const r = plan.prices[0];
  const inc = also
    ? `<p class="also">${esc(S.includes(productName(also, lang)))}${also.limits[0] ? ` ${esc(also.limits[0][lang])}${also.limits[0].unverified ? ` <span class="tag tag-unv">${S.unverified}</span>` : ''}` : ''}</p>`
    : '';
  return `<article class="card" style="--i:${i}">
<header><span class="vname">${esc(vendorName(plan, lang))}</span><h3>${esc(productName(plan, lang))} <span>${esc(planName(plan, lang))}</span></h3></header>
<div class="cprice">${priceCell(plan, 'monthly', lang, S, fxDate)}<span class="unit">${S.perMonth}</span></div>
${itemList(plan.models, lang, S, 2)}
${itemList(plan.limits, lang, S, 2)}
${inc}
<footer>${sourceLine(r, plan, S)}</footer>
</article>`;
}

function quotaText(q, lang, S) {
  if (!q) return '';
  const n = q.unit === 'usd' ? money(q.amount, 'USD', lang) : q.amount.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US');
  const sep = lang === 'zh' && q.unit !== 'tokens' ? '' : ' ';
  return `${n}${sep}${S.quotaUnit[q.unit]}${S.quotaPer[q.per]}`;
}

function monthlyText(plan, lang, S) {
  const r = plan.prices[0];
  if (!r) return plan.free ? S.free : S.unverified;
  if (r.monthly === 'unverified') return S.unverified;
  if (typeof r.monthly === 'number') return r.monthly === 0 ? S.free : `${money(r.monthly, r.currency, lang)}${S.perMonth}`;
  if (typeof r.annual === 'number') return `${money(r.annual, r.currency, lang)}${S.perYear}`;
  return S.unverified;
}

// One row per coding product: its free plan, its cheapest paid plan (price, allowance, models) and the plans above.
function codingSection(plans, lang, S) {
  const groups = new Map();
  for (const p of plans) {
    if (p.category !== 'coding' || p.audience !== 'individual') continue;
    const k = `${p.vendor}/${p.product}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  const usd = (p) => (typeof p.monthly_usd_equiv === 'number' ? p.monthly_usd_equiv : Infinity);
  const rows = [...groups.values()]
    .map((list) => {
      const free = list.find((p) => p.free || p.monthly_usd_equiv === 0) || null;
      const paid = list.filter((p) => p !== free && !p.free).sort((a, b) => usd(a) - usd(b));
      return { first: list[0], free, entry: paid[0] || null, higher: paid.slice(1) };
    })
    .filter((g) => g.entry || g.free)
    .sort((a, b) => (a.entry ? usd(a.entry) : Infinity) - (b.entry ? usd(b.entry) : Infinity));
  const planLine = (p) => {
    const q = quotaText(p.quota, lang, S);
    return `<b>${esc(planName(p, lang))}</b> <span class="cx-price">${esc(monthlyText(p, lang, S))}</span>${q ? `<span class="cx-q">${esc(q)}</span>` : ''}`;
  };
  const body = rows
    .map(({ first, free, entry, higher }) => {
      const freeCell = free
        ? `<span class="cx-yes">${esc(planName(free, lang))}</span>${free.quota ? `<span class="cx-q">${esc(quotaText(free.quota, lang, S))}</span>` : free.limits[0] ? `<span class="cx-q">${esc(free.limits[0][lang])}</span>` : ''}`
        : `<span class="na">${S.noFree}</span>`;
      const entryCell = entry ? `${planLine(entry)}${sourceLine(entry.prices[0], entry, S)}` : '<span class="na">—</span>';
      const higherCell = higher.length ? `<ul class="cx-up">${higher.map((p) => `<li>${planLine(p)}</li>`).join('')}</ul>` : '<span class="na">—</span>';
      return `<tr data-region="${first.vendor_region}">
<td class="c-prod"><a class="pname" href="${esc(first.product_url)}" rel="noopener nofollow" target="_blank">${esc(productName(first, lang))}</a><span class="vname">${esc(vendorName(first, lang))}</span></td>
<td class="cx-free">${freeCell}</td>
<td class="cx-entry">${entryCell}</td>
<td class="cx-higher">${higherCell}</td>
<td class="c-list">${entry ? itemList(entry.models, lang, S, 3) : '<span class="na">—</span>'}</td>
</tr>`;
    })
    .join('\n');
  return `<section class="coding" id="coding">
    <div class="all-head"><h2>${esc(S.codingTitle)}</h2><span class="count">${esc(S.codingSub(rows.length))}</span></div>
    <div class="tbl-wrap cx-wrap">
    <table class="cx">
      <thead><tr><th>${S.colTool}</th><th>${S.colFree}</th><th>${S.colEntry}</th><th>${S.colHigher}</th><th>${S.colEntryModels}</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    </div>
  </section>`;
}

function controls(vendors, lang, S) {
  const vopts = vendors.map((v) => `<option value="${v.id}">${esc(lang === 'zh' ? v.name_zh : v.name)}</option>`).join('');
  const seg = (name, opts) =>
    `<div class="seg" role="radiogroup" data-name="${name}"><span class="seg__ind" aria-hidden="true"></span>${opts
      .map(([v, l], i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-v="${v}">${l}</button>`)
      .join('')}</div>`;
  return `<form class="controls" id="controls" onsubmit="return false">
<div class="ctl"><span>${S.category}</span>${seg('cat', [['all', S.all], ['chat', S.chat], ['coding', S.coding]])}</div>
<div class="ctl"><span>${S.region}</span>${seg('region', [['all', S.all], ['intl', S.intl], ['cn', S.cn]])}</div>
<label class="ctl"><span>${S.vendor}</span><select name="vendor"><option value="all">${S.allVendors}</option>${vopts}</select></label>
<label class="ctl"><span>${S.price}</span><select name="price">
<option value="all">${S.priceAny}</option><option value="free">${S.priceFree}</option><option value="0-10">${S.priceLt10}</option>
<option value="10-30">${S.price10_30}</option><option value="30-100">${S.price30_100}</option><option value="100-">${S.priceGt100}</option></select></label>
<label class="ctl"><span>${S.currency}</span><select name="cur"><option value="orig">${S.original}</option><option value="USD">USD $</option><option value="CNY">CNY ¥</option><option value="EUR">EUR €</option></select></label>
<label class="ctl"><span>${S.sort}</span><select name="sort"><option value="default">${S.sortDefault}</option><option value="asc">${S.sortAsc}</option><option value="desc">${S.sortDesc}</option></select></label>
<label class="chk-ctl"><input type="checkbox" name="team"> ${S.team}</label>
</form>`;
}

function page({ lang, dataset, siteUrl, repoUrl, css, js }) {
  const S = STR[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? siteUrl : siteUrl + 'zh/';
  const plans = dataset.plans;
  const fxDate = dataset.fx.date;
  const inTier = plans.filter(
    (p) => p.audience === 'individual' && typeof p.monthly_usd_equiv === 'number' && p.monthly_usd_equiv >= TIER_LOW && p.monthly_usd_equiv <= TIER_HIGH,
  );
  // The same subscription listed under a chat product and a coding product (ChatGPT Plus / Codex) is one card.
  const twin = (p) => inTier.find((q) => q !== p && q.vendor === p.vendor && q.plan === p.plan && q.monthly_usd_equiv === p.monthly_usd_equiv && q.category !== p.category);
  const tier = inTier
    .filter((p) => !(p.category === 'coding' && twin(p)))
    .sort((a, b) => (a.category === b.category ? 0 : a.category === 'chat' ? -1 : 1));
  const individual = plans.filter((p) => p.audience === 'individual').length;
  const desc = lang === 'en'
    ? `${plans.length} AI subscription plans from ${dataset.vendors.length} vendors (ChatGPT, Claude, Gemini, Grok, Perplexity, Cursor, GitHub Copilot, Kimi and more): monthly and yearly prices in the official currency, included models and usage limits, each with its official source and check date. Free JSON and CSV.`
    : `${dataset.vendors.length} 家 ${plans.length} 个 AI 会员套餐（ChatGPT、Claude、Gemini、Grok、Perplexity、Cursor、GitHub Copilot、Kimi 等）：官方原币种月付和年付价格、包含的模型和用量额度，每项附官网来源和核对日期，可下载 JSON 和 CSV。`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'AI Plans: consumer AI subscription prices and limits' : 'AI 会员套餐价格和额度',
    description: desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: dataset.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: siteUrl + 'v1/plans.json' },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: siteUrl + 'v1/plans.csv' },
    ],
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(S.title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(siteUrl)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(siteUrl)}zh/">
<link rel="alternate" hreflang="x-default" href="${esc(siteUrl)}">
<link rel="alternate" type="application/json" href="${esc(siteUrl)}v1/plans.json" title="plans.json">
<meta property="og:title" content="${esc(S.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(url)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f4f1ea" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#211f1c" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%231b1b19'/%3E%3Cpath d='M4 4.5h8M4 8h8M4 11.5h5' stroke='%23f6f5f1' stroke-width='1.5'/%3E%3C/svg%3E">
<script>document.documentElement.classList.add('js')</script>
<style>${css}</style>
<script type="application/ld+json">${ld}</script>
</head>
<body>
<main class="wrap">
  <section class="hero" id="tier">
    <div class="phead">
      <div class="rise"><h1>${esc(S.heroTitle)}</h1><p class="sub">${esc(S.heroSub(tier.length, TIER_LOW, TIER_HIGH))}</p></div>
      <nav class="subnav rise" style="--i:1" aria-label="${esc(S.brand)}"><a href="#tier">${esc(S.navTier)}</a><a href="#coding">${esc(S.navCoding)}</a><a href="#all">${esc(S.navAll)}</a><a href="#data">${esc(S.navData)}</a></nav>
    </div>
    <div class="fold" id="fold"><div class="cards">${tier.map((p, i) => card(p, lang, S, fxDate, twin(p), i)).join('\n')}</div></div>
    <button type="button" class="more-btn" id="foldBtn" hidden data-more="${esc(S.showAll(tier.length))}" data-less="${esc(S.showLess)}"><span>${esc(S.showAll(tier.length))}</span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  </section>
  ${codingSection(plans, lang, S)}
  <section class="all" id="all">
    <div class="all-head"><h2>${esc(S.tableTitle)}</h2><span class="count" id="count">${esc(S.shown(individual, plans.length))}</span></div>
    ${controls(dataset.vendors, lang, S)}
    <p class="fxnote" id="fxnote" hidden>${esc(S.converted(fxDate))}</p>
    <div class="tbl-wrap" id="tblWrap">
    <table id="plans">
      <thead><tr><th>${S.colProduct}</th><th>${S.colPlan}</th><th>${S.colMonthly}</th><th>${S.colAnnual}</th><th>${S.colModels}</th><th>${S.colLimits}</th><th>${S.colFeatures}</th></tr></thead>
      <tbody>${plans.map((p, i) => row(p, i, lang, S, fxDate)).join('\n')}</tbody>
    </table>
    </div>
    <p class="none" id="none" hidden>${esc(S.none)}</p>
    <button type="button" class="more-btn" id="pageBtn" hidden>${esc(S.loadMore)}</button>
  </section>
  <section class="dataline" id="data">
    <span>${esc(S.data)}</span><a href="${base}v1/plans.json"><code>v1/plans.json</code></a><a href="${base}v1/plans.csv"><code>v1/plans.csv</code></a><a href="${base}v1/plans.schema.json"><code>v1/plans.schema.json</code></a>
  </section>
</main>
<footer class="foot wrap">
  <p>${esc(S.footData)} ${esc(S.converted(fxDate))}</p>
  <p>${esc(S.footLicense)} · <a href="${esc(repoUrl)}">${esc(repoUrl.replace('https://', ''))}</a> · ${dataset.generated_at.slice(0, 10)}</p>
  <p class="made">${S.made}</p>
</footer>
<script>window.__S=${JSON.stringify({ shown: S.shown(1, 1).replace('1', '{n}').replace('1', '{t}'), more: S.more(9).replace('9', '{n}'), less: S.less })};</script>
<script>${js}</script>
</body>
</html>
`;
}

function llmsTxt({ dataset, siteUrl, repoUrl }) {
  const byVendor = dataset.vendors.map((v) => {
    const ps = dataset.plans.filter((p) => p.vendor === v.id);
    return `- ${v.name}${v.name_zh !== v.name ? ` (${v.name_zh})` : ''}: ${ps.map((p) => `${p.product_name} ${p.plan_name}`).join(', ')}`;
  });
  return [
    '# AI Plans',
    '',
    `> Prices, included models and usage limits of ${dataset.plans.length} consumer AI subscription plans from ${dataset.vendors.length} vendors (chat assistants and coding assistants, global and Chinese). Prices are in the currency each vendor publishes; every price links to the vendor's own page and carries a check date. Data CC BY 4.0.`,
    '',
    `- Dataset (JSON): ${siteUrl}v1/plans.json`,
    `- Dataset (CSV): ${siteUrl}v1/plans.csv`,
    `- JSON Schema: ${siteUrl}v1/plans.schema.json`,
    `- Source and docs: ${repoUrl}`,
    `- Generated: ${dataset.generated_at}`,
    '',
    '## Plans',
    '',
    ...byVendor,
    '',
    '## Notes',
    '',
    '- `monthly` is one month on monthly billing; `annual` is the total for one year on annual billing; null = not offered; "unverified" = not stated clearly on official pages.',
    '- `converted` holds display-only conversions at the ECB reference rate named in `fx`. They are not official prices.',
    '- Lines in models / limits / features with `unverified: true` could not be confirmed on an official page.',
    '',
  ].join('\n');
}

export function renderSite({ dataset, dist, siteUrl, repoUrl }) {
  const css = readFileSync(join(SITE, 'styles.css'), 'utf8');
  const js = readFileSync(join(SITE, 'app.js'), 'utf8');
  const args = { dataset, siteUrl, repoUrl, css, js };
  writeFileSync(join(dist, 'index.html'), page({ lang: 'en', ...args }));
  mkdirSync(join(dist, 'zh'), { recursive: true });
  writeFileSync(join(dist, 'zh', 'index.html'), page({ lang: 'zh', ...args }));
  writeFileSync(join(dist, 'llms.txt'), llmsTxt(args));
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
  const today = dataset.generated_at.slice(0, 10);
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      [siteUrl, siteUrl + 'zh/', siteUrl + 'v1/plans.json', siteUrl + 'v1/plans.csv']
        .map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`)
        .join('\n') +
      `\n</urlset>\n`,
  );
  writeFileSync(join(dist, '.nojekyll'), '');
}
