import { useEffect, useMemo, useRef, useState } from 'react';
import { prepare } from './lib/format.js';
import { STR } from './lib/strings.js';
import Hero from './components/Hero.jsx';
import PriceTable from './components/PriceTable.jsx';
import Compare from './components/Compare.jsx';
import DataSection from './components/DataSection.jsx';
import Calculator from './components/Calculator.jsx';
import Footer from './components/Footer.jsx';

export const DEFAULT_FILTERS = {
  q: '',
  provider: '',
  region: '',
  caps: [],
  legacy: false,
  cur: 'orig',
  sort: '',
  dir: 'asc',
};

function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {
    return null;
  }
  return null;
}

function fromUrl() {
  const p = new URLSearchParams(location.search);
  const cur = p.get('cur') || store('cur') || 'orig';
  return {
    q: p.get('q') || '',
    provider: p.get('provider') || '',
    region: ['intl', 'cn'].includes(p.get('region')) ? p.get('region') : '',
    caps: (p.get('caps') || '').split(',').filter(Boolean),
    legacy: p.get('legacy') === '1',
    cur: ['orig', 'USD', 'CNY'].includes(cur) ? cur : 'orig',
    sort: p.get('sort') || '',
    dir: p.get('dir') === 'desc' ? 'desc' : 'asc',
  };
}

function toUrl(f) {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.provider) p.set('provider', f.provider);
  if (f.region) p.set('region', f.region);
  if (f.caps.length) p.set('caps', f.caps.join(','));
  if (f.legacy) p.set('legacy', '1');
  if (f.cur !== 'orig') p.set('cur', f.cur);
  if (f.sort) {
    p.set('sort', f.sort);
    if (f.dir === 'desc') p.set('dir', 'desc');
  }
  const qs = p.toString();
  history.replaceState(null, '', (qs ? '?' + qs : location.pathname) + location.hash);
}

export default function App({ lang, dataset, base, siteUrl, repoUrl, platform = [], enter = false }) {
  const data = useMemo(() => prepare(dataset), [dataset]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [open, setOpen] = useState(() => new Set());
  const ready = useRef(false);
  const S = STR[lang];

  // URL and stored currency apply after hydration, so the first client render matches the static HTML.
  useEffect(() => {
    const f = fromUrl();
    setFilters(f);
    ready.current = true;
    document.documentElement.dataset.ready = '1';
  }, []);
  useEffect(() => {
    if (!ready.current) return;
    toUrl(filters);
    store('cur', filters.cur);
  }, [filters]);

  const update = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const reveal = (model) => {
    setFilters((f) => ({ ...f, q: model.id, provider: '', region: '', caps: [], legacy: model.status === 'legacy' || model.status === 'deprecated' || f.legacy }));
    setOpen(new Set([model.key]));
    requestAnimationFrame(() => {
      document.querySelector('#prices .scroller')?.scrollTo({ top: 0 });
      document.getElementById('prices')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <>
      <a className="skip" href="#prices">{S.pricesH2}</a>
      <main>
        <Hero lang={lang} data={data} base={base} enter={enter} onFind={update} onReveal={reveal} />
        <Compare lang={lang} data={data} base={base} platform={platform} onReveal={reveal} />
        <PriceTable lang={lang} data={data} base={base} filters={filters} update={update} open={open} setOpen={setOpen} />
        <Calculator lang={lang} data={data} base={base} />
        <DataSection lang={lang} data={data} siteUrl={siteUrl} repoUrl={repoUrl} base={base} />
      </main>
      <Footer lang={lang} data={data} repoUrl={repoUrl} />
    </>
  );
}
