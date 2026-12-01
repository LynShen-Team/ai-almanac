// Turn the built site data into change events.
//
// Two kinds of sources:
// - Data that already carries dates (status incidents, deprecation notices): read as they are.
// - Data that only shows the current state (model and plan prices): compared with the copy that is live on the site
//   now. A difference becomes an event with a stable id, so building twice never makes two events for one change.
// Other sections can add events by writing v1/push-events.json ({ "events": [...] }, same event shape).
import { createHash } from 'node:crypto';

const DAY = 86400000;
const KEEP_DAYS = 30;
const MAX_EVENTS = 300;
const NEW_MODEL_DAYS = 30; // a model added to the data counts as new only if released this recently (or no date)

const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 10);
const SYM = { USD: '$', CNY: '¥', EUR: '€' };
const money = (cur, x) => (x === null || x === undefined ? '–' : `${SYM[cur] ?? cur + ' '}${+x.toFixed(4)}`);
const T = (en, zh) => ({ en, zh: zh ?? en });

// The main price row of a model: standard tier, no region, no time window or token band.
function mainRow(rows) {
  if (!rows?.length) return null;
  return rows.find((r) => r.tier === 'standard' && !r.region && !r.when) || rows.find((r) => !r.when) || rows[0];
}
const sig = (r) => (r ? `${r.currency}|${r.input}|${r.output}` : null);

function priceLine(a, b, from) {
  const part = (k, en, zh) => {
    if (a[k] === b[k]) return null;
    return T(`${en} ${money(a.currency, a[k])} → ${money(b.currency, b[k])}`, `${zh} ${money(a.currency, a[k])} → ${money(b.currency, b[k])}`);
  };
  const parts = [part('input', 'input', '输入'), part('output', 'output', '输出')].filter(Boolean);
  const pre = from ? T(`from ${from}: `, `${from} 起，`) : T('', '');
  return T(`${pre.en}${parts.map((p) => p.en).join(', ')} (per 1M tokens)`, `${pre.zh}${parts.map((p) => p.zh).join('，')}（每百万 tokens）`);
}
const changeOf = (dir) => (dir === 'down' ? 'cut' : dir === 'up' ? 'increase' : 'change');

function direction(a, b) {
  const before = (a.input ?? 0) + (a.output ?? 0);
  const after = (b.input ?? 0) + (b.output ?? 0);
  return after > before ? 'up' : after < before ? 'down' : 'same';
}

const ctxText = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));

// ---------------------------------------------------------------- vendors

export function vendorIndex(d) {
  const map = new Map();
  const add = (id, name, zh) => {
    if (!id || map.has(id)) return;
    map.set(id, { id, name: name || id, name_zh: zh || name || id });
  };
  for (const p of d.prices?.providers || []) add(p.id, p.name, p.name_zh);
  for (const v of d.plans?.vendors || []) add(v.id, v.name, v.name_zh);
  for (const v of d.deprecations?.vendors || []) add(v.id, v.name, v.name_zh);
  for (const p of d.status?.providers || []) add(p.id, p.name, p.name);
  return map;
}

const vname = (vendors, id) => {
  const v = vendors.get(id);
  return v ? T(v.name, v.name_zh) : T(id);
};

// ---------------------------------------------------------------- per source

function priceEvents(now, prev, cur, base, statusRetire) {
  if (!prev?.models?.length || !cur?.models?.length) return [];
  const out = [];
  const before = new Map(prev.models.map((m) => [m.key, m]));
  const knownProviders = new Set(prev.models.map((m) => m.provider));
  for (const m of cur.models) {
    const p = before.get(m.key);
    const page = `${base}prices/#${encodeURIComponent(m.key)}`;
    const url = m.sources?.pricing || mainRow(m.prices)?.source || m.sources?.specs;
    if (!url) continue;
    if (!p) {
      const recent = m.release_date ? now - Date.parse(m.release_date) < NEW_MODEL_DAYS * DAY : knownProviders.has(m.provider);
      if (!recent) continue;
      const r = mainRow(m.prices);
      const bits = [];
      if (r) bits.push(T(`input ${money(r.currency, r.input)}, output ${money(r.currency, r.output)} per 1M tokens`, `输入 ${money(r.currency, r.input)}，输出 ${money(r.currency, r.output)} / 百万 token`));
      if (m.context_window) bits.push(T(`${ctxText(m.context_window)} context`, `上下文 ${ctxText(m.context_window)}`));
      out.push({
        id: `new:model:${m.key}`,
        type: 'new',
        time: now,
        vendor: m.provider,
        title: T(`New model: ${m.name}`, `新模型：${m.name}`),
        change: 'new-model',
        subject: T(m.name),
        summary: bits.length ? T(bits.map((b) => b.en).join(' · '), bits.map((b) => b.zh).join(' · ')) : null,
        url,
        page,
      });
      continue;
    }
    const a = mainRow(p.prices);
    const b = mainRow(m.prices);
    if (a && b && a.currency === b.currency && sig(a) !== sig(b)) {
      const dir = direction(a, b);
      out.push({
        id: `price:${m.key}:${hash(sig(b))}`,
        type: 'price',
        time: now,
        vendor: m.provider,
        title: dir === 'down' ? T(`${m.name} price cut`, `${m.name} 降价`) : dir === 'up' ? T(`${m.name} price increase`, `${m.name} 涨价`) : T(`${m.name} price change`, `${m.name} 调价`),
        summary: priceLine(a, b),
        change: changeOf(dir),
        subject: T(m.name),
        url: b.source || url,
        page,
      });
    }
    // An announced future price that was not in the data before.
    const nu = mainRow(m.upcoming);
    const pu = mainRow(p.upcoming);
    if (nu && b && nu.currency === b.currency && `${sig(nu)}|${nu.from}` !== `${sig(pu)}|${pu?.from}`) {
      const dir = direction(b, nu);
      const when = nu.from || '';
      out.push({
        id: `price-upcoming:${m.key}:${hash(`${sig(nu)}|${nu.from}`)}`,
        type: 'price',
        time: now,
        vendor: m.provider,
        title: dir === 'down' ? T(`${m.name} price cut from ${when}`, `${m.name} ${when} 起降价`) : dir === 'up' ? T(`${m.name} price increase from ${when}`, `${m.name} ${when} 起涨价`) : T(`${m.name} price change from ${when}`, `${m.name} ${when} 起调价`),
        summary: priceLine(b, nu, when),
        change: changeOf(dir),
        subject: T(m.name),
        url: nu.source || url,
        page,
      });
    }
    // Retirement seen in the model status, used only when the deprecations section is not there.
    if (statusRetire && (p.status === 'active' || p.status === 'preview') && m.status === 'deprecated') {
      out.push({
        id: `retire:model:${m.key}`,
        type: 'retire',
        time: now,
        vendor: m.provider,
        title: T(`${m.name} deprecated`, `${m.name} 已弃用`),
        summary: null,
        change: 'removed',
        subject: T(m.name),
        url,
        page,
      });
    }
  }
  return out;
}

function mainPlanPrice(plan) {
  const rows = plan.prices || [];
  return rows.find((r) => r.region === 'global' && r.monthly !== null) || rows.find((r) => r.monthly !== null) || null;
}

function planEvents(now, prev, cur, base) {
  if (!prev?.plans?.length || !cur?.plans?.length) return [];
  const out = [];
  const before = new Map(prev.plans.map((p) => [p.key, p]));
  const knownVendors = new Set(prev.plans.map((p) => p.vendor));
  for (const p of cur.plans) {
    const old = before.get(p.key);
    const r = mainPlanPrice(p);
    const url = r?.source || p.product_url;
    if (!url?.startsWith('https://')) continue;
    const name = T(`${p.product_name} ${p.plan_name}`, `${p.product_name_zh || p.product_name} ${p.plan_name_zh || p.plan_name}`);
    const page = `${base}plans/`;
    if (!old) {
      if (!knownVendors.has(p.vendor)) continue; // a newly covered vendor is not news
      out.push({
        id: `new:plan:${p.key}`,
        type: 'new',
        time: now,
        vendor: p.vendor,
        title: T(`New plan: ${name.en}`, `新套餐：${name.zh}`),
        summary: r && !p.free ? T(`${money(r.currency, r.monthly)} a month`, `每月 ${money(r.currency, r.monthly)}`) : null,
        change: 'new',
        subject: name,
        url,
        page,
      });
      continue;
    }
    const a = mainPlanPrice(old);
    if (a && r && a.currency === r.currency && a.region === r.region && a.monthly !== r.monthly) {
      const up = r.monthly > a.monthly;
      out.push({
        id: `price:plan:${p.key}:${hash([r.currency, r.region, r.monthly])}`,
        type: 'price',
        time: now,
        vendor: p.vendor,
        title: up ? T(`${name.en} price increase`, `${name.zh} 涨价`) : T(`${name.en} price cut`, `${name.zh} 降价`),
        summary: T(`${money(a.currency, a.monthly)} → ${money(r.currency, r.monthly)} a month`, `月费 ${money(a.currency, a.monthly)} → ${money(r.currency, r.monthly)}`),
        change: up ? 'increase' : 'cut',
        subject: name,
        url,
        page,
      });
    }
  }
  return out;
}

const SEV = { critical: T('critical', '严重'), major: T('major', '较重') };

// Major outages: incidents the provider marked critical, or major ones that touch the API.
function outageEvents(now, status, base) {
  const out = [];
  for (const i of status?.incidents || []) {
    const big = i.severity === 'critical' || (i.severity === 'major' && i.api);
    if (!big || !i.url?.startsWith('https://')) continue;
    const t = Date.parse(i.started_at);
    if (!(t > now - KEEP_DAYS * DAY)) continue;
    const state = i.ongoing ? T('ongoing', '进行中') : T(`resolved after ${Math.round(i.duration_minutes)} min`, `已恢复，持续 ${Math.round(i.duration_minutes)} 分钟`);
    out.push({
      id: `outage:${i.provider}:${i.id}`,
      type: 'outage',
      time: t,
      vendor: i.provider,
      title: T(i.title),
      summary: T(`Official status page: ${SEV[i.severity].en} · ${state.en}`, `官方状态页标为${SEV[i.severity].zh} · ${state.zh}`),
      url: i.url,
      page: `${base}status/`,
      phase: 'opened',
    });
    // Its end, as its own event: the push service sends it only to those who got the outage message.
    if (i.resolved_at) {
      out.push({
        id: `outage-resolved:${i.provider}:${i.id}`,
        type: 'outage',
        time: Date.parse(i.resolved_at),
        vendor: i.provider,
        title: T(i.title),
        summary: T(`Resolved after ${Math.round(i.duration_minutes)} min`, `已恢复，持续 ${Math.round(i.duration_minutes)} 分钟`),
        url: i.url,
        page: `${base}status/`,
        phase: 'resolved',
        ref: `outage:${i.provider}:${i.id}`,
      });
    }
  }
  return out;
}

// Deprecation notices first seen in the last 30 days. The records of a vendor's first read are history, not news
// (the first read of a source only sets the baseline), and so is a notice announced long ago.
function deprecationEvents(now, dep, base) {
  const out = [];
  const firstRead = new Map();
  for (const r of dep?.records || []) {
    if (r.first_seen && (!firstRead.has(r.vendor) || r.first_seen < firstRead.get(r.vendor))) firstRead.set(r.vendor, r.first_seen);
  }
  for (const r of dep?.records || []) {
    if (r.kind !== 'model' || !r.first_seen || !r.source?.startsWith('https://')) continue;
    if (r.first_seen === firstRead.get(r.vendor)) continue;
    if (r.announced && Date.parse(r.announced + 'T00:00:00Z') < now - 30 * DAY) continue;
    const t = Date.parse(r.first_seen + 'T00:00:00Z');
    if (!(t > now - KEEP_DAYS * DAY)) continue;
    const what = r.label || r.models.slice(0, 3).join(', ') + (r.models.length > 3 ? ` +${r.models.length - 3}` : '');
    let title;
    if (r.shutdown && r.status === 'upcoming') title = T(`${what} shuts down on ${r.shutdown}`, `${what} 将于 ${r.shutdown} 停用`);
    else if (r.shutdown) title = T(`${what} shut down on ${r.shutdown}`, `${what} 已于 ${r.shutdown} 停用`);
    else title = T(`${what} deprecated, no shutdown date yet`, `${what} 已弃用，停用日期未定`);
    const rep = r.replacement?.length ? T(`Move to ${r.replacement.join(', ')}`, `替代：${r.replacement.join('、')}`) : null;
    out.push({ id: `retire:${r.id}`, type: 'retire', time: t, vendor: r.vendor, title, summary: rep, url: r.source, page: `${base}deprecations/`, change: 'removed', subject: T(what) });
  }
  return out;
}

// ---------------------------------------------------------------- feed

// cur/prev: { prices, plans, status, deprecations } (prev may lack any of them); extra: events other sections wrote;
// prevFeed: the feed that is live now, so events found by earlier builds are kept.
export function buildFeed({ now = Date.now(), cur, prev = {}, prevFeed = null, extra = [], base, generatedAt }) {
  const vendors = vendorIndex(cur);
  const fresh = [
    ...priceEvents(now, prev.prices, cur.prices, base, !cur.deprecations),
    ...planEvents(now, prev.plans, cur.plans, base),
    ...outageEvents(now, cur.status, base),
    ...deprecationEvents(now, cur.deprecations, base),
  ];
  const byId = new Map();
  // Events already published keep their first time; dated sources (outages, notices) refresh their wording, so an
  // outage that has ended says so. Events found by comparing builds cannot be found again and are kept as they were.
  // Outages and deprecation notices are worked out again from their dated sources every time, so a rule change
  // reaches the whole feed; only what comparing builds found is carried over from the live copy.
  const dated = (e) => e.type === 'outage' || (e.type === 'retire' && !e.id.startsWith('retire:model:'));
  for (const e of prevFeed?.events || []) if (!dated(e)) byId.set(e.id, { change: null, subject: null, phase: null, ref: null, ...e });
  for (const e of [...fresh, ...extra]) {
    const old = byId.get(e.id);
    if (old) {
      const keep = { ...old };
      for (const k of ['change', 'subject', 'phase', 'ref']) keep[k] = old[k] ?? e[k] ?? null; // fields added later
      if (e.type === 'outage' || e.type === 'retire' || e.type === 'live') Object.assign(keep, { title: e.title, summary: e.summary ?? null, url: e.url });
      byId.set(e.id, keep);
      continue;
    }
    byId.set(e.id, {
      id: e.id,
      type: e.type,
      time: typeof e.time === 'number' ? new Date(e.time).toISOString().replace(/\.\d{3}Z$/, 'Z') : e.time,
      vendor: e.vendor,
      vendor_name: e.vendor_name || vname(vendors, e.vendor),
      title: e.title,
      summary: e.summary ?? null,
      url: e.url,
      page: e.page ?? null,
      change: e.change ?? null,
      subject: e.subject ?? null,
      phase: e.phase ?? null,
      ref: e.ref ?? null,
    });
  }
  const events = [...byId.values()]
    .filter((e) => Date.parse(e.time) > now - KEEP_DAYS * DAY && Date.parse(e.time) < now + DAY)
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || (a.id < b.id ? -1 : 1))
    .slice(0, MAX_EVENTS);
  for (const e of events) if (!vendors.has(e.vendor)) vendors.set(e.vendor, { id: e.vendor, name: e.vendor_name.en, name_zh: e.vendor_name.zh });
  return {
    schema: 'https://loop.firmiana.si/push/v1/events.schema.json',
    version: 1,
    generated_at: generatedAt,
    license: 'CC-BY-4.0',
    types: [
      { id: 'new', en: 'New', zh: '上新' },
      { id: 'price', en: 'Price change', zh: '调价' },
      { id: 'retire', en: 'Retirement', zh: '下架' },
      { id: 'outage', en: 'Major outage', zh: '重大故障' },
      { id: 'live', en: 'Livestream', zh: '直播开播' },
    ],
    vendors: [...vendors.values()].sort((a, b) => a.name.localeCompare(b.name)),
    events,
  };
}
