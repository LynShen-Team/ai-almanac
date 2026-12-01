// Calendar (iCalendar, RFC 5545) and Atom feed, one per language.
import { SITE_URL } from './lib.mjs';

const vname = (data, id, lang) => {
  const v = data.vendors.find((x) => x.id === id);
  return v ? (lang === 'zh' ? v.name_zh : v.name) : id;
};
export const what = (r) => (r.models.length ? r.models.join(', ') : r.label || '');
const repl = (r) => (r.replacement.length ? r.replacement.join(' / ') : r.replacement_text || '');

// ---------------------------------------------------------------- iCalendar
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lines longer than 75 octets are folded (continuation lines start with a space).
function fold(line) {
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const ymd = (d) => d.replace(/-/g, '');
const nextDay = (d) => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);

export function renderIcs(data, lang) {
  const zh = lang === 'zh';
  const stamp = data.generated_at.replace(/[-:]/g, '');
  const from = new Date(Date.parse(data.today + 'T00:00:00Z') - 180 * 86400000).toISOString().slice(0, 10);
  // One event per vendor and day, listing every model that shuts down then.
  const groups = new Map();
  for (const r of data.records) {
    if (!r.shutdown || r.shutdown < from) continue;
    const k = `${r.vendor}|${r.shutdown}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Almanac//Model deprecations//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(zh ? '模型停用日历 · AI 年鉴' : 'Model deprecations · AI Almanac')}`,
    'X-WR-TIMEZONE:UTC',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
  ];
  for (const [k, rs] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
    const [vendor, date] = k.split('|');
    const name = vname(data, vendor, lang);
    const earliest = rs.every((r) => r.precision === 'earliest');
    const items = rs.map(what);
    const head = items.length > 2 ? (zh ? `${items[0]} 等 ${items.length} 项` : `${items[0]} and ${items.length - 1} more`) : items.join(zh ? '、' : '; ');
    const summary = zh ? `${name} 停用：${head}${earliest ? '（最早）' : ''}` : `${name} shuts down ${head}${earliest ? ' (earliest)' : ''}`;
    const desc = rs.map((r) => `${what(r)}${repl(r) ? ` → ${repl(r)}` : ''}`).join('\n') + `\n\n${zh ? '来源' : 'Source'}: ${rs[0].source}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${vendor}-${date}@loop.firmiana.si`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(date)}`,
      `DTEND;VALUE=DATE:${ymd(nextDay(date))}`,
      `SUMMARY:${icsText(summary)}`,
      `DESCRIPTION:${icsText(desc)}`,
      `URL:${rs[0].source}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- Atom
const xml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export function renderAtom(data, lang) {
  const zh = lang === 'zh';
  const page = SITE_URL + (zh ? 'zh/' : '');
  const self = `${SITE_URL}v1/feed${zh ? '.zh' : ''}.xml`;
  // Newest notices first: the vendor's notice date, or the day the record first appeared here.
  const when = (r) => r.announced || r.first_seen || r.checked_at || data.today;
  const entries = data.records
    .filter((r) => r.status !== 'past' || r.days_left >= -30)
    .sort((a, b) => when(b).localeCompare(when(a)) || a.id.localeCompare(b.id))
    .slice(0, 100);
  const updated = entries.length ? when(entries[0]) + 'T00:00:00Z' : data.generated_at;
  const items = entries.map((r) => {
    const name = vname(data, r.vendor, lang);
    const date = r.shutdown ? (r.precision === 'earliest' ? (zh ? `最早 ${r.shutdown}` : `not before ${r.shutdown}`) : r.shutdown) : zh ? '日期待定' : 'date to be announced';
    const title = zh ? `${name} 停用 ${what(r)}：${date}` : `${name} retires ${what(r)}: ${date}`;
    const body = [
      zh ? `停用日期：${date}` : `Shutdown: ${date}`,
      repl(r) ? (zh ? `建议改用：${repl(r)}` : `Recommended replacement: ${repl(r)}`) : null,
      r.note,
    ]
      .filter(Boolean)
      .join('\n');
    return `<entry><id>tag:loop.firmiana.si,2026:deprecations/${xml(r.id)}</id><title>${xml(title)}</title><updated>${when(r)}T00:00:00Z</updated><link href="${xml(r.source)}"/><summary type="text">${xml(body)}</summary></entry>`;
  });
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${zh ? 'zh-CN' : 'en'}">
<id>${xml(self)}</id>
<title>${xml(zh ? '模型停用日历 · AI 年鉴' : 'Model deprecations · AI Almanac')}</title>
<subtitle>${xml(zh ? '各家官方公布的大模型停用和下线时间' : 'LLM model shutdown dates from official vendor pages')}</subtitle>
<link rel="self" href="${xml(self)}"/>
<link rel="alternate" href="${xml(page)}"/>
<updated>${updated}</updated>
<author><name>AI Almanac</name></author>
<rights>CC BY 4.0</rights>
${items.join('\n')}
</feed>
`;
}
