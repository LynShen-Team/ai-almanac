// Pre-render the site pages (English at /, Chinese at /zh/) so the table is readable without JavaScript.
import { writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';
import { STR, t, esc, renderRows, header } from '../site/shared.js';

export const PROVIDER_ORDER = [
  'anthropic', 'openai', 'google', 'xai', 'mistral',
  'deepseek', 'alibaba', 'bytedance', 'zhipu', 'moonshot', 'minimax', 'stepfun',
];

export function providerRank(id) {
  const i = PROVIDER_ORDER.indexOf(id);
  return i === -1 ? PROVIDER_ORDER.length : i;
}

function visibleByDefault(m) {
  return m.status === 'active' || m.status === 'preview';
}

function page({ lang, dataset, siteUrl, repoUrl, models, providers }) {
  const S = STR[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? siteUrl : siteUrl + 'zh/';
  const pName = (p) => (lang === 'zh' && p.name_zh ? p.name_zh : p.name);
  const shown = models.filter(visibleByDefault);
  const tagline = t(lang, 'tagline', { p: providers.length, m: models.length });
  const opts = providers.map((p) => `<option value="${esc(p.id)}">${esc(pName(p))}</option>`).join('');
  const fx = dataset.fx;
  const fxNote = t(lang, 'fx', { d: fx.date, r: fx.per_usd.CNY.toFixed(4) });
  const desc = lang === 'en'
    ? `Official API prices of ${models.length} large language models from ${providers.length} providers (Anthropic, OpenAI, Google, DeepSeek, Qwen and more), per 1M tokens, with source links. Free JSON and CSV.`
    : `${providers.length} 家厂商 ${models.length} 个大模型的官方 API 价格（Anthropic、OpenAI、Google、DeepSeek、通义千问等），每百万 token，附官网来源，可下载 JSON 和 CSV。`;
  const caps = ['tools', 'vision', 'reasoning', 'prompt_caching']
    .map((k) => `<label class="chip"><input type="checkbox" id="cap-${k}" value="${k}"><span>${esc(S[k])}</span></label>`)
    .join('');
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
<link rel="alternate" type="application/json" href="${esc(siteUrl)}v1/models.json" title="models.json">
<meta property="og:title" content="${esc(S.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(url)}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%2317191b'/%3E%3Cpath d='M4 11h8M4 8h8M4 5h5' stroke='%23fff' stroke-width='1.4'/%3E%3C/svg%3E">
<link rel="stylesheet" href="${base}style.css">
<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'LLM API Prices (official)' : '大模型官方 API 价格',
    description: desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: dataset.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: siteUrl + 'v1/models.json' },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: siteUrl + 'v1/models.csv' },
    ],
  }).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top">
  <div class="mast">
    <h1>${esc(S.title)}</h1>
    <p class="tag">${esc(tagline)}</p>
  </div>
  <nav class="links" aria-label="${esc(S.data)}">
    <a href="${base}v1/models.json">JSON</a>
    <a href="${base}v1/models.csv">CSV</a>
    <a href="${base}v1/models.schema.json">Schema</a>
    <a href="${esc(repoUrl)}">GitHub</a>
    <a class="lang" href="${S.otherHref}" hreflang="${lang === 'en' ? 'zh-CN' : 'en'}" data-lang="${lang === 'en' ? 'zh' : 'en'}">${esc(S.other)}</a>
  </nav>
</header>
<div class="bar" role="search">
  <input id="q" type="search" placeholder="${esc(S.search)}" aria-label="${esc(S.search)}" autocomplete="off" spellcheck="false">
  <select id="provider" aria-label="${esc(S.colProvider)}"><option value="">${esc(S.allProviders)}</option>${opts}</select>
  <div class="seg" role="radiogroup" aria-label="${esc(S.region)}" id="region">
    <button type="button" data-v="" aria-pressed="true">${esc(S.regionAll)}</button><button type="button" data-v="intl" aria-pressed="false">${esc(S.regionIntl)}</button><button type="button" data-v="cn" aria-pressed="false">${esc(S.regionCn)}</button>
  </div>
  <div class="caps">${caps}<label class="chip"><input type="checkbox" id="legacy"><span>${esc(S.legacy)}</span></label></div>
  <div class="seg cur" role="radiogroup" aria-label="Currency" id="cur">
    <button type="button" data-v="orig" aria-pressed="true">${esc(S.curOrig)}</button><button type="button" data-v="USD" aria-pressed="false">USD</button><button type="button" data-v="CNY" aria-pressed="false">CNY</button>
  </div>
</div>
<main>
  <div class="sheet">
    <div class="scroller">
      <table id="t">
        <caption class="cap"><span id="count">${esc(t(lang, 'shown', { n: shown.length, t: models.length }))}</span><span class="unit">${esc(S.perM)}</span></caption>
        <thead>${header(lang)}</thead>
        <tbody id="rows">
${renderRows(shown, { providers, cur: 'orig', lang })}
        </tbody>
      </table>
    </div>
  </div>
</main>
<footer class="foot">
  <p id="fx">${esc(fxNote)}</p>
  <p>${esc(S.footnote)} <a href="${esc(repoUrl)}/issues/new?template=price-correction.yml">${esc(S.report)}</a></p>
  <p class="muted">${esc(S.license)} · Made by LynShen-Team</p>
</footer>
<script type="module" src="${base}app.js"></script>
</body>
</html>
`;
}

function llmsTxt({ dataset, siteUrl, repoUrl, providers, models }) {
  const lines = [
    '# LLM API Prices',
    '',
    `> Official API list prices of ${models.length} large language models from ${providers.length} providers, per 1M tokens, in the currency each provider publishes. Every price links to the provider's own page. Data CC BY 4.0.`,
    '',
    `- Dataset (JSON): ${siteUrl}v1/models.json`,
    `- Dataset (CSV): ${siteUrl}v1/models.csv`,
    `- JSON Schema: ${siteUrl}v1/models.schema.json`,
    `- Source and docs: ${repoUrl}`,
    `- Generated: ${dataset.generated_at}`,
    '',
    '## Providers',
    '',
    ...providers.map((p) => `- ${p.name}${p.name_zh && p.name_zh !== p.name ? ` (${p.name_zh})` : ''}: ${p.model_count} models, ${p.pricing_pages[0]}`),
    '',
    '## Notes',
    '',
    '- prices[0] of each model is the main price (standard tier, no region). Other rows are long-context bands, batch or other tiers, and regional prices.',
    '- Chinese providers are recorded in CNY as published. The `converted` fields are display-only conversions at the ECB reference rate given in `fx`.',
    '- Fields that could not be confirmed on an official page are listed in `unverified` and left null.',
    '',
  ];
  return lines.join('\n');
}

export function renderSite({ dataset, dist, siteUrl, repoUrl }) {
  const providers = [...dataset.providers].sort((a, b) => providerRank(a.id) - providerRank(b.id) || a.id.localeCompare(b.id));
  const order = new Map(providers.map((p, i) => [p.id, i]));
  const models = dataset.models
    .map((m, i) => [m, i])
    .sort((a, b) => order.get(a[0].provider) - order.get(b[0].provider) || a[1] - b[1])
    .map(([m]) => m);
  const args = { dataset, siteUrl, repoUrl, providers, models };
  writeFileSync(join(dist, 'index.html'), page({ lang: 'en', ...args }));
  mkdirSync(join(dist, 'zh'), { recursive: true });
  writeFileSync(join(dist, 'zh', 'index.html'), page({ lang: 'zh', ...args }));
  for (const f of ['app.js', 'shared.js', 'style.css']) cpSync(join(ROOT, 'site', f), join(dist, f));
  writeFileSync(join(dist, 'llms.txt'), llmsTxt(args));
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
  const today = dataset.generated_at.slice(0, 10);
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      [siteUrl, siteUrl + 'zh/', siteUrl + 'v1/models.json', siteUrl + 'v1/models.csv']
        .map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`)
        .join('\n') +
      `\n</urlset>\n`,
  );
  writeFileSync(join(dist, '.nojekyll'), '');
}
