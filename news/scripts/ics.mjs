// iCalendar (RFC 5545) feed of livestreams and events, for calendar apps.
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stamp = (iso) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '');
// Lines longer than 75 octets are folded with CRLF + space.
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) {
      out.push(cur);
      cur = ' ' + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

export function toIcs(events, generatedAt) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AI Almanac//Livestreams and events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:AI Almanac — AI livestreams and events', 'X-PUBLISHED-TTL:PT1H'];
  for (const e of events) {
    L.push('BEGIN:VEVENT', `UID:${e.id}@loop.firmiana.si`, `DTSTAMP:${stamp(generatedAt)}`);
    if (e.date_only) {
      // All-day dates in the organiser's time zone: the UTC start already sits on the local first day.
      const local = (iso, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)).replace(/-/g, '');
      const endDay = new Date(Date.parse(e.ends_at || e.starts_at) + 864e5).toISOString();
      L.push(`DTSTART;VALUE=DATE:${local(e.starts_at, e.timezone)}`, `DTEND;VALUE=DATE:${local(endDay, e.timezone)}`);
    } else {
      L.push(`DTSTART:${stamp(e.starts_at)}`, `DTEND:${stamp(e.ends_at || new Date(Date.parse(e.starts_at) + 2 * 3600e3).toISOString())}`);
    }
    L.push(`SUMMARY:${esc(e.title)}`);
    const desc = [`${e.host}`, e.watch_url ? `Watch: ${e.watch_url}` : null, `Official page: ${e.source_url}`].filter(Boolean).join('\n');
    L.push(`DESCRIPTION:${esc(desc)}`, `URL:${e.watch_url || e.source_url}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
