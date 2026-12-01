// For search engines and AI readers: a Markdown copy of every page (index.md next to index.html), llms.txt and
// llms-full.txt, extra JSON-LD, robots.txt and a sitemap of everything that was built. Runs last.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { walk, readJson, mainRow, money, num, tokens, isCurrent, cell, day } from './_lib.mjs';
import { SECTIONS, renderLlmsTxt } from '../home.mjs';

const L = {
  en: {
    site: 'AI Almanac',
    updated: 'Updated',
    license: 'Data: CC BY 4.0. Cite as "AI Almanac", with the page URL.',
    prices: 'LLM API prices (official)',
    pricesLede: (n, p) => `Official list prices of ${n} current models from ${p} providers, per 1M tokens, in the currency each provider publishes. Each row names the official page the price was read from and the date it was last checked.`,
    cols: ['Model', 'Input', 'Output', 'Cache read', 'Cache write', 'Context', 'Source', 'Checked'],
    older: 'Older models',
    fx: (fx) => `Prices are as published. Conversions elsewhere on the site use the ECB reference rate of ${fx.date} (1 USD = ${fx.per_usd.CNY} CNY).`,
    plans: 'AI subscription plans',
    plansLede: (n, v) => `${n} consumer AI plans from ${v} vendors: price in the official currency, included models and limits. Each price names its official page and check date.`,
    pcols: ['Plan', 'Monthly', 'Yearly', 'Region', 'Source', 'Checked'],
    models: 'Models',
    limits: 'Limits',
    status: 'LLM API status',
    statusLede: (d) => `Incidents and uptime of LLM APIs over the last ${d} days, read from each provider's official status page only.`,
    scols: ['Provider', 'Uptime', 'Incidents', 'Last 24 h', 'Status page'],
    recent: 'Incidents in the last 14 days',
    ongoing: 'ongoing',
    min: 'min',
    home: 'AI Almanac',
    homeLede: 'Official LLM API prices, consumer AI plans, and API incidents and uptime. Official sources only, open data.',
    data: 'Data',
    page: 'Page',
    md: 'Markdown',
    perM: 'per 1M tokens',
  },
  zh: {
    site: 'AI 年鉴',
    updated: '更新时间',
    license: '数据采用 CC BY 4.0。引用请注明「AI 年鉴」和页面地址。',
    prices: '大模型 API 官方价格',
    pricesLede: (n, p) => `${p} 家厂商 ${n} 个在售模型的官方价格，每百万 token，币种按官网原样。每行注明价格出自哪个官方页面、最后核对日期。`,
    cols: ['模型', '输入', '输出', '缓存读取', '缓存写入', '上下文', '来源', '核对日期'],
    older: '旧模型',
    fx: (fx) => `价格按官网原样记录。站内换算使用欧洲央行 ${fx.date} 参考汇率（1 美元 = ${fx.per_usd.CNY} 人民币）。`,
    plans: 'AI 会员套餐',
    plansLede: (n, v) => `${v} 家厂商 ${n} 个 AI 会员套餐：官方币种价格、可用模型和用量限制。每个价格都注明官方页面和核对日期。`,
    pcols: ['套餐', '月付', '年付', '地区', '来源', '核对日期'],
    models: '模型',
    limits: '限制',
    status: '大模型 API 服务状态',
    statusLede: (d) => `各家大模型 API 最近 ${d} 天的事故和可用率，只取官方状态页。`,
    scols: ['厂商', '可用率', '事故数', '过去 24 小时', '状态页'],
    recent: '最近 14 天的事故',
    ongoing: '进行中',
    min: '分钟',
    home: 'AI 年鉴',
    homeLede: '大模型 API 官方价格、AI 会员套餐、API 故障与可用率。只收官方来源，数据全部开放。',
    data: '数据',
    page: '页面',
    md: 'Markdown',
    perM: '每百万 token',
  },
};

const host = (u) => {
  try {
    return new URL(u).host.replace(/^www\./, '');
  } catch {
    return u;
  }
};
const src = (u) => (u ? `[${host(u)}](${u})` : '');

function priceTable(models, lang) {
  const t = L[lang];
  const lines = [`| ${t.cols.join(' | ')} |`, `|${t.cols.map(() => '---').join('|')}|`];
  for (const m of models) {
    const r = mainRow(m);
    if (!r) continue;
    const c = r.currency;
    lines.push(
      `| ${cell(m.name)} \`${m.id}\` | ${money(r.input, c)} | ${money(r.output, c)} | ${money(r.cache_read, c)} | ${money(r.cache_write, c)} | ${tokens(m.context_window)} | ${src(r.source)} | ${m.verified} |`,
    );
  }
  return lines.join('\n');
}

function pricesMd(d, lang, base) {
  const t = L[lang];
  const current = d.models.filter(isCurrent);
  const out = [
    `# ${t.prices}`,
    '',
    `> ${t.pricesLede(current.length, d.providers.length)}`,
    '',
    `${t.updated}: ${d.generated_at} · ${t.perM}`,
    `${t.data}: ${base}prices/v1/models.json · ${base}prices/v1/models.csv`,
    '',
    t.fx(d.fx),
    '',
  ];
  for (const p of d.providers) {
    const list = d.models.filter((m) => m.provider === p.id);
    if (!list.length) continue;
    const now = list.filter(isCurrent);
    const old = list.filter((m) => !isCurrent(m));
    out.push(`## ${lang === 'zh' && p.name_zh ? p.name_zh : p.name}`, '', `${p.pricing_pages[0]}`, '');
    if (now.length) out.push(priceTable(now, lang), '');
    if (old.length) out.push(`${t.older}: ${old.map((m) => `${m.name} (${money(mainRow(m)?.input, mainRow(m)?.currency)} / ${money(mainRow(m)?.output, mainRow(m)?.currency)}, ${m.status})`).join('; ')}`, '');
  }
  out.push('---', '', t.license, '');
  return out.join('\n');
}

function plansMd(d, lang, base) {
  const t = L[lang];
  const zh = lang === 'zh';
  const out = [`# ${t.plans}`, '', `> ${t.plansLede(d.plans.length, d.vendors.length)}`, '', `${t.updated}: ${d.generated_at}`, `${t.data}: ${base}plans/v1/plans.json · ${base}plans/v1/plans.csv`, ''];
  const byProduct = new Map();
  for (const p of d.plans) {
    const k = p.product;
    if (!byProduct.has(k)) byProduct.set(k, []);
    byProduct.get(k).push(p);
  }
  for (const list of byProduct.values()) {
    const f = list[0];
    out.push(`## ${zh ? f.product_name_zh : f.product_name} (${zh ? f.vendor_name_zh : f.vendor_name})`, '', f.product_url, '');
    out.push(`| ${t.pcols.join(' | ')} |`, `|${t.pcols.map(() => '---').join('|')}|`);
    for (const p of list) {
      for (const r of p.prices) {
        out.push(
          `| ${cell(zh ? p.plan_name_zh : p.plan_name)} | ${r.monthly === null ? '' : money(r.monthly, r.currency)}${r.per_seat ? (zh ? ' /人' : ' /seat') : ''} | ${r.annual === null ? '' : money(r.annual, r.currency)} | ${r.region} | ${src(r.source)} | ${r.verified} |`,
        );
      }
    }
    out.push('');
    for (const p of list) {
      const items = [...(p.models || []).map((x) => x[lang]), ...(p.limits || []).map((x) => x[lang])].filter(Boolean);
      if (items.length) out.push(`- **${cell(zh ? p.plan_name_zh : p.plan_name)}**: ${items.join('; ')}`);
    }
    out.push('');
  }
  out.push('---', '', t.license, '');
  return out.join('\n');
}

function statusMd(d, lang, base) {
  const t = L[lang];
  const pct = (x) => (x === null || x === undefined ? '' : (Math.round(x * 100000) / 1000).toFixed(3) + '%');
  const out = [
    `# ${t.status}`,
    '',
    `> ${t.statusLede(d.window_days)}`,
    '',
    `${t.updated}: ${d.generated_at}`,
    `${t.data}: ${base}status/v1/incidents.json · ${base}status/v1/daily.csv`,
    '',
    `| ${t.scols.join(' | ')} |`,
    `|${t.scols.map(() => '---').join('|')}|`,
  ];
  for (const p of d.providers) {
    const l = p.last_24h || {};
    out.push(
      `| ${cell(p.name)} | ${p.window ? pct(p.window.availability) : ''} | ${p.window?.incidents ?? ''} | ${l.incidents ?? ''}${l.ongoing ? ` (${l.ongoing} ${t.ongoing})` : ''} | ${p.status_page ? src(p.status_page) : ''} |`,
    );
  }
  const since = new Date(Date.parse(d.generated_at) - 14 * 864e5).toISOString();
  const recent = d.incidents.filter((i) => i.started_at >= since).sort((a, b) => b.started_at.localeCompare(a.started_at));
  const names = new Map(d.providers.map((p) => [p.id, p.name]));
  out.push('', `## ${t.recent}`, '');
  for (const i of recent) {
    out.push(
      `- ${i.started_at.replace('T', ' ').slice(0, 16)} UTC · ${cell(names.get(i.provider) || i.provider)} · [${cell(i.title)}](${i.url}) · ${i.ongoing ? t.ongoing : `${Math.round(i.duration_minutes)} ${t.min}`}${i.severity ? ` · ${i.severity}` : ''}`,
    );
  }
  out.push('', '---', '', t.license, '');
  return out.join('\n');
}

function homeMd(data, lang, base) {
  const t = L[lang];
  const zhp = lang === 'zh' ? 'zh/' : '';
  const out = [`# ${t.home}`, '', `> ${t.homeLede}`, ''];
  for (const s of SECTIONS) {
    out.push(`## ${s[lang].name}`, '', s[lang].line, '', `- ${t.page}: ${base}${s.id}/${zhp}`, `- ${t.md}: ${base}${s.id}/${zhp}index.md`);
    for (const [p, kind] of s.data) out.push(`- ${kind}: ${base}${s.id}/${p}`);
    out.push('');
  }
  if (data.prices) out.push(`${t.updated}: ${data.prices.generated_at}`, '');
  out.push(t.license, '');
  return out.join('\n');
}

// Plain text of a page we have no dedicated renderer for (new sections), so every page still has a Markdown copy.
function htmlToMd(html) {
  let h = html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, '')
    .replace(/<header[^>]*class="[^"]*aa-bar[\s\S]*?<\/header>/i, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '');
  const title = h.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';
  h = h.replace(/<head[\s\S]*?<\/head>/i, '');
  h = h
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n\n# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n')
    .replace(/<a [^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|section|tr|ul|ol|table|article|li)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  const body = h
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return (body.startsWith('# ') ? '' : `# ${title}\n\n`) + body + '\n';
}

function productLd(d, base) {
  const items = d.models.filter(isCurrent).flatMap((m) => {
    const r = mainRow(m);
    if (!r || r.input === null) return [];
    const p = d.providers.find((x) => x.id === m.provider);
    const offer = (field, unit) =>
      r[field] === null ? null : { '@type': 'Offer', name: unit, price: r[field], priceCurrency: r.currency, url: r.source, ...(r.until ? { priceValidUntil: r.until } : {}) };
    return [
      {
        '@type': 'Product',
        name: m.name,
        sku: m.key,
        brand: p?.name || m.provider,
        offers: [offer('input', 'Input, per 1M tokens'), offer('output', 'Output, per 1M tokens')].filter(Boolean),
      },
    ];
  });
  return { '@context': 'https://schema.org', '@type': 'ItemList', name: 'LLM API prices per 1M tokens', numberOfItems: items.length, itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item })) };
}

function plansLd(d, base) {
  const items = d.plans.flatMap((p) => {
    const r = p.prices[0];
    if (!r || typeof r.monthly !== 'number') return [];
    return [
      {
        '@type': 'Product',
        name: `${p.product_name} ${p.plan_name}`,
        sku: p.key,
        brand: p.vendor_name,
        offers: { '@type': 'Offer', name: 'Monthly', price: r.monthly, priceCurrency: r.currency, url: r.source },
      },
    ];
  });
  return { '@context': 'https://schema.org', '@type': 'ItemList', name: 'AI subscription plans', numberOfItems: items.length, itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item })) };
}

function catalogLd(base) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DataCatalog',
        name: 'AI Almanac',
        url: base,
        license: 'https://creativecommons.org/licenses/by/4.0/',
        isAccessibleForFree: true,
        dataset: SECTIONS.map((s) => ({ '@type': 'Dataset', name: s.en.name, description: s.en.line, url: `${base}${s.id}/`, distribution: s.data.filter(([p]) => !p.includes('schema')).map(([p, kind]) => ({ '@type': 'DataDownload', encodingFormat: kind.startsWith('CSV') ? 'text/csv' : 'application/json', contentUrl: `${base}${s.id}/${p}` })) })),
      },
    ],
  };
}

const ldTag = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider', 'meta-externalagent'];

export default async function geo({ dist, baseUrl: base }) {
  const data = { prices: readJson(dist, 'prices/v1/models.json'), plans: readJson(dist, 'plans/v1/plans.json'), status: readJson(dist, 'status/v1/incidents.json') };
  const rel = (f) => relative(dist, f).split(sep).join('/');
  const renderers = {
    '': (lang) => homeMd(data, lang, base),
    prices: data.prices && ((lang) => pricesMd(data.prices, lang, base)),
    plans: data.plans && ((lang) => plansMd(data.plans, lang, base)),
    status: data.status && ((lang) => statusMd(data.status, lang, base)),
  };

  const pages = [];
  const mdByPath = {};
  for (const file of walk(dist).filter((f) => f.endsWith('/index.html') || f.endsWith(`${sep}index.html`))) {
    const d = rel(dirname(file));
    const path = d === '' || d === '.' ? '' : d + '/';
    let html = readFileSync(file, 'utf8');
    const noindex = /<meta name="robots" content="[^"]*noindex/i.test(html);
    if (noindex) continue;
    const lang = /^(?:[^/]+\/)?zh\/$/.test(path) || path === 'zh/' ? 'zh' : 'en';
    const section = path.replace(/^zh\//, '').split('/')[0];
    const own = path.replace(/^[^/]+\//, '');
    const isSectionRoot = path === '' || path === 'zh/' || own === '' || own === 'zh/';
    const r = isSectionRoot ? renderers[section === 'zh' ? '' : section] : null;
    const md = r ? r(lang) : htmlToMd(html);
    writeFileSync(join(dirname(file), 'index.md'), md);
    mdByPath[path] = md;
    html = html.replace('</head>', `<link rel="alternate" type="text/markdown" href="index.md" title="Markdown">\n</head>`);
    if (path === '') html = html.replace('</head>', `${ldTag(catalogLd(base))}\n</head>`);
    if ((path === 'prices/' || path === 'prices/zh/') && data.prices) html = html.replace('</head>', `${ldTag(productLd(data.prices, base))}\n</head>`);
    if ((path === 'plans/' || path === 'plans/zh/') && data.plans) html = html.replace('</head>', `${ldTag(plansLd(data.plans, base))}\n</head>`);
    writeFileSync(file, html);
    pages.push(path);
  }

  // llms.txt: the section list from home.mjs plus where the Markdown copies are.
  const extra = [
    '',
    '## For language models',
    '',
    `- Everything in one file: ${base}llms-full.txt`,
    ...pages.filter((p) => !p.includes('zh/')).sort().map((p) => `- ${p ? p.replace(/\/$/, '') : 'home'} (Markdown): ${base}${p}index.md`),
    '- Every number in the Markdown copies carries the official page it came from and the date it was checked.',
    '',
  ];
  let llms = renderLlmsTxt().trimEnd().split('\n');
  const srcLine = llms.findIndex((l) => l.startsWith('Source:'));
  if (srcLine >= 0) llms.splice(srcLine, 0, ...extra.slice(1));
  else llms.push(...extra);
  writeFileSync(join(dist, 'llms.txt'), llms.join('\n') + '\n');

  const full = [
    '# AI Almanac — full text',
    '',
    `> Official LLM API prices, consumer AI plans, and API incidents and uptime. Generated ${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}. Data CC BY 4.0. Source: ${base}`,
    '',
    ...['prices/', 'plans/', 'status/', ...pages.filter((p) => !p.includes('zh/') && p && !['prices/', 'plans/', 'status/'].includes(p)).sort()]
      .filter((p) => mdByPath[p])
      .map((p) => `<!-- ${base}${p} -->\n\n${mdByPath[p].replace(/^# /m, '# ')}`),
  ];
  writeFileSync(join(dist, 'llms-full.txt'), full.join('\n'));

  writeFileSync(
    join(dist, 'robots.txt'),
    ['User-agent: *', 'Allow: /', '', ...AI_BOTS.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', '']), `Sitemap: ${base}sitemap.xml`, ''].join('\n'),
  );

  const today = new Date().toISOString().slice(0, 10);
  const lastmod = (p) => {
    const sec = p.split('/')[0];
    const d = data[sec]?.generated_at;
    return day(d) || today;
  };
  const dataFiles = walk(dist)
    .map(rel)
    .filter((p) => /\/v1\/[^/]+\.(json|csv)$/.test(p) && !p.includes('schema') && !p.startsWith('embed/'));
  const urls = [
    ...pages.flatMap((p) => [p, p + 'index.md']),
    'llms.txt',
    'llms-full.txt',
    ...dataFiles,
  ];
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((p) => `  <url><loc>${base}${p}</loc><lastmod>${lastmod(p)}</lastmod></url>`).join('\n') +
      `\n</urlset>\n`,
  );
  console.log(`geo: ${pages.length} pages with Markdown copies, llms.txt, llms-full.txt, ${urls.length} sitemap URLs`);
}
