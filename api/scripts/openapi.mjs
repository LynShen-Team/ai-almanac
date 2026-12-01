// OpenAPI 3.1 description of the static API: every file is a GET endpoint; path parameters stand for one file per value.
export function openapi({ endpoints, site, schemaUrl, feeds }) {
  const paths = {};
  for (const e of endpoints) {
    const params = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1],
      in: 'path',
      required: true,
      schema: e.values && m[1] !== 'provider' && m[1] !== 'id' ? { type: 'string', enum: e.values.filter((v) => v !== '…') } : { type: 'string' },
      description: m[1] === 'id' ? 'Model id with characters other than A-Z a-z 0-9 . _ - replaced by _' : m[1] === 'month' ? 'YYYY-MM (UTC)' : undefined,
    }));
    const type = e.type || 'application/json';
    const content = { [type]: e.schema ? { schema: { $ref: schemaUrl(e.schema) } } : { schema: { type: type === 'application/json' ? 'object' : 'string' } } };
    paths['/' + e.path] = {
      get: {
        operationId: e.path.replace(/^api\/v1\//, '').replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/_json$|_ics$/, ''),
        summary: e.en.split('. ')[0].replace(/\.$/, ''),
        description: `${e.en}\n\nUpdated: ${e.updated[0]}.${e.live ? ' Served from the web server, not from the build; may be missing.' : ''}`,
        tags: [e.group],
        ...(params.length ? { parameters: params } : {}),
        responses: { 200: { description: 'OK', content }, ...(params.length || e.live || e.optional ? { 404: { description: 'No such file' } } : {}) },
      },
    };
  }
  paths['/api/v1/feeds/{name}.{format}'] = {
    get: {
      operationId: 'feeds',
      summary: 'Feeds of news items',
      description: `Atom, RSS 2.0 or JSON Feed. Names: ${feeds.map((f) => f.name ?? f[0]).join(', ')}. Chinese text: /api/v1/feeds/zh/{name}.{format}. Per provider (Atom): /api/v1/feeds/provider/{provider}.atom.`,
      tags: ['feeds'],
      parameters: [
        { name: 'name', in: 'path', required: true, schema: { type: 'string', enum: feeds.map((f) => f[0]) } },
        { name: 'format', in: 'path', required: true, schema: { type: 'string', enum: ['atom', 'rss', 'json'] } },
      ],
      responses: { 200: { description: 'OK', content: { 'application/atom+xml': { schema: { type: 'string' } }, 'application/rss+xml': { schema: { type: 'string' } }, 'application/feed+json': { schema: { type: 'object' } } } } },
    },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'AI Almanac open data API',
      version: '1',
      description:
        'Official LLM API prices, subscription plans, API status, change log, news and livestreams, as static files. No key, CORS open, CC BY 4.0. Nothing under v1 changes incompatibly; a breaking change would go to v2.',
      license: { name: 'CC BY 4.0 (data)', url: 'https://creativecommons.org/licenses/by/4.0/' },
    },
    servers: [{ url: site.replace(/\/$/, '') }],
    externalDocs: { url: `${site}api/` },
    tags: [...new Set(endpoints.map((e) => e.group)), 'feeds'].map((name) => ({ name })),
    paths,
  };
}
