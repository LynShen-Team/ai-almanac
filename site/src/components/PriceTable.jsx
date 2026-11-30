import { Fragment, memo, useDeferredValue, useLayoutEffect, useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import { CAPS, PRICE_COLS, mainRow, usd, fmtTokens, bandText, matchesQuery, providerName } from '../lib/format.js';
import { Price, Detail } from './Detail.jsx';
import Logo from './Logo.jsx';

const COL_LABEL = { input: 'colInput', output: 'colOutput', cache_write: 'colCacheWrite', cache_read: 'colCacheRead' };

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

function sortList(list, sort, dir) {
  if (!sort || !SORTERS[sort]) return list;
  const key = SORTERS[sort];
  const sign = dir === 'desc' ? -1 : 1;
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

function Seg({ label, value, options, onChange, className = '' }) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Spec({ value, field, m, S }) {
  if (value) return fmtTokens(value);
  if (m.unverified.includes(field)) return <span className="pending">{S.pending}</span>;
  return <span className="nil">{S.none}</span>;
}

const Row = memo(function Row({ m, lang, base, cur, isOpen, provider, onToggle }) {
  const S = STR[lang];
  const r = mainRow(m);
  const next = (m.upcoming || []).map((u) => u.from).sort()[0];
  const src = r ? r.source : m.sources.pricing;
  return (
    <>
      <tr
        className={`m${isOpen ? ' open' : ''}`}
        data-key={m.key}
        data-flip-id={m.key}
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={(e) => {
          if (!e.target.closest('a')) onToggle(m.key);
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
            e.preventDefault();
            onToggle(m.key);
          }
        }}
      >
        <th scope="row" className="name">
          <span className="name__in">
            <Logo id={m.provider} base={base} size={18} />
            <span className="name__txt">
              <span className="nm">
                {m.name}
                {S.status[m.status] ? <span className={`badge s-${m.status}`}>{S.status[m.status]}</span> : null}
                {next ? <span className="badge s-change">{t(lang, 'changes', { d: next.slice(5) })}</span> : null}
              </span>
              <span className="id" title={r && r.when ? `${m.id} · ${bandText(r.when, lang)}` : m.id}>
                {m.id}
                {r && r.when ? ` · ${bandText(r.when, lang)}` : ''}
              </span>
            </span>
            <svg className="chev" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </th>
        <td className="prov">{provider}</td>
        {PRICE_COLS.map((f) => (
          <td key={f} className="num price">
            <Price row={r} field={f} m={m} cur={cur} lang={lang} />
          </td>
        ))}
        <td className="num"><Spec value={m.context_window} field="context_window" m={m} S={S} /></td>
        <td className="num"><Spec value={m.max_output} field="max_output" m={m} S={S} /></td>
        <td className="feats">
          {CAPS.filter((k) => m.capabilities[k] === true).map((k) => (
            <span key={k} className="feat">{S[k]}</span>
          ))}
        </td>
        <td className="src">
          <a href={src} rel="noopener" target="_blank" title={src}>{S.official}</a>
          <span className="date">{t(lang, 'checked', { d: m.verified.slice(5) })}</span>
        </td>
      </tr>
      <tr className="d" data-flip-id={`${m.key}#d`} hidden={!isOpen}>
        <td colSpan={10}>{isOpen ? <Detail m={m} cur={cur} lang={lang} base={base} /> : null}</td>
      </tr>
    </>
  );
});

export default function PriceTable({ lang, data, base, filters, update, open, setOpen }) {
  const S = STR[lang];
  const body = useRef(null);
  const flip = useRef(null);
  const curFade = useRef(false);
  const q = useDeferredValue(filters.q);
  const region = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, p.region])), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);

  const list = useMemo(() => {
    const f = filters;
    const out = data.models.filter((m) => {
      if (!f.legacy && (m.status === 'legacy' || m.status === 'deprecated')) return false;
      if (f.provider && m.provider !== f.provider) return false;
      if (f.region && region[m.provider] !== f.region) return false;
      for (const c of f.caps) if (m.capabilities[c] !== true) return false;
      return matchesQuery(m, q);
    });
    return sortList(out, f.sort, f.dir);
  }, [data, region, q, filters.legacy, filters.provider, filters.region, filters.caps, filters.sort, filters.dir]); // eslint-disable-line react-hooks/exhaustive-deps

  // Moment: when the order changes, rows on screen slide from their old place to the new one; rows that arrive
  // from far off screen rise in a short way instead, so the table never goes blank mid-move.
  const rowsOf = () => [...body.current.querySelectorAll('tr.m, tr.d:not([hidden])')];
  const setSort = (key) => {
    if (body.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      flip.current = new Map(rowsOf().map((el) => [el.dataset.flipId, el.offsetTop]));
    }
    if (filters.sort !== key) update({ sort: key, dir: 'asc' });
    else if (filters.dir === 'asc') update({ dir: 'desc' });
    else update({ sort: '', dir: 'asc' });
  };
  useLayoutEffect(() => {
    if (!flip.current) return;
    const tops = flip.current;
    flip.current = null;
    const scroller = body.current.closest('.scroller');
    const h = scroller.clientHeight;
    const lo = scroller.scrollTop - 80;
    const hi = scroller.scrollTop + h;
    rowsOf().forEach((el, i) => {
      const y = el.offsetTop;
      if (y < lo || y > hi) return;
      const old = tops.get(el.dataset.flipId);
      const dy = old === undefined ? null : old - y;
      if (dy === 0) return;
      if (dy !== null && Math.abs(dy) < h * 0.9) {
        gsap.fromTo(el, { y: dy }, { y: 0, duration: 0.55, ease: 'power3.inOut', clearProps: 'transform' });
      } else {
        gsap.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', delay: 0.08 + Math.min(i, 12) * 0.025, clearProps: 'transform,opacity' });
      }
    });
  }, [list]);

  // Switching currency settles the price cells in, so the eye sees which numbers changed.
  useLayoutEffect(() => {
    if (!curFade.current) return;
    curFade.current = false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(body.current.querySelectorAll('td.price, .dtable td.num'), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: { amount: 0.18 }, clearProps: 'all' });
  }, [filters.cur]);

  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const th = (key, label, cls = '') => {
    const sorted = filters.sort === key;
    return (
      <th scope="col" className={cls} aria-sort={sorted ? (filters.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
        <button type="button" onClick={() => setSort(key)}>
          {label}
          <svg className="sort" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 2 8 6H2z" fill="currentColor" /></svg>
        </button>
      </th>
    );
  };

  return (
    <section className="prices" id="prices" aria-labelledby="prices-h">
      <div className="wrap prices__wrap">
        <div className="prices__head">
          <h2 id="prices-h">{S.pricesH2}</h2>
          <p className="prices__count" aria-live="polite">{t(lang, 'shown', { n: list.length, t: data.models.length })}</p>
        </div>
        <div className="tools" role="search">
          <div className="tools__field">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <input type="search" placeholder={S.search} aria-label={S.search} autoComplete="off" spellCheck="false" value={filters.q} onChange={(e) => update({ q: e.target.value })} />
          </div>
          <select aria-label={S.colProvider} value={filters.provider} onChange={(e) => update({ provider: e.target.value })}>
            <option value="">{S.allProviders}</option>
            {data.providers.map((p) => (
              <option key={p.id} value={p.id}>{names[p.id]}</option>
            ))}
          </select>
          <Seg label={S.colProvider} value={filters.region} onChange={(v) => update({ region: v })} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
          <div className="chips">
            {CAPS.map((k) => {
              const on = filters.caps.includes(k);
              return (
                <button key={k} type="button" className="chip" aria-pressed={on} onClick={() => update({ caps: on ? filters.caps.filter((c) => c !== k) : [...filters.caps, k] })}>
                  {S[k]}
                </button>
              );
            })}
            <button type="button" className="chip" aria-pressed={filters.legacy} onClick={() => update({ legacy: !filters.legacy })}>
              {S.legacy}
            </button>
          </div>
          <Seg
            className="seg--cur"
            label={S.currency}
            value={filters.cur}
            onChange={(v) => {
              curFade.current = v !== filters.cur;
              update({ cur: v });
            }}
            options={[['orig', S.curOrig], ['USD', 'USD'], ['CNY', 'CNY']]}
          />
        </div>
        <div className="sheet" data-ui>
          <div className="scroller">
            <table>
              <caption className="sr">{`${S.pricesH2}, ${S.perM}`}</caption>
              <thead>
                <tr>
                  {th('name', S.colModel, 'name')}
                  {th('provider', S.colProvider, 'prov')}
                  {PRICE_COLS.map((f) => <Fragment key={f}>{th(f, S[COL_LABEL[f]], 'num')}</Fragment>)}
                  {th('context', S.colContext, 'num')}
                  {th('max_output', S.colMaxOut, 'num')}
                  <th scope="col">{S.colFeatures}</th>
                  {th('verified', S.colSource)}
                </tr>
              </thead>
              <tbody ref={body}>
                {list.length ? (
                  list.map((m) => (
                    <Row key={m.key} m={m} lang={lang} base={base} cur={filters.cur} isOpen={open.has(m.key)} provider={names[m.provider]} onToggle={toggle} />
                  ))
                ) : (
                  <tr className="empty"><td colSpan={10}>{S.empty}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
