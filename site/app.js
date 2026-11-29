import { t, renderRows, renderDetail, mainRow, usd } from './shared.js';

const lang = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
const base = lang === 'zh' ? '../' : './';
const $ = (s) => document.querySelector(s);

function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {
    return null;
  }
  return null;
}

// First visit from a Chinese-language browser: offer the Chinese page directly.
if (lang === 'en' && !store('lang') && /^zh\b/i.test(navigator.language || '') && !location.search.includes('lang=en')) {
  location.replace('zh/' + location.search);
}
document.querySelector('.links .lang')?.addEventListener('click', (e) => {
  store('lang', e.currentTarget.dataset.lang);
  e.currentTarget.href = e.currentTarget.getAttribute('href') + location.search;
});

const params = new URLSearchParams(location.search);
const state = {
  q: params.get('q') || '',
  provider: params.get('provider') || '',
  region: params.get('region') || '',
  caps: new Set((params.get('caps') || '').split(',').filter(Boolean)),
  legacy: params.get('legacy') === '1',
  cur: params.get('cur') || store('cur') || 'orig',
  sort: params.get('sort') || '',
  dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
  open: new Set(),
};
if (!['orig', 'USD', 'CNY'].includes(state.cur)) state.cur = 'orig';

let data = null;
let providerRegion = {};

const SORTERS = {
  name: (m) => m.name.toLowerCase(),
  provider: (m) => m.provider,
  input: (m) => usd(mainRow(m), 'input'),
  output: (m) => usd(mainRow(m), 'output'),
  cache_write: (m) => usd(mainRow(m), 'cache_write'),
  cache_read: (m) => usd(mainRow(m), 'cache_read'),
  context: (m) => m.context_window,
  max_output: (m) => m.max_output,
  verified: (m) => m.verified,
};

function matches(m) {
  if (!state.legacy && (m.status === 'legacy' || m.status === 'deprecated')) return false;
  if (state.provider && m.provider !== state.provider) return false;
  if (state.region && providerRegion[m.provider] !== state.region) return false;
  for (const c of state.caps) if (m.capabilities[c] !== true) return false;
  if (state.q) {
    const hay = [m.name, m.id, m.provider, ...m.aliases].join(' ').toLowerCase();
    for (const word of state.q.toLowerCase().split(/\s+/).filter(Boolean)) if (!hay.includes(word)) return false;
  }
  return true;
}

function sorted(list) {
  if (!state.sort || !SORTERS[state.sort]) return list;
  const key = SORTERS[state.sort];
  const sign = state.dir === 'desc' ? -1 : 1;
  return list
    .map((m, i) => [m, key(m), i])
    .sort((a, b) => {
      const av = a[1];
      const bv = b[1];
      if (av === null || av === undefined) return bv === null || bv === undefined ? a[2] - b[2] : 1;
      if (bv === null || bv === undefined) return -1;
      if (av < bv) return -sign;
      if (av > bv) return sign;
      return a[2] - b[2];
    })
    .map(([m]) => m);
}

function syncUrl() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.provider) p.set('provider', state.provider);
  if (state.region) p.set('region', state.region);
  if (state.caps.size) p.set('caps', [...state.caps].join(','));
  if (state.legacy) p.set('legacy', '1');
  if (state.cur !== 'orig') p.set('cur', state.cur);
  if (state.sort) {
    p.set('sort', state.sort);
    if (state.dir === 'desc') p.set('dir', 'desc');
  }
  const qs = p.toString();
  history.replaceState(null, '', qs ? '?' + qs : location.pathname);
}

function render() {
  if (!data) return;
  const list = sorted(data.models.filter(matches));
  $('#rows').innerHTML = renderRows(list, { providers: data.providers, cur: state.cur, lang, open: state.open });
  $('#count').textContent = t(lang, 'shown', { n: list.length, t: data.models.length });
  document.querySelectorAll('thead th[data-sort]').forEach((th) => {
    if (th.dataset.sort === state.sort) th.setAttribute('aria-sort', state.dir === 'desc' ? 'descending' : 'ascending');
    else th.removeAttribute('aria-sort');
  });
  syncUrl();
}

function pressSeg(id, value) {
  document.querySelectorAll(`#${id} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
}

function bind() {
  const q = $('#q');
  q.value = state.q;
  q.addEventListener('input', () => {
    state.q = q.value.trim();
    render();
  });
  const sel = $('#provider');
  sel.value = state.provider;
  sel.addEventListener('change', () => {
    state.provider = sel.value;
    render();
  });
  for (const id of ['region', 'cur']) {
    pressSeg(id, id === 'region' ? state.region : state.cur);
    $('#' + id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (id === 'region') state.region = b.dataset.v;
      else {
        state.cur = b.dataset.v;
        store('cur', state.cur);
      }
      pressSeg(id, b.dataset.v);
      render();
    });
  }
  document.querySelectorAll('.caps input[id^="cap-"]').forEach((box) => {
    box.checked = state.caps.has(box.value);
    box.addEventListener('change', () => {
      if (box.checked) state.caps.add(box.value);
      else state.caps.delete(box.value);
      render();
    });
  });
  const legacy = $('#legacy');
  legacy.checked = state.legacy;
  legacy.addEventListener('change', () => {
    state.legacy = legacy.checked;
    render();
  });
  document.querySelectorAll('thead th[data-sort] button').forEach((b) => {
    b.addEventListener('click', () => {
      const key = b.parentElement.dataset.sort;
      if (state.sort !== key) {
        state.sort = key;
        state.dir = 'asc';
      } else if (state.dir === 'asc') state.dir = 'desc';
      else state.sort = '';
      render();
    });
  });
  const rows = $('#rows');
  const toggle = (tr) => {
    const key = tr.dataset.key;
    const d = tr.nextElementSibling;
    const m = data.models.find((x) => x.key === key);
    if (!m || !d) return;
    if (state.open.has(key)) {
      state.open.delete(key);
      d.hidden = true;
      tr.classList.remove('open');
      tr.setAttribute('aria-expanded', 'false');
    } else {
      state.open.add(key);
      d.firstElementChild.innerHTML = renderDetail(m, data.providers, state.cur, lang);
      d.hidden = false;
      tr.classList.add('open');
      tr.setAttribute('aria-expanded', 'true');
    }
  };
  rows.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tr.m');
    if (tr) toggle(tr);
  });
  rows.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.m')) {
      e.preventDefault();
      toggle(e.target);
    }
  });
}

async function main() {
  bind();
  try {
    const res = await fetch(base + 'v1/models.json', { cache: 'no-cache' });
    data = await res.json();
  } catch {
    return; // the pre-rendered table stays usable
  }
  providerRegion = Object.fromEntries(data.providers.map((p) => [p.id, p.region]));
  const fx = data.fx;
  $('#fx').textContent = t(lang, 'fx', { d: fx.date, r: fx.per_usd.CNY.toFixed(4) });
  render();
}

main();
