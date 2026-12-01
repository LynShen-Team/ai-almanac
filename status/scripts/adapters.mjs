// One reader per kind of official status page. Each returns { incidents: [...] } in the shape of
// schema/provider.schema.json (without the `provider` wrapper). Readers throw when a page cannot be read or no
// longer looks the way they expect, so the problem gets reported instead of being skipped.
import { iso } from './lib.mjs';

const UA = 'ai-almanac-status/1.0 (+https://github.com/LynShen-Team/loop)';
const BROWSER_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

export async function get(url, { as = 'json', browser = false, tries = 3 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': browser ? BROWSER_UA : UA, accept: as === 'json' ? 'application/json' : '*/*' },
        signal: AbortSignal.timeout(30000),
        redirect: 'follow',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const text = await res.text();
      if (as !== 'json') return text;
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`not JSON: ${url} (${text.slice(0, 80).replace(/\s+/g, ' ')})`);
      }
    } catch (e) {
      last = e;
      if (/HTTP 4\d\d/.test(e.message) && !/HTTP 429/.test(e.message)) break;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw last;
}

function need(cond, msg) {
  if (!cond) throw new Error(msg);
}

const label = (group, name) => (group ? `${group} · ${name}` : name);
const uniq = (xs) => [...new Set(xs.filter(Boolean))];

// ---------------------------------------------------------------- Atlassian Statuspage (and compatible pages)
const SP_SEVERITY = { none: 'none', minor: 'minor', major: 'major', critical: 'critical' };

function statuspageIncident(host, x, groupOf) {
  const comps = (x.components || []).map((c) => label(groupOf(c), c.name));
  if (!comps.length) {
    for (const u of x.incident_updates || []) for (const c of u.affected_components || []) comps.push(c.name);
  }
  return {
    id: String(x.id),
    title: String(x.name || '').trim(),
    url: `https://${host}/incidents/${x.id}`,
    started_at: iso(Math.min(...[x.started_at, x.created_at, ...(x.incident_updates || []).map((u) => u.display_at || u.created_at)].filter(Boolean).map((t) => Date.parse(t)).filter((t) => !Number.isNaN(t)))),
    resolved_at: iso(x.resolved_at) || (x.status === 'resolved' || x.status === 'postmortem' ? iso(x.updated_at) : null),
    severity: SP_SEVERITY[x.impact] || 'unknown',
    severity_raw: x.impact ?? null,
    components: uniq(comps),
    updated_at: iso(x.updated_at),
  };
}

export async function statuspage(src, { known }) {
  const host = src.host;
  const base = `https://${host}`;
  const summary = await get(`${base}/api/v2/summary.json`);
  need(Array.isArray(summary.components), `${host}: summary.json has no components`);
  const groups = new Map(summary.components.filter((c) => c.group).map((c) => [c.id, c.name]));
  const groupOf = (c) => groups.get(c.group_id) || null;

  const recent = await get(`${base}/api/v2/incidents.json`);
  need(Array.isArray(recent.incidents), `${host}: incidents.json has no incidents array`);
  const isMaint = (x) => x.scheduled_for || x.impact === 'maintenance';
  const out = new Map();
  for (const x of recent.incidents) if (!isMaint(x)) out.set(String(x.id), statuspageIncident(host, x, groupOf));

  // Back-fill: history.json lists about three months of incident codes per page. Fetch the details of codes we
  // have not stored yet, or stored while still open.
  let codes = [];
  try {
    for (const page of [1, 2]) {
      const h = await get(`${base}/history.json?page=${page}`, { tries: 2 });
      for (const m of h.months || []) for (const i of m.incidents || []) codes.push(i.code);
      if (!h.months?.length) break;
    }
  } catch {
    codes = []; // some compatible pages have no history.json; incidents.json alone is used
  }
  let fetched = 0;
  for (const code of uniq(codes)) {
    if (out.has(code)) continue;
    const k = known.get(code);
    if (k && k.resolved_at) continue;
    if (fetched >= 80) break;
    fetched++;
    const x = await get(`${base}/incidents/${code}.json`);
    if (!x.id) x.id = code;
    if (isMaint(x)) continue;
    out.set(String(x.id), statuspageIncident(host, x, groupOf));
  }
  return { incidents: [...out.values()] };
}

// ---------------------------------------------------------------- incident.io status pages (OpenAI)
const IO_SEVERITY = { degraded_performance: 'minor', partial_outage: 'major', full_outage: 'critical' };
const RANK = { none: 0, unknown: 0, minor: 1, major: 2, critical: 3 };
const worst = (a, b) => (RANK[b] > RANK[a] ? b : a);

export async function incidentio(src) {
  const host = src.host;
  const proxy = `https://${host}/proxy/${host}`;
  const page = await get(proxy);
  const s = page.summary;
  need(s && Array.isArray(s.components), `${host}: summary has no components`);
  const names = new Map(s.components.map((c) => [c.id, c.name]));
  const groupOf = new Map();
  for (const it of s.structure?.items || []) {
    if (it.group) for (const c of it.group.components || []) groupOf.set(c.component_id, it.group.name);
  }
  const end = new Date();
  const start = new Date(end.getTime() - 95 * 86400000);
  const d = await get(`${proxy}/component_impacts?start_at=${start.toISOString()}&end_at=${end.toISOString()}`);
  need(Array.isArray(d.component_impacts) && Array.isArray(d.incident_links), `${host}: component_impacts has an unexpected shape`);
  const links = new Map(d.incident_links.map((l) => [l.id, l]));
  const byInc = new Map();
  for (const ci of d.component_impacts) {
    const id = ci.status_page_incident_id;
    if (!byInc.has(id)) byInc.set(id, []);
    byInc.get(id).push(ci);
  }
  const incidents = [];
  for (const [id, impacts] of byInc) {
    let link = links.get(id);
    if (!link) {
      const one = await get(`${proxy}/incidents/${id}`);
      link = { name: one.incident?.name, status: one.incident?.status, published_at: one.incident?.published_at };
    }
    if (link.type === 'maintenance') continue;
    const starts = impacts.map((x) => Date.parse(x.start_at));
    const ends = impacts.map((x) => (x.end_at ? Date.parse(x.end_at) : null));
    const open = link.status !== 'resolved' || ends.some((e) => e === null);
    let sev = 'none';
    let raw = 'degraded_performance';
    for (const x of impacts) {
      const v = IO_SEVERITY[x.status] || 'unknown';
      if (RANK[v] >= RANK[sev]) {
        sev = worst(sev, v);
        raw = x.status;
      }
    }
    incidents.push({
      id,
      title: String(link.name || '').trim(),
      url: `https://${host}/incidents/${id}`,
      started_at: iso(Math.min(...starts)),
      resolved_at: open ? null : iso(Math.max(...ends)),
      severity: sev,
      severity_raw: raw,
      components: uniq(impacts.map((x) => label(groupOf.get(x.component_id), names.get(x.component_id) || x.component_id))),
      updated_at: null,
    });
  }
  return { incidents };
}

// ---------------------------------------------------------------- Flashduty status pages (DeepSeek)
// The page is a Next.js app; its server data (components, 90 days of component impacts, recent changes) is in
// the flight payload embedded in the HTML.
const FD_SEVERITY = { degraded: 'minor', partial_outage: 'major', full_outage: 'critical' };

function flight(html) {
  let s = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) s += JSON.parse(m[1]);
  return s;
}

function jsonAt(s, key, from = 0) {
  const i = s.indexOf(key, from);
  if (i < 0) return null;
  const j = i + key.length;
  let depth = 0;
  let k = j;
  for (; k < s.length; k++) {
    const c = s[k];
    if (c === '"') {
      k++;
      while (k < s.length && s[k] !== '"') k += s[k] === '\\' ? 2 : 1;
      continue;
    }
    if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') {
      depth--;
      if (depth === 0) break;
    }
  }
  return JSON.parse(s.slice(j, k + 1));
}

export async function flashduty(src) {
  const host = src.host;
  const html = await get(`https://${host}/`, { as: 'text', browser: true });
  const s = flight(html);
  need(s.length > 1000, `${host}: no embedded page data found`);
  let comps = null;
  for (let i = s.indexOf('"components":['); i >= 0; i = s.indexOf('"components":[', i + 1)) {
    comps = jsonAt(s, '"components":', i);
    if (Array.isArray(comps) && comps[0]?.component_id) break;
    comps = null;
  }
  const impacts = jsonAt(s, '"component_impacts":');
  need(Array.isArray(comps) && Array.isArray(impacts), `${host}: components or component_impacts not found in page data`);
  const sections = jsonAt(s, '"sections":') || [];
  const secName = new Map(sections.map((x) => [x.section_id, x.name]));
  const compName = new Map(comps.map((c) => [c.component_id, c.name]));
  const secOf = new Map(comps.filter((c) => c.section_id).map((c) => [c.component_id, c.section_id]));
  for (const x of impacts) if (x.section_id) secOf.set(x.component_id, x.section_id);
  const changes = jsonAt(s, '"changes":') || [];
  const byId = new Map(changes.map((c) => [String(c.change_id), c]));
  const titles = new Map();
  for (const m of s.matchAll(/\{"id":(\d+),"type":"(incident|maintenance)","title":("(?:[^"\\]|\\.)*")\}/g)) {
    titles.set(m[1], { type: m[2], title: JSON.parse(m[3]) });
  }
  const groups = new Map();
  for (const x of impacts) {
    const id = String(x.change_id);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(x);
  }
  for (const id of byId.keys()) if (!groups.has(id)) groups.set(id, []);
  const incidents = [];
  for (const [id, list] of groups) {
    const ch = byId.get(id);
    const t = titles.get(id);
    if ((ch?.type || t?.type) === 'maintenance') continue;
    let sev = 'none';
    let raw = null;
    for (const x of list) {
      const v = FD_SEVERITY[x.status] || 'unknown';
      if (raw === null || RANK[v] > RANK[sev]) {
        sev = worst(sev, v);
        raw = x.status;
      }
    }
    for (const u of ch?.updates || []) {
      for (const c of u.component_changes || []) {
        const v = FD_SEVERITY[c.status];
        if (v && RANK[v] > RANK[sev]) {
          sev = v;
          raw = c.status;
        }
      }
    }
    const start = ch?.start_at_seconds ? ch.start_at_seconds * 1000 : Math.min(...list.map((x) => x.start_at_seconds * 1000));
    const open = ch ? ch.status !== 'resolved' : list.some((x) => !x.end_at_seconds);
    const end = ch?.close_at_seconds ? ch.close_at_seconds * 1000 : Math.max(...list.map((x) => (x.end_at_seconds || 0) * 1000));
    const ids = uniq([...list.map((x) => x.component_id), ...(ch?.affected_components || []).map((c) => c.component_id)]);
    const names = ids.map((cid) => label(secName.get(secOf.get(cid)), compName.get(cid) || cid));
    incidents.push({
      id,
      title: String(ch?.title || t?.title || '').trim(),
      url: `https://${host}/incidents/${id}`,
      started_at: iso(start),
      resolved_at: open || !end ? null : iso(end),
      severity: raw === null ? 'unknown' : sev,
      severity_raw: raw,
      components: uniq(names),
      updated_at: null,
    });
  }
  return { incidents };
}

// ---------------------------------------------------------------- Google Cloud status (Vertex AI / Gemini)
const GCP_SEVERITY = { low: 'minor', medium: 'major', high: 'critical' };

export async function gcp(src) {
  const list = await get('https://status.cloud.google.com/incidents.json');
  need(Array.isArray(list), 'status.cloud.google.com: incidents.json is not a list');
  const keep = new RegExp(src.keep, 'i');
  const incidents = [];
  for (const x of list) {
    const products = (x.affected_products || []).map((p) => p.title);
    const ai = products.filter((p) => keep.test(p));
    if (!ai.length) continue;
    incidents.push({
      id: String(x.id),
      title: String(x.external_desc || '').trim(),
      url: `https://status.cloud.google.com/${x.uri || `incidents/${x.id}`}`,
      started_at: iso(x.begin),
      resolved_at: iso(x.end),
      severity: GCP_SEVERITY[x.severity] || 'unknown',
      severity_raw: x.severity ?? null,
      components: uniq(ai),
      updated_at: iso(x.modified),
    });
  }
  return { incidents };
}

// ---------------------------------------------------------------- RSS helpers
function rssItems(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const body = m[1];
    const tag = (t) => {
      const r = body.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`));
      if (!r) return null;
      return r[1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();
    };
    const cats = [...body.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((c) => c[1].trim());
    items.push({ title: decode(tag('title') || ''), link: tag('link'), guid: tag('guid'), description: tag('description') || '', pubDate: tag('pubDate'), categories: cats });
  }
  return items;
}

function decode(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// ---------------------------------------------------------------- xAI (status.x.ai RSS feed)
const XAI_SEVERITY = { info: 'none', degraded: 'minor', degradation: 'minor', disruption: 'major', partial: 'major', 'partial outage': 'major', outage: 'critical', 'major outage': 'critical' };

export async function xai() {
  const xml = await get('https://status.x.ai/feed.xml', { as: 'text', browser: true });
  return parseXai(xml);
}

// Parse the status.x.ai RSS feed. Exported for tests.
export function parseXai(xml) {
  const items = rssItems(xml);
  need(items.length > 0, 'status.x.ai: feed has no items');
  const byGuid = new Map();
  for (const it of items) {
    const id = it.guid || it.link;
    const m = it.title.match(/^\[([^\]]+)\]\s*(.*)$/);
    const comp = m ? m[1] : null;
    const title = m ? m[2] : it.title;
    const desc = decode(it.description);
    const sevRaw = (desc.match(/Severity:\s*([^<]+)/i)?.[1] || it.categories[0] || '').trim().toLowerCase();
    const resolved = desc.match(/Resolved:\s*([^<]+)/i)?.[1];
    const status = (desc.match(/Status:\s*([^<]+)/i)?.[1] || '').trim().toLowerCase();
    if (sevRaw === 'maintenance' || /maintenance/.test(status)) continue;
    const prev = byGuid.get(id);
    if (prev) {
      if (comp) prev.components.push(comp);
      continue;
    }
    byGuid.set(id, {
      id: String(id),
      title: decode(title).trim(),
      url: it.link,
      started_at: iso(it.pubDate),
      resolved_at: status === 'resolved' || resolved ? iso(resolved) || iso(it.pubDate) : null,
      severity: XAI_SEVERITY[sevRaw] || 'unknown',
      severity_raw: sevRaw || null,
      components: comp ? [comp] : [],
      updated_at: null,
    });
  }
  const incidents = [...byGuid.values()].map((x) => ({ ...x, components: uniq(x.components) }));
  return { incidents };
}

// ---------------------------------------------------------------- Volcengine health dashboard RSS
// Each RSS item is one progress note. Notes about the same event share a title (minus the "(已恢复)" suffix);
// the recovery note states the exact window as "北京时间 A 至 B".
export async function volcengine(src) {
  const incidents = [];
  for (const feed of src.feeds) {
    const xml = await get(feed, { as: 'text', browser: true });
    need(/<rss/.test(xml), `${feed}: not an RSS feed`);
    const items = rssItems(xml).map((it) => ({
      ...it,
      base: it.title.replace(/[（(](已恢复|处理中|已解决|恢复中|观察中|进行中)[)）]\s*$/, '').trim(),
      recovered: /[（(](已恢复|已解决)[)）]/.test(it.title),
      at: Date.parse(it.pubDate),
    }));
    items.sort((a, b) => a.at - b.at);
    const events = [];
    for (const it of items) {
      const ev = events.find((e) => e.base === it.base && it.at - e.last < 3 * 86400000);
      if (ev) {
        ev.items.push(it);
        ev.last = it.at;
      } else events.push({ base: it.base, items: [it], last: it.at });
    }
    const bj = (s) => {
      const m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (!m) return null;
      const p = (x) => String(x).padStart(2, '0');
      return Date.parse(`${m[1]}-${p(m[2])}-${p(m[3])}T${p(m[4])}:${m[5]}:${m[6] || '00'}+08:00`);
    };
    for (const ev of events) {
      let start = ev.items[0].at;
      let end = null;
      for (const it of ev.items) {
        const w = decode(it.description).match(/北京时间\s*([\d\-\s:]+?)\s*至\s*([\d\-\s:]+?)\s*[，,]/);
        if (w && bj(w[1]) && bj(w[2])) {
          start = bj(w[1]);
          end = bj(w[2]);
        }
      }
      const recovered = ev.items.some((i) => i.recovered);
      if (recovered && end === null) end = ev.last;
      if (!recovered) end = null;
      const day = new Date(start + 8 * 3600000).toISOString().slice(0, 10);
      const product = feed.split('/').pop();
      incidents.push({
        id: `${product}-${day}-${hash(ev.base)}`,
        title: ev.base,
        url: src.status_page,
        started_at: iso(start),
        resolved_at: iso(end),
        severity: 'unknown',
        severity_raw: null,
        components: [product],
        updated_at: iso(ev.last),
      });
    }
  }
  return { incidents };
}

function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}

// ---------------------------------------------------------------- Alibaba Cloud health dashboard
export async function aliyun(src, { known }) {
  const base = 'https://status.aliyun.com/api/status';
  const list = await get(`${base}/listHistoryEvent?pageNumber=1&currentPage=1&pageSize=50`, { browser: true });
  need(list && Array.isArray(list.data), 'status.aliyun.com: listHistoryEvent has no data array');
  const incidents = [];
  for (const x of list.data) {
    const id = String(x.id);
    let components = known.get(id)?.components || null;
    if (!components || !known.get(id)?.resolved_at) {
      components = [];
      try {
        const d = await get(`${base}/getEventDetail?eventId=${id}`, { browser: true, tries: 2 });
        const items = Array.isArray(d?.data) ? d.data : d?.data ? [d.data] : [];
        for (const it of items) {
          for (const p of it.products || it.productList || []) components.push(typeof p === 'string' ? p : p.productName || p.name || p.title);
        }
      } catch {
        // the detail endpoint is optional; the title still identifies the event
      }
    }
    const title = String(x.title || '').trim();
    incidents.push({
      id,
      title,
      url: `https://status.aliyun.com/#/eventDetail?eventId=${id}`,
      started_at: iso(x.startTime),
      resolved_at: x.endTime ? iso(x.endTime) : null,
      severity: 'unknown',
      severity_raw: title.match(/^\s*\[([^\]]+)\]/)?.[1] || x.eventType || null,
      components: uniq(components),
      updated_at: iso(x.lastUpdateTime),
    });
  }
  return { incidents };
}

export const ADAPTERS = { statuspage, incidentio, flashduty, gcp, xai, volcengine, aliyun };
