// Change log and news items: remembered state of the data, the diff that turns a new build into dated items, and
// the items derived from incidents, model signals, official posts and livestream schedules.
// Every item has the shape of schema/news-items.schema.json (the contract shared by all sections).
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');
export const SITE = (process.env.BASE_URL || 'https://loop.firmiana.si/').replace(/\/?$/, '/');

export const readJson = (p, d = null) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d);
export const isoSec = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');

// ------------------------------------------------------------------------------------------ state

const pickRow = (r) =>
  r
    ? {
        tier: r.tier || 'standard',
        region: r.region ?? null,
        currency: r.currency,
        input: r.input ?? null,
        output: r.output ?? null,
        cache_read: r.cache_read ?? null,
        cache_write: r.cache_write ?? null,
      }
    : null;
const upKey = (r) => [r.from, r.tier || 'standard', r.region || '', r.currency].join('|');

// One model entry of the state, from a built record (prices = rows in force, upcoming = announced rows).
function modelState(scope, m, providerName) {
  const up = {};
  for (const r of m.upcoming || []) up[upKey(r)] = { ...pickRow(r), from: r.from };
  return {
    scope,
    provider: m.provider,
    provider_name: providerName,
    id: m.id,
    name: m.name,
    canonical: m.canonical ?? null,
    status: m.status,
    release_date: m.release_date ?? null,
    source: m.prices?.[0]?.source || m.sources?.pricing || null,
    main: pickRow(m.prices?.[0]),
    upcoming: up,
  };
}

function planState(p) {
  const r = p.prices?.[0];
  return {
    vendor: p.vendor,
    vendor_name: p.vendor_name,
    name: `${p.product_name} ${p.plan_name}`,
    name_zh: `${p.product_name_zh} ${p.plan_name_zh}`,
    source: r?.source || p.sources?.[0] || null,
    price: r ? { region: r.region, currency: r.currency, monthly: r.monthly ?? null, annual: r.annual ?? null } : null,
  };
}

// State of the whole dataset from the built JSON files (prices/v1/models.json, offers.json, plans/v1/plans.json).
export function stateFromBuild({ models, offers, plans }) {
  const st = { version: 1, models: {}, offers: {}, plans: {} };
  if (models) {
    const names = new Map(models.providers.map((p) => [p.id, p.name]));
    for (const m of models.models) st.models[m.key] = modelState('maker', m, names.get(m.provider));
  }
  if (offers) {
    const names = new Map(offers.platforms.map((p) => [p.id, p.name]));
    for (const m of offers.offers) st.offers[m.key] = modelState('platform', m, names.get(m.provider));
  }
  if (plans) for (const p of plans.plans) st.plans[p.key] = planState(p);
  return st;
}

// One entry per line, so a change in git touches only the lines of the models and plans that changed.
export function stateText(st) {
  const block = (o) => '{\n' + Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}';
  return `{"version":${st.version},\n"models":${block(st.models)},\n"offers":${block(st.offers)},\n"plans":${block(st.plans)}}\n`;
}

// ------------------------------------------------------------------------------------------ diff

const num = (v) => (v === null || v === undefined ? '–' : String(+v.toFixed(6)));
const sym = { USD: '$', CNY: '¥', EUR: '€' };
const money = (v, c) => (v === null || v === undefined ? '–' : `${sym[c] || ''}${num(v)}${sym[c] ? '' : ' ' + c}`);
const FIELDS = [
  ['input', 'input', '输入'],
  ['output', 'output', '输出'],
  ['cache_read', 'cache read', '缓存读取'],
  ['cache_write', 'cache write', '缓存写入'],
];

function priceDiff(a, b) {
  const en = [];
  const zh = [];
  if (a.currency !== b.currency) {
    en.push(`currency ${a.currency} → ${b.currency}`);
    zh.push(`币种 ${a.currency} → ${b.currency}`);
  }
  for (const [f, e, z] of FIELDS) {
    if (a[f] === b[f]) continue;
    en.push(`${e} ${money(a[f], a.currency)} → ${money(b[f], b.currency)}`);
    zh.push(`${z} ${money(a[f], a.currency)} → ${money(b[f], b.currency)}`);
  }
  return { en: en.join(', '), zh: zh.join('，') };
}
const samePrice = (a, b) => !!a && !!b && a.currency === b.currency && FIELDS.every(([f]) => a[f] === b[f]);
const priceLine = (r) =>
  r ? { en: `${money(r.input, r.currency)} in / ${money(r.output, r.currency)} out per 1M tokens`, zh: `每百万 token 输入 ${money(r.input, r.currency)}，输出 ${money(r.output, r.currency)}` } : null;

const item = (o) => ({
  id: o.id,
  type: o.type,
  title: o.title,
  title_zh: o.title_zh ?? null,
  summary: o.summary ?? null,
  summary_zh: o.summary_zh ?? null,
  provider: o.provider ?? null,
  published_at: o.published_at,
  source_url: o.source_url ?? null,
  links: o.links ?? [],
  status: o.status ?? null,
  metrics: o.metrics ?? null,
});

// Compare two states; returns the new items, each dated `at`.
export function diffStates(old, cur, at) {
  const out = [];
  const day = at.slice(0, 10);
  const modelLink = (key) => ({ label: 'API', url: `${SITE}api/v1/models/${key.split('/')[0]}/${fileId(key.split('/').slice(1).join('/'))}.json` });
  for (const [kind, scope] of [
    ['models', 'maker'],
    ['offers', 'platform'],
  ]) {
    const a = old[kind] || {};
    const b = cur[kind] || {};
    const sec = 'prices';
    for (const [key, m] of Object.entries(b)) {
      const o = a[key];
      const who = m.provider_name || m.provider;
      if (!o) {
        const pl = priceLine(m.main);
        if (scope === 'maker') {
          out.push(item({
            id: `${sec}:new-model:${key}`, type: 'new-model', status: 'confirmed', provider: m.provider, published_at: at,
            title: `${m.name} (${who}) added`, title_zh: `新增 ${m.name}（${who}）`,
            summary: [`Now tracked with its official price${pl ? ': ' + pl.en : ''}.`, m.release_date ? `Released ${m.release_date}.` : ''].join(' ').trim(),
            summary_zh: [`已收录官方价格${pl ? '：' + pl.zh : ''}。`, m.release_date ? `发布于 ${m.release_date}。` : ''].join('').trim(),
            source_url: m.source, links: [modelLink(key)], metrics: { scope, model: key, release_date: m.release_date, price: m.main },
          }));
        } else {
          out.push(item({
            id: `${sec}:platform-listing:${key}:${day}`, type: 'platform-listing', status: 'confirmed', provider: m.provider, published_at: at,
            title: `${who} lists ${m.name}`, title_zh: `${who} 上架 ${m.name}`,
            summary: pl ? `Reference price on ${who}: ${pl.en}.` : `Listed on ${who}.`, summary_zh: pl ? `${who} 参考价：${pl.zh}。` : `${who} 已上架。`,
            source_url: m.source, metrics: { scope, model: key, canonical: m.canonical, price: m.main },
          }));
        }
        continue;
      }
      if (o.main && m.main && !samePrice(o.main, m.main)) {
        const d = priceDiff(o.main, m.main);
        out.push(item({
          id: `${sec}:price-change:${key}:${at}`, type: 'price-change', status: 'confirmed', provider: m.provider, published_at: at,
          title: scope === 'maker' ? `${m.name}: price changed` : `${who}: ${m.name} price changed`,
          title_zh: scope === 'maker' ? `${m.name} 调价` : `${who}：${m.name} 调价`,
          summary: `${d.en} (per 1M tokens).`, summary_zh: `${d.zh}（每百万 token）。`,
          source_url: m.source, links: scope === 'maker' ? [modelLink(key)] : [], metrics: { scope, model: key, old: o.main, new: m.main },
        }));
      }
      for (const [k, r] of Object.entries(m.upcoming || {})) {
        if (o.upcoming?.[k]) continue;
        const base = m.main && m.main.currency === r.currency ? m.main : null;
        const d = base ? priceDiff(base, r) : priceLine(r);
        out.push(item({
          id: `${sec}:upcoming-price:${key}:${r.from}`, type: 'upcoming-price', status: 'confirmed', provider: m.provider, published_at: at,
          title: `${m.name}: new price from ${r.from}`, title_zh: `${m.name} 将于 ${r.from} 调价`,
          summary: `Announced on the official page: ${d.en}.`, summary_zh: `官方已公布：${d.zh}。`,
          source_url: m.source, links: scope === 'maker' ? [modelLink(key)] : [], metrics: { scope, model: key, from: r.from, old: base, new: r },
        }));
      }
      if (o.status !== m.status && scope === 'maker') {
        out.push(item({
          id: `${sec}:deprecation:${key}:${day}`, type: 'deprecation', status: 'confirmed', provider: m.provider, published_at: at,
          title: `${m.name}: ${o.status} → ${m.status}`, title_zh: `${m.name} 状态：${o.status} → ${m.status}`,
          summary: `The model's status changed on the official page.`, summary_zh: '官方页面上的模型状态有变化。',
          source_url: m.source, links: [modelLink(key)], metrics: { scope, model: key, old: o.status, new: m.status },
        }));
      }
    }
    for (const [key, o] of Object.entries(a)) {
      if (b[key]) continue;
      const who = o.provider_name || o.provider;
      out.push(item({
        id: `${sec}:removed:${key}:${day}`, type: 'removed', status: 'confirmed', provider: o.provider, published_at: at,
        title: scope === 'maker' ? `${o.name} (${who}) removed` : `${who} no longer lists ${o.name}`,
        title_zh: scope === 'maker' ? `移除 ${o.name}（${who}）` : `${who} 下架 ${o.name}`,
        summary: scope === 'maker' ? 'No longer in the dataset.' : 'No longer in the platform\'s price list.',
        summary_zh: scope === 'maker' ? '已不在数据中。' : '已不在该平台的价格表里。',
        source_url: o.source, metrics: { scope, model: key },
      }));
    }
  }
  const pa = old.plans || {};
  const pb = cur.plans || {};
  const planMoney = (p) => (p ? (p.monthly === null ? '–' : typeof p.monthly === 'number' ? money(p.monthly, p.currency) : p.monthly) : '–');
  for (const [key, p] of Object.entries(pb)) {
    const o = pa[key];
    if (!o) {
      out.push(item({
        id: `plans:plan-change:${key}:added`, type: 'plan-change', status: 'confirmed', provider: p.vendor, published_at: at,
        title: `${p.name} added`, title_zh: `新增套餐 ${p.name_zh}`,
        summary: `Now tracked; ${planMoney(p.price)} a month.`, summary_zh: `已收录，每月 ${planMoney(p.price)}。`,
        source_url: p.source, metrics: { change: 'added', plan: key, new: p.price },
      }));
    } else if (JSON.stringify(o.price) !== JSON.stringify(p.price)) {
      out.push(item({
        id: `plans:plan-change:${key}:${at}`, type: 'plan-change', status: 'confirmed', provider: p.vendor, published_at: at,
        title: `${p.name}: price changed`, title_zh: `${p.name_zh} 调价`,
        summary: `Monthly ${planMoney(o.price)} → ${planMoney(p.price)}.`, summary_zh: `月付 ${planMoney(o.price)} → ${planMoney(p.price)}。`,
        source_url: p.source, metrics: { change: 'price', plan: key, old: o.price, new: p.price },
      }));
    }
  }
  for (const [key, o] of Object.entries(pa)) {
    if (pb[key]) continue;
    out.push(item({
      id: `plans:plan-change:${key}:removed:${day}`, type: 'plan-change', status: 'confirmed', provider: o.vendor, published_at: at,
      title: `${o.name} removed`, title_zh: `移除套餐 ${o.name_zh}`, summary: 'No longer in the dataset.', summary_zh: '已不在数据中。',
      source_url: o.source, metrics: { change: 'removed', plan: key },
    }));
  }
  return out;
}

// File name for one model id inside api/v1/models/<provider>/: characters other than A-Z a-z 0-9 . _ - become _.
export const fileId = (id) => id.replace(/[^A-Za-z0-9._-]/g, '_');

// ------------------------------------------------------------------------------------------ derived items

const SEV = { major: ['Major incident', '重大故障'], critical: ['Critical incident', '严重故障'] };

// Major and critical API incidents from the status data: one item when opened, one when resolved.
export function incidentItems(status) {
  if (!status) return [];
  const names = new Map(status.providers.map((p) => [p.id, p.name]));
  const out = [];
  for (const i of status.incidents) {
    if (!i.api || !SEV[i.severity]) continue;
    const who = names.get(i.provider) || i.provider;
    const [en, zh] = SEV[i.severity];
    out.push(item({
      id: `status:incident-opened:${i.provider}/${i.id}`, type: 'incident-opened', status: 'confirmed', provider: i.provider, published_at: i.started_at,
      title: `${who}: ${i.title}`, title_zh: `${who}：${i.title}`,
      summary: `${en} on the official status page${i.components.length ? ', affecting ' + i.components.slice(0, 3).join(', ') : ''}.`,
      summary_zh: `官方状态页报告${zh}${i.components.length ? '，影响 ' + i.components.slice(0, 3).join('、') : ''}。`,
      source_url: i.url, metrics: { severity: i.severity, ongoing: i.ongoing, components: i.components },
    }));
    if (i.resolved_at) {
      const mins = i.duration_minutes;
      const dur = mins >= 120 ? `${Math.round(mins / 6) / 10} h` : `${Math.round(mins)} min`;
      const durZh = mins >= 120 ? `${Math.round(mins / 6) / 10} 小时` : `${Math.round(mins)} 分钟`;
      out.push(item({
        id: `status:incident-resolved:${i.provider}/${i.id}`, type: 'incident-resolved', status: 'confirmed', provider: i.provider, published_at: i.resolved_at,
        title: `${who}: resolved — ${i.title}`, title_zh: `${who}：已恢复 — ${i.title}`,
        summary: `Resolved after ${dur}.`, summary_zh: `持续 ${durZh} 后恢复。`,
        source_url: i.url, metrics: { severity: i.severity, duration_minutes: mins },
      }));
    }
  }
  return out;
}

const canon = (s) => {
  let x = String(s).trim().toLowerCase().split('/').pop().replace(/:(free|beta|extended|thinking|online|nitro|floor|exacto)$/, '').replace(/[\s_]+/g, '-');
  for (let i = 0; i < 4; i++) {
    const y = x
      .replace(/-(?:latest|preview|exp|experimental|\d{8}|\d{6}|\d{4}-\d{2}-\d{2}|\d{4})$/, '')
      .replace(/-(?:gguf|fp8|fp4|nvfp4|mxfp4|awq|gptq|int4|int8|w4a16|w8a8|mlx|bf16|4bit|8bit|onnx|hf|instruct|chat|base|it)$/, '');
    if (y === x) break;
    x = y;
  }
  return x.replace(/[^a-z0-9]/g, '');
};
export { canon };

// How popular a community post is, in the site's own count (points, replies, reactions or reads), plus comments.
function heat(m) {
  const n = (x) => Number(x).toLocaleString('en-US');
  const main = m.points != null ? [`${n(m.points)} points`, `${n(m.points)} 分`]
    : m.replies != null ? [`${n(m.replies)} replies`, `${n(m.replies)} 条回复`]
    : m.reactions != null ? [`${n(m.reactions)} reactions`, `${n(m.reactions)} 个点赞`]
    : m.views != null ? [`${n(m.views)} reads`, `${n(m.views)} 次阅读`]
    : null;
  const c = m.comments != null && m.replies == null ? [`${n(m.comments)} comments`, `${n(m.comments)} 条评论`] : null;
  if (!main) return c || ['', ''];
  return c ? [`${main[0]}, ${c[0]}`, `${main[1]}，${c[1]}`] : main;
}

// New models by official release date, so a model shows on the date its maker released it, not the day this site
// first saw it. From the price dataset (release_date of every maker model) and news/data/releases.yaml (models not
// in the dataset yet, and the announcement link for those that are). Released within `days` of now.
// A release date has no clock time: the item sits at the end of that day in Beijing time and shows no time.
export function releaseItems(models, extra, now, days = 90) {
  const out = [];
  const names = new Map((models?.providers || []).map((p) => [p.id, p.name]));
  const namesZh = new Map((models?.providers || []).map((p) => [p.id, p.name_zh || p.name]));
  const APPROX = ['The official page gives no exact release date; this is the earliest date it shows.', '官方没写确切发布日期，这里是能查到的最早日期。'];
  const byKey = new Map((extra || []).map((r) => [`${r.provider}/${r.id}`, r]));
  const at = (d) => new Date(Math.min(Date.parse(`${d}T15:59:59Z`), now)).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const fresh = (d) => d && now - Date.parse(`${d}T00:00:00Z`) < days * 864e5 && Date.parse(`${d}T00:00:00Z`) <= now;
  const done = new Set();
  for (const m of models?.models || []) {
    const r = byKey.get(m.key);
    const date = r?.release_date || m.release_date;
    if (!fresh(date)) continue;
    done.add(m.key);
    const who = names.get(m.provider) || m.provider;
    const whoZh = namesZh.get(m.provider) || who;
    const pl = priceLine(m.prices?.[0]);
    const approx = r?.date_exact === false;
    out.push(item({
      id: `prices:new-model:${m.key}`, type: 'new-model', status: 'confirmed', provider: m.provider, published_at: at(date),
      title: `${who} releases ${m.name}`, title_zh: `${whoZh} 发布 ${m.name}`,
      summary: [pl ? `Official price: ${pl.en}.` : 'Official release.', approx ? APPROX[0] : ''].join(' ').trim(),
      summary_zh: [pl ? `官方价格：${pl.zh}。` : '官方发布。', approx ? APPROX[1] : ''].join(''),
      source_url: r?.source_url || m.sources?.specs || m.sources?.pricing || null,
      links: [{ label: 'API', url: `${SITE}api/v1/models/${m.provider}/${fileId(m.id)}.json` }, ...(m.sources?.pricing ? [{ label: 'pricing', url: m.sources.pricing }] : [])],
      metrics: { scope: 'maker', model: m.key, release_date: date, date_only: true, ...(approx ? { date_exact: false } : {}), price: m.prices?.[0] ?? null },
    }));
  }
  for (const r of extra || []) {
    const key = `${r.provider}/${r.id}`;
    if (done.has(key) || !fresh(r.release_date)) continue;
    const who = names.get(r.provider) || r.provider;
    const whoZh = namesZh.get(r.provider) || who;
    const approx = r.date_exact === false;
    out.push(item({
      id: `prices:new-model:${key}`, type: 'new-model', status: 'confirmed', provider: r.provider, published_at: at(r.release_date),
      title: `${who} releases ${r.name}`, title_zh: `${whoZh} 发布 ${r.name}`,
      summary: [approx ? APPROX[0] : 'Official release.', 'No official per-token price published.'].join(' '),
      summary_zh: [approx ? APPROX[1] : '官方发布。', '官方没有公布按 token 计的价格。'].join(''),
      source_url: r.source_url, links: [],
      metrics: { scope: 'maker', model: key, release_date: r.release_date, date_only: true, ...(approx ? { date_exact: false } : {}), price: null },
    }));
  }
  return out;
}

const CLASS = { official: ['official', '官方'], aggregator: ['catalogue', '聚合站'], forum: ['forum', '论坛'], media: ['media', '媒体'] };

// Model signals and posts found by deploy/server/almanac-live.py (durable copy in data/signals.json).
export function signalItems(signals, sources, providers, datasetIndex) {
  if (!signals) return [];
  const srcName = new Map(sources.map((s) => [s.id, s]));
  const pname = (id) => providers[id]?.name || id;
  const out = [];
  for (const m of signals.models || []) {
    const hosts = [...new Set(m.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, '')))];
    const official = m.status === 'confirmed';
    const inData = datasetIndex.get(m.canon) || null;
    out.push(item({
      id: m.id, type: 'new-model', status: m.status, provider: m.provider, published_at: m.first_seen,
      title: `${m.name} (${pname(m.provider)}) spotted`, title_zh: `发现新模型 ${m.name}（${pname(m.provider)}）`,
      summary: official ? `Listed on an official source: ${hosts.join(', ')}.` : `Seen on ${hosts.join(', ')}; not on an official source yet.`,
      summary_zh: official ? `已出现在官方来源：${hosts.join('、')}。` : `出现在 ${hosts.join('、')}，官方来源尚未列出，待确认。`,
      source_url: m.sources[0].url,
      links: m.sources.map((s) => ({ label: srcName.get(s.source)?.id || s.source, url: s.url })),
      metrics: { scope: 'signal', name: m.name, sources: m.sources.length, classes: [...new Set(m.sources.map((s) => s.class))], confirmed_at: m.confirmed_at, in_dataset: inData },
    }));
  }
  for (const p of signals.posts || []) {
    const s = srcName.get(p.source);
    const host = new URL(p.source_url).hostname.replace(/^www\./, '');
    const [cEn, cZh] = CLASS[p.class] || CLASS.official;
    const isTalk = p.type === 'discussion';
    const name = s?.name || host;
    const nameZh = s?.name_zh || name;
    const [hEn, hZh] = isTalk ? heat(p.metrics || {}) : ['', ''];
    const where = p.metrics?.node ? ` › ${p.metrics.node}` : '';
    out.push(item({
      id: p.id, type: p.type, status: null, provider: p.provider ?? null, published_at: p.published_at,
      title: p.title, title_zh: null,
      summary: p.summary || (isTalk ? `On ${name}${where}${hEn ? `, ${hEn}` : ''}.` : p.type === 'sdk-release' ? null : `From ${name} (${cEn}).`),
      summary_zh: p.summary || p.type === 'sdk-release' ? null : isTalk ? `${nameZh}${where} 讨论${hZh ? `，${hZh}` : ''}。` : `来自 ${nameZh}（${cZh}）。`,
      source_url: p.source_url,
      links: isTalk && p.metrics?.link && p.metrics.link !== p.source_url ? [{ label: 'link', url: p.metrics.link }] : [],
      metrics: { source: s?.id || p.source, source_name: name, source_name_zh: nameZh, class: p.class, ...(p.date_only ? { date_only: true } : {}), ...(p.metrics || {}) },
    }));
  }
  return out;
}

// Livestreams and launch events from data/events.yaml. State (upcoming/live/ended) is from the official schedule.
export function eventState(e, now) {
  const s = Date.parse(e.starts_at);
  const end = e.ends_at ? Date.parse(e.ends_at) : s + 2 * 3600e3;
  return now < s ? 'upcoming' : now <= end ? 'live' : 'ended';
}

export function eventItems(events, now) {
  return (events || []).map((e) => {
    const st = eventState(e, now);
    const when = e.date_only ? e.starts_at.slice(0, 10) : e.starts_at.replace('T', ' ').slice(0, 16) + ' UTC';
    const bj = new Intl.DateTimeFormat('zh-CN', { timeZone: e.date_only ? e.timezone : 'Asia/Shanghai', month: 'long', day: 'numeric', ...(e.date_only ? { year: 'numeric' } : { hour: '2-digit', minute: '2-digit', hour12: false }) }).format(new Date(e.starts_at));
    const whenZh = e.date_only ? bj : `北京时间 ${bj}`;
    return item({
      // Dated when it was found on the official page (checked), so an announced event does not sit in the future.
      id: `news:event:${e.id}`, type: 'event', status: 'confirmed', provider: e.provider, published_at: `${e.checked}T00:00:00Z`,
      title: e.title.en, title_zh: e.title.zh,
      summary: `${e.host}. ${st === 'upcoming' ? 'Starts' : st === 'live' ? 'Live now, started' : 'Took place'} ${when}${e.location ? ', ' + e.location.en : ''}.`,
      summary_zh: `${e.host_zh || e.host}。${st === 'upcoming' ? '开始时间' : st === 'live' ? '正在进行，开始于' : '已于'} ${whenZh}${st === 'ended' ? ' 举行' : ''}${e.location ? '，' + e.location.zh : ''}。`,
      source_url: e.source_url,
      links: [e.watch_url && { label: 'watch', url: e.watch_url }, e.replay_url && { label: 'replay', url: e.replay_url }].filter(Boolean),
      metrics: { state: st, starts_at: e.starts_at, ends_at: e.ends_at ?? null, date_only: !!e.date_only, embed: e.embed ?? null },
    });
  });
}

// Merge item lists: dedupe by id (first wins), newest first.
export function mergeItems(...lists) {
  const seen = new Map();
  for (const l of lists) for (const i of l) if (!seen.has(i.id)) seen.set(i.id, i);
  return [...seen.values()].sort((a, b) => (a.published_at < b.published_at ? 1 : a.published_at > b.published_at ? -1 : a.id < b.id ? -1 : 1));
}

// Items from other sections (dist/<section>/v1/news-items.json); their title/summary may be strings or {en, zh}.
export function normalizeForeign(it) {
  const two = (v) => (v && typeof v === 'object' ? [v.en ?? null, v.zh ?? null] : [v ?? null, null]);
  const [t, tz] = two(it.title);
  const [s, sz] = two(it.summary);
  return item({ ...it, title: t, title_zh: it.title_zh ?? tz, summary: s, summary_zh: it.summary_zh ?? sz });
}
