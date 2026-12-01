// Build the site: Vite bundles the React app in site/src, then each page (English at /, Chinese at /zh/) is rendered
// to static HTML at build time, table included, so it reads without JavaScript. React takes the page over in the browser.
import { writeFileSync, mkdirSync, cpSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build as viteBuild } from 'vite';
import { ROOT } from './lib.mjs';
import { STR } from '../site/src/lib/strings.js';
import { PROVIDER_ORDER, providerRank, prepare } from '../site/src/lib/format.js';
import { platformBoard, capabilityView } from '../site/src/lib/metrics.js';

export { PROVIDER_ORDER, providerRank };

const SITE = join(ROOT, 'site');
const SSR_OUT = join(ROOT, 'node_modules', '.cache', 'llm-pricebook-ssr');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

async function bundle(dist) {
  const common = {
    root: SITE,
    configFile: false,
    base: './',
    logLevel: 'warn',
    publicDir: false,
    oxc: { jsx: { runtime: 'automatic', importSource: 'react' } },
  };
  await viteBuild({
    ...common,
    build: {
      outDir: dist,
      emptyOutDir: false,
      assetsDir: 'assets',
      manifest: true,
      rollupOptions: { input: join(SITE, 'src', 'main.jsx') },
    },
  });
  const manifestPath = join(dist, '.vite', 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  rmSync(join(dist, '.vite'), { recursive: true, force: true });
  const entry = manifest['src/main.jsx'];
  const fonts = Object.values(manifest)
    .map((x) => x.file)
    .filter((f) => /inter-latin.*\.woff2$/.test(f));

  await viteBuild({
    ...common,
    ssr: { noExternal: ['gsap'] },
    build: { ssr: join(SITE, 'src', 'server.jsx'), outDir: SSR_OUT, emptyOutDir: true },
  });
  const { render } = await import(pathToFileURL(join(SSR_OUT, 'server.js')).href + `?t=${Date.now()}`);
  return { js: entry.file, css: entry.css || [], fonts, render };
}

function page({ lang, dataset, siteUrl, repoUrl, assets, models, providers, platform, recent, capability }) {
  const S = STR[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? siteUrl : siteUrl + 'zh/';
  const desc = lang === 'en'
    ? `Official API prices of ${models.length} large language models from ${providers.length} providers (Anthropic, OpenAI, Google, DeepSeek, Qwen and more), per 1M tokens, with source links. Free JSON and CSV.`
    : `${providers.length} 家厂商 ${models.length} 个大模型的官方 API 价格（Anthropic、OpenAI、Google、DeepSeek、通义千问等），每百万 token，附官网来源，可下载 JSON 和 CSV。`;
  const body = assets.render({ lang, dataset, base, siteUrl, repoUrl, platform, recent, capability });
  const boot = JSON.stringify({ platform, recent, capability }).replace(/</g, '\\u003c');
  const ld = JSON.stringify({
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
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}" data-type="software">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(S.metaTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="page-type" content="software">
<meta name="site-kind" content="software">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="en" href="${esc(siteUrl)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(siteUrl)}zh/">
<link rel="alternate" hreflang="x-default" href="${esc(siteUrl)}">
<link rel="alternate" type="application/json" href="${esc(siteUrl)}v1/models.json" title="models.json">
<meta property="og:title" content="${esc(S.metaTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f4f1ea" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#211f1c" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%23141414'/%3E%3Cpath d='M4 11h8M4 8h8M4 5h5' stroke='%23fff' stroke-width='1.4'/%3E%3C/svg%3E">
${assets.fonts.map((f) => `<link rel="preload" href="${base}${f}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="preload" href="${base}v1/models.json" as="fetch" crossorigin>
${assets.css.map((f) => `<link rel="stylesheet" href="${base}${f}">`).join('\n')}
<script>(function(d){if(window.matchMedia&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('m-enter');window.__mEnter=setTimeout(function(){d.classList.add('m-enter-done','m-enter-late')},900)}})(document.documentElement)</script>
<script type="module" src="${base}${assets.js}"></script>
<script type="application/ld+json">${ld}</script>
<script type="application/json" id="boot">${boot}</script>
</head>
<body>
<div id="app" data-k-hydrate data-lang="${lang}" data-base="${base}" data-site-url="${esc(siteUrl)}" data-repo-url="${esc(repoUrl)}">${body}</div>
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
    `- Price history and recent price changes (JSON): ${siteUrl}v1/history.json`,
    `- Capability rankings (LMArena, LiveBench; matched to these model keys): ${siteUrl}v1/rankings.json`,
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

export async function renderSite({ dataset, offers, rankings, dist, siteUrl, repoUrl, recent = [] }) {
  const { providers, models } = prepare(dataset);
  const platform = platformBoard(models, offers);
  const capability = capabilityView(rankings);
  const assets = await bundle(dist);
  const args = { dataset, siteUrl, repoUrl, providers, models, assets, platform, recent, capability };
  writeFileSync(join(dist, 'index.html'), page({ lang: 'en', ...args }));
  mkdirSync(join(dist, 'zh'), { recursive: true });
  writeFileSync(join(dist, 'zh', 'index.html'), page({ lang: 'zh', ...args }));
  cpSync(join(SITE, 'icons'), join(dist, 'icons'), { recursive: true });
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
