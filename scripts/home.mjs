// Home page and the top bar shared by every page of the site.
export const BASE_URL = (process.env.BASE_URL || 'https://lynshen-team.github.io/ai-almanac/').replace(/\/?$/, '/');
export const REPO_URL = 'https://github.com/LynShen-Team/ai-almanac';

export const SECTIONS = [
  {
    id: 'prices',
    liveFx: true,
    en: { name: 'API prices', line: 'Official per-token prices of LLM APIs, with a source link for every price.' },
    zh: { name: 'API 价格', line: '各家大模型 API 的官方价格，每个价格都附官网来源。' },
    data: [['v1/models.json', 'JSON'], ['v1/models.csv', 'CSV'], ['v1/models.schema.json', 'Schema']],
  },
  {
    id: 'plans',
    liveFx: true,
    en: { name: 'AI plans', line: 'Prices, models and usage limits of consumer AI subscriptions.' },
    zh: { name: '会员套餐', line: '各家 AI 会员套餐的价格、可用模型和用量限制。' },
    data: [['v1/plans.json', 'JSON'], ['v1/plans.csv', 'CSV'], ['v1/plans.schema.json', 'Schema']],
  },
  {
    id: 'status',
    liveFx: false,
    en: { name: 'API status', line: 'Incidents and uptime of LLM APIs, from official status pages only.' },
    zh: { name: '服务状态', line: '各家大模型 API 的事故和可用率，只取官方状态页。' },
    data: [['v1/incidents.json', 'JSON'], ['v1/incidents.csv', 'CSV'], ['v1/daily.csv', 'CSV · daily'], ['v1/incidents.schema.json', 'Schema']],
  },
];

const T = {
  en: {
    lang: 'en',
    title: 'AI Almanac — LLM API prices, AI plans and API status',
    brand: 'AI Almanac',
    h1: 'AI Almanac',
    lede: 'Official LLM API prices, consumer AI plans, and API incidents and uptime. Official sources only, all open data.',
    other: '中文',
    now: 'Last 24 hours',
    calm: 'No provider reported an incident in the last 24 hours.',
    hot: (n) => (n === 1 ? '1 provider reported incidents:' : `${n} providers reported incidents:`),
    ongoing: 'ongoing',
    open: 'Open',
    stats: {
      prices: (d) => `${d.providers.length} providers · ${d.models.length} models`,
      plans: (d) => `${d.vendors.length} vendors · ${d.plans.length} plans`,
      status: (d) => `${d.providers.filter((p) => p.status_page).length} status pages · every 30 min`,
    },
    data: 'Data',
    updated: 'Updated',
    license: 'Code MIT · Data CC BY 4.0',
    desc: 'Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Free JSON and CSV.',
  },
  zh: {
    lang: 'zh-CN',
    title: 'AI 年鉴 — 大模型 API 价格、AI 会员套餐和服务状态',
    brand: 'AI 年鉴',
    h1: 'AI 年鉴',
    lede: '大模型 API 官方价格、AI 会员套餐、API 故障与可用率。只收官方来源，数据全部开放。',
    other: 'English',
    now: '过去 24 小时',
    calm: '过去 24 小时，各家官方都没有报告事故。',
    hot: (n) => `${n} 家报告了事故：`,
    ongoing: '进行中',
    open: '打开',
    stats: {
      prices: (d) => `${d.providers.length} 家厂商 · ${d.models.length} 个模型`,
      plans: (d) => `${d.vendors.length} 家厂商 · ${d.plans.length} 个套餐`,
      status: (d) => `${d.providers.filter((p) => p.status_page).length} 个官方状态页 · 每 30 分钟更新`,
    },
    data: '数据',
    updated: '更新于',
    license: '代码 MIT · 数据 CC BY 4.0',
    desc: '大模型 API 官方价格、AI 会员套餐价格和用量、各家 API 的官方故障记录与可用率。可下载 JSON 和 CSV。',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const href = (lang, sectionId) => `${BASE_URL}${sectionId ? sectionId + '/' : ''}${lang === 'zh' ? 'zh/' : ''}`;

// ---------------------------------------------------------------- top bar
export const TOPBAR_CSS = `.aa-bar{--aa-ink:#141414;--aa-dim:#5f6164;--aa-rule:#e4e3de;--aa-bg:#fafaf8;position:relative;z-index:50;background:var(--aa-bg);border-bottom:1px solid var(--aa-rule);font:14px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
@media (prefers-color-scheme:dark){.aa-bar{--aa-ink:#f0f0ee;--aa-dim:#a3a3a0;--aa-rule:#2a2a2a;--aa-bg:#121212}}
.aa-bar__in{max-width:1224px;margin:0 auto;padding:0 clamp(16px,4vw,40px);height:40px;display:flex;align-items:center;gap:22px;overflow-x:auto;scrollbar-width:none}
.aa-bar__in::-webkit-scrollbar{display:none}
.aa-bar a{color:var(--aa-dim);text-decoration:none;white-space:nowrap}.aa-bar a:hover{color:var(--aa-ink)}
.aa-bar a.aa-brand{color:var(--aa-ink);font-weight:650;margin-right:6px}
.aa-bar a[aria-current]{color:var(--aa-ink);font-weight:600}
.aa-bar .aa-sp{flex:1}`;

export function topBar(lang, current) {
  const t = T[lang];
  const links = SECTIONS.map((s) => `<a href="${href(lang, s.id)}"${s.id === current ? ' aria-current="page"' : ''}>${esc(s[lang].name)}</a>`).join('');
  return `<div class="aa-bar"><div class="aa-bar__in"><a class="aa-brand" href="${href(lang, null)}">${esc(t.brand)}</a>${links}<span class="aa-sp"></span><a href="${REPO_URL}">GitHub</a></div></div>`;
}

// ---------------------------------------------------------------- home
const CSS = `:root{--bg:#fafaf8;--ink:#141414;--ink2:#4b4d50;--ink3:#74767a;--rule:#e6e5e0;--hover:#f2f2ee;--link:#0f5257;--s1:#e0b04a;--s2:#d9772b;--s3:#c4382d;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--ink:#f0f0ee;--ink2:#b6b6b2;--ink3:#8c8c88;--rule:#262626;--hover:#1b1b1b;--link:#7cc4ba;--s1:#c99a3a;--s2:#d0702c;--s3:#d0473b;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif}
a{color:var(--link);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin:0 auto;padding:0 clamp(16px,4vw,40px)}
.hero{padding:64px 0 28px}
h1{font-size:clamp(34px,6vw,56px);line-height:1.05;margin:0 0 14px;letter-spacing:-.03em;font-weight:750}
.lede{color:var(--ink2);margin:0;max-width:40em;font-size:17px}
.lang{margin-top:14px;font-size:14px}
h2{font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3);margin:0 0 12px}
section{padding:28px 0 4px}
.now{border-top:1px solid var(--ink);padding:16px 0;display:flex;flex-wrap:wrap;gap:8px 22px;align-items:baseline}
.now p{margin:0;font-weight:600}
.now .p{display:inline-flex;align-items:center;gap:7px;color:var(--ink)}
.dot{width:9px;height:9px;border-radius:50%;display:inline-block;background:var(--ink3)}.dot.minor{background:var(--s1)}.dot.major{background:var(--s2)}.dot.critical{background:var(--s3)}
.live{color:var(--s3);font-size:12px;font-weight:600}
.sec{display:grid;grid-template-columns:minmax(150px,220px) 1fr auto;gap:6px 28px;align-items:center;padding:22px 0;border-bottom:1px solid var(--rule);color:var(--ink)}
.sec:first-child{border-top:1px solid var(--ink)}
.sec:hover{background:var(--hover);text-decoration:none}
.sec b{font-size:22px;letter-spacing:-.01em}
.sec .l{color:var(--ink2)}
.sec .n{color:var(--ink3);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
table{border-collapse:collapse;width:100%;border-top:1px solid var(--ink);font-size:14px}
td{padding:9px 14px 9px 0;border-bottom:1px solid var(--rule);vertical-align:top}
td:first-child{white-space:nowrap;color:var(--ink2);width:1%}
code{font:13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-break:break-all}
footer{margin-top:56px;border-top:1px solid var(--rule);padding:20px 0 40px;color:var(--ink3);font-size:13px}
footer .wrap{display:flex;gap:8px 24px;flex-wrap:wrap}
@media (max-width:700px){.sec{grid-template-columns:1fr}.sec .n{white-space:normal}td:first-child{white-space:normal}}`;

export function renderHome(data, lang) {
  const t = T[lang];
  const url = href(lang, null);
  const st = data.status;
  let now = '';
  if (st) {
    const since = Date.parse(st.generated_at) - 86400000;
    const rank = { critical: 3, major: 2, minor: 1 };
    const hot = new Map();
    for (const i of st.incidents) {
      if (i.severity === 'none') continue;
      if (!(i.ongoing || Date.parse(i.resolved_at) > since)) continue;
      const h = hot.get(i.provider) || { n: 0, sev: 'unknown', live: false };
      h.n++;
      if ((rank[i.severity] || 0) > (rank[h.sev] || 0)) h.sev = i.severity;
      if (i.ongoing) h.live = true;
      hot.set(i.provider, h);
    }
    const names = new Map(st.providers.map((p) => [p.id, p.name]));
    now = hot.size
      ? `<p>${t.hot(hot.size)}</p>` +
        [...hot]
          .map(([id, h]) => `<a class="p" href="${href(lang, 'status')}#${id}"><span class="dot ${h.sev}"></span>${esc(names.get(id))} · ${h.n}${h.live ? ` <span class="live">${t.ongoing}</span>` : ''}</a>`)
          .join('')
      : `<p>${t.calm}</p>`;
    now += ` <a href="${href(lang, 'status')}">${SECTIONS[2][lang].name} →</a>`;
  }
  const secs = SECTIONS.map((s) => {
    const d = data[s.id];
    const n = d ? t.stats[s.id](d) : '';
    return `<a class="sec" href="${href(lang, s.id)}"><b>${esc(s[lang].name)}</b><span class="l">${esc(s[lang].line)}</span><span class="n">${esc(n)}</span></a>`;
  }).join('');
  const rows = SECTIONS.flatMap((s) =>
    s.data.map(([p, kind]) => `<tr><td>${esc(s[lang].name)} · ${esc(kind)}</td><td><a href="${BASE_URL}${s.id}/${p}"><code>${BASE_URL}${s.id}/${p}</code></a></td></tr>`),
  ).join('');
  const updated = st?.generated_at || new Date().toISOString();
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: t.brand,
    url,
    description: t.desc,
    inLanguage: t.lang,
    publisher: { '@type': 'Organization', name: 'LynShen-Team' },
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${BASE_URL}">
<link rel="alternate" hreflang="zh-CN" href="${BASE_URL}zh/">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='1' y='9' width='3' height='6' fill='%23888'/%3E%3Crect x='6.5' y='5' width='3' height='10' fill='%23888'/%3E%3Crect x='12' y='2' width='3' height='13' fill='%23141414'/%3E%3C/svg%3E">
<script type="application/ld+json">${ld}</script>
<style>${TOPBAR_CSS}\n${CSS}</style>
</head>
<body>
${topBar(lang, null)}
<main class="wrap">
<div class="hero"><h1>${esc(t.h1)}</h1><p class="lede">${esc(t.lede)}</p><p class="lang"><a href="${lang === 'zh' ? BASE_URL : BASE_URL + 'zh/'}">${t.other}</a></p></div>
${st ? `<section><h2>${t.now}</h2><div class="now">${now}</div></section>` : ''}
<section><div>${secs}</div></section>
<section><h2>${t.data}</h2><table>${rows}</table></section>
</main>
<footer><div class="wrap"><span>${t.license}</span><a href="${REPO_URL}">GitHub</a><span>${t.updated} ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</span><span>Made by LynShen-Team</span></div></footer>
</body>
</html>
`;
}

// llms.txt at the site root: what is here and where the data is, for language-model readers.
export function renderLlmsTxt() {
  const lines = ['# AI Almanac', '', '> Official LLM API prices, consumer AI subscription plans, and LLM API incidents and uptime from official status pages. Open data (CC BY 4.0).', ''];
  for (const s of SECTIONS) {
    lines.push(`## ${s.en.name}`, '', s.en.line, '', `- Page: ${BASE_URL}${s.id}/ (中文: ${BASE_URL}${s.id}/zh/)`);
    for (const [p, kind] of s.data) lines.push(`- ${kind}: ${BASE_URL}${s.id}/${p}`);
    lines.push('');
  }
  lines.push(`Source: ${REPO_URL}`, '');
  return lines.join('\n');
}
