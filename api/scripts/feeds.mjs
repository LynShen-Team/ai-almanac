// Atom 1.0, RSS 2.0 and JSON Feed 1.1 from news items. English feeds use the English text; Chinese feeds
// (feeds/zh/…) use the Chinese text where there is one.
const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const pick = (i, lang) => ({
  title: (lang === 'zh' && i.title_zh) || i.title,
  summary: (lang === 'zh' && i.summary_zh) || i.summary || '',
});
const anchor = (id) => id.replace(/[^A-Za-z0-9_-]/g, '_');
const pageOf = (site, lang, i) => `${site}news/${lang === 'zh' ? 'zh/' : ''}#${anchor(i.id)}`;
const label = (i, lang) => (i.status === 'unconfirmed' ? (lang === 'zh' ? '[待确认] ' : '[unconfirmed] ') : '');
const updatedOf = (items, fallback) => items.reduce((m, i) => (i.published_at > m ? i.published_at : m), items[0]?.published_at || fallback);
const NAME = { en: 'AI Almanac', zh: 'AI 年鉴' };

export function atom({ title, items, lang, path, api, site }) {
  const self = api + path;
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const entries = items
    .map((i) => {
      const t = pick(i, lang);
      const link = i.source_url || pageOf(site, lang, i);
      return `<entry><id>tag:loop.firmiana.si,2026:${x(i.id)}</id><title>${x(label(i, lang) + t.title)}</title><updated>${i.published_at}</updated><published>${i.published_at}</published><link rel="alternate" href="${x(link)}"/><link rel="related" href="${x(pageOf(site, lang, i))}"/>${i.provider ? `<author><name>${x(i.provider)}</name></author>` : `<author><name>${NAME[lang]}</name></author>`}<category term="${x(i.type)}"/>${i.status ? `<category term="${x(i.status)}"/>` : ''}<summary type="text">${x(t.summary)}</summary></entry>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<id>${x(self)}</id><title>${x(`${NAME[lang]} — ${title}`)}</title><updated>${updatedOf(items, now)}</updated>
<link rel="self" type="application/atom+xml" href="${x(self)}"/><link rel="alternate" type="text/html" href="${site}news/${lang === 'zh' ? 'zh/' : ''}"/>
<rights>CC BY 4.0</rights><generator>AI Almanac</generator>
${entries}
</feed>
`;
}

export function rss({ title, items, lang, path, api, site }) {
  const self = api + path;
  const rfc = (iso) => new Date(iso).toUTCString();
  const body = items
    .map((i) => {
      const t = pick(i, lang);
      return `<item><title>${x(label(i, lang) + t.title)}</title><link>${x(i.source_url || pageOf(site, lang, i))}</link><guid isPermaLink="false">${x(i.id)}</guid><pubDate>${rfc(i.published_at)}</pubDate><category>${x(i.type)}</category><description>${x(t.summary)}</description></item>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${x(`${NAME[lang]} — ${title}`)}</title><link>${site}news/${lang === 'zh' ? 'zh/' : ''}</link><description>${x(title)}</description><language>${lang === 'zh' ? 'zh-cn' : 'en'}</language>
<atom:link href="${x(self)}" rel="self" type="application/rss+xml"/><lastBuildDate>${rfc(updatedOf(items, new Date().toISOString()))}</lastBuildDate><ttl>15</ttl>
${body}
</channel></rss>
`;
}

export function jsonFeed({ title, items, lang, path, api, site }) {
  return JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: `${NAME[lang]} — ${title}`,
    home_page_url: `${site}news/${lang === 'zh' ? 'zh/' : ''}`,
    feed_url: api + path,
    language: lang === 'zh' ? 'zh-CN' : 'en',
    items: items.map((i) => {
      const t = pick(i, lang);
      return {
        id: i.id,
        url: i.source_url || pageOf(site, lang, i),
        external_url: pageOf(site, lang, i),
        title: label(i, lang) + t.title,
        content_text: t.summary || t.title,
        date_published: i.published_at,
        tags: [i.type, i.status, i.provider].filter(Boolean),
      };
    }),
  }) + '\n';
}
