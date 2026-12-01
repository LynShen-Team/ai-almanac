// Turn the site's change list (news/v1/changes.json) into push events: the same items, with the same rules the
// push service applies when it reads that list, so the page and the messages always agree.
//
//   new-model, platform-listing, plan-change "added"  → new
//   price-change, upcoming-price, plan-change "price" → price (cut / increase / change by the old and new price)
//   removed, deprecation, plan-change "removed"       → retire
//   incident-opened (critical, or major touching the API), incident-resolved → outage (opened / resolved)
//   event (livestream), dated by when it starts        → live
// Items not marked confirmed are left out, and so are other types.

const DAY = 86400000;
const KEEP_DAYS = 30;
const MAX_EVENTS = 300;

const T = (en, zh) => ({ en: en ?? zh ?? '', zh: zh ?? en ?? '' });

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

function priceSum(p) {
  if (!p || typeof p !== 'object') return null;
  if (typeof p.input === 'number' || typeof p.output === 'number') return (p.input ?? 0) + (p.output ?? 0);
  if (typeof p.monthly === 'number') return p.monthly;
  return null;
}

function direction(m) {
  const a = priceSum(m?.old);
  const b = priceSum(m?.new);
  if (a === null || b === null) return 'change';
  return b < a ? 'cut' : b > a ? 'increase' : 'change';
}

function majorOutage(m) {
  if (m?.severity === 'critical') return true;
  return m?.severity === 'major' && (m.components || []).some((c) => /api/i.test(c));
}

// One change-list item as a push event, or null when it is not pushed.
export function fromChange(it) {
  if (it.status && it.status !== 'confirmed') return null;
  if (!it.provider || !it.source_url?.startsWith('https://')) return null;
  const m = it.metrics || null;
  const links = Object.fromEntries((it.links || []).filter((l) => l.url?.startsWith('https://')).map((l) => [l.label.toLowerCase(), l.url]));
  const e = {
    id: it.id,
    time: it.published_at,
    vendor: it.provider,
    title: T(it.title, it.title_zh || it.title),
    summary: it.summary || it.summary_zh ? T(it.summary || it.summary_zh, it.summary_zh || it.summary) : null,
    url: it.source_url,
    page: links.page || null,
    change: null,
    subject: null,
    phase: null,
    ref: null,
  };
  switch (it.type) {
    case 'new-model':
      return { ...e, type: 'new', change: 'new-model' };
    case 'platform-listing':
      return { ...e, type: 'new', change: 'new' };
    case 'price-change':
    case 'upcoming-price':
      return { ...e, type: 'price', change: direction(m) };
    case 'removed':
    case 'deprecation':
      return { ...e, type: 'retire', change: 'removed' };
    case 'plan-change':
      if (m?.change === 'added') return { ...e, type: 'new', change: 'new' };
      if (m?.change === 'removed') return { ...e, type: 'retire', change: 'removed' };
      return { ...e, type: 'price', change: direction(m) };
    case 'incident-opened':
    case 'incident-resolved': {
      const resolved = it.type === 'incident-resolved';
      if (!resolved && !majorOutage(m)) return null;
      return { ...e, type: 'outage', phase: resolved ? 'resolved' : 'opened', ref: it.id.replace(/incident-(opened|resolved)/, 'incident') };
    }
    case 'event': {
      if (!m?.starts_at || m.state === 'ended') return null;
      let at = m.starts_at;
      if (m.date_only) at = `${m.starts_at.slice(0, 10)}T01:00:00Z`; // 09:00 Beijing time that day
      return { ...e, type: 'live', time: at, url: links.watch || e.url };
    }
  }
  return null;
}

// changes: the site's change list; vendors come from the built sections.
export function buildFeed({ now = Date.now(), changes, data = {}, generatedAt }) {
  const vendors = vendorIndex(data);
  const events = [];
  for (const it of changes?.items || []) {
    const e = fromChange(it);
    if (!e) continue;
    const t = Date.parse(e.time);
    if (!(t > now - KEEP_DAYS * DAY) || t > now + DAY) continue;
    const v = vendors.get(e.vendor);
    e.vendor_name = v ? T(v.name, v.name_zh) : T(e.vendor);
    e.time = new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
    events.push(e);
  }
  events.sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || (a.id < b.id ? -1 : 1));
  const kept = events.slice(0, MAX_EVENTS);
  for (const e of kept) if (!vendors.has(e.vendor)) vendors.set(e.vendor, { id: e.vendor, name: e.vendor_name.en, name_zh: e.vendor_name.zh });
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
    events: kept,
  };
}
