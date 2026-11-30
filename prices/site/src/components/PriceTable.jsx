import { memo, useDeferredValue, useLayoutEffect, useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import { CAPS, mainRow, usd, fmtTokens, bandText, matchesQuery, providerName } from '../lib/format.js';
import { priceOf, money } from '../lib/metrics.js';
import { Seg } from './PriceChart.jsx';
import { Price, Detail } from './Detail.jsx';
import Logo from './Logo.jsx';

const SORTERS = {
  name: (m) => m.name.toLowerCase(),
  provider: (m) => m.provider,
  input: (m) => usd(mainRow(m), 'input'),
  output: (m) => usd(mainRow(m), 'output'),
  blended: (m) => priceOf(m, 'blended', 'USD')?.v ?? null,
  context: (m) => m.context_window,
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

function Spec({ value, field, m, S }) {
  if (value) return fmtTokens(value);
  if (m.unverified.includes(field)) return <span className="pending">{S.pending}</span>;
  return <span className="nil">{S.none}</span>;
}

// Blended price in the table's currency: the row's own currency for "Original".
function blendedIn(m, cur) {
  const r = mainRow(m);
  if (!r) return null;
  return priceOf(m, 'blended', cur === 'orig' ? r.currency : cur);
}

const Row = memo(function Row({ m, lang, base, cur, isOpen, provider, max, onToggle }) {
  const S = STR[lang];
  const r = mainRow(m);
  const next = (m.upcoming || []).map((u) => u.from).sort()[0];
  const bl = blendedIn(m, cur);
  const bu = priceOf(m, 'blended', 'USD');
  const w = bu ? Math.max(0.6, (bu.v / max) * 100) : 0;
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
            <Logo id={m.provider} base={base} size={22} />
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
          </span>
        </th>
        <td className="prov">{provider}</td>
        <td className="num price"><Price row={r} field="input" m={m} cur={cur} lang={lang} /></td>
        <td className="num price"><Price row={r} field="output" m={m} cur={cur} lang={lang} /></td>
        <td className="blend">
          {bl ? (
            <span className="blend__in">
              <span className="blend__v price">{money(bl.v, cur === 'orig' ? r.currency : cur, bl.conv)}</span>
              <span className="blend__bar" aria-hidden="true">
                <span style={{ width: `${w}%` }}>
                  <i className="pc__a" style={{ flexGrow: bl.a }} />
                  <i className="pc__b" style={{ flexGrow: bl.b }} />
                </span>
              </span>
            </span>
          ) : (
            <span className="nil">{S.none}</span>
          )}
        </td>
        <td className="num"><Spec value={m.context_window} field="context_window" m={m} S={S} /></td>
        <td className="chevc" aria-hidden="true">
          <svg className="chev" viewBox="0 0 16 16" width="14" height="14"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </td>
      </tr>
      <tr className="d" data-flip-id={`${m.key}#d`} hidden={!isOpen}>
        <td colSpan={7}>{isOpen ? <Detail m={m} cur={cur} lang={lang} base={base} /> : null}</td>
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

  const max = useMemo(() => Math.max(1e-9, ...list.map((m) => priceOf(m, 'blended', 'USD')?.v ?? 0)), [list]);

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
    const h = window.innerHeight;
    const t0 = body.current.getBoundingClientRect().top;
    const lo = -t0 - 80;
    const hi = -t0 + h;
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
    gsap.fromTo(body.current.querySelectorAll('td.price, .blend__v, .dtable td.num'), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: { amount: 0.18 }, clearProps: 'all' });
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
    <section className="sect prices" id="prices" aria-labelledby="prices-h">
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id="prices-h">{S.pricesH2}</h2>
            <p className="sect__sub" aria-live="polite">{t(lang, 'shown', { n: list.length, t: data.models.length })} · {S.perM}</p>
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
        <div className="tools" role="search">
          <label className="tools__field">
            <span className="sr">{S.search}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <input type="search" placeholder={S.search} autoComplete="off" spellCheck="false" value={filters.q} onChange={(e) => update({ q: e.target.value })} />
          </label>
          <Seg label={S.region} value={filters.region} onChange={(v) => update({ region: v })} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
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
          <label className="tools__sel">
            <span className="sr">{S.colProvider}</span>
            <select value={filters.provider} onChange={(e) => update({ provider: e.target.value })}>
              <option value="">{S.allProviders}</option>
              {data.providers.map((p) => (
                <option key={p.id} value={p.id}>{names[p.id]}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="sheet card" data-ui>
          <div className="scroller">
            <table>
              <caption className="sr">{`${S.pricesH2}, ${S.perM}`}</caption>
              <thead>
                <tr>
                  {th('name', S.colModel, 'name')}
                  {th('provider', S.colProvider, 'prov')}
                  {th('input', S.colInput, 'num')}
                  {th('output', S.colOutput, 'num')}
                  {th('blended', S.mBlendedCol, 'blend')}
                  {th('context', S.colContext, 'num')}
                  <th scope="col" className="chevc"><span className="sr">{S.details}</span></th>
                </tr>
              </thead>
              <tbody ref={body}>
                {list.length ? (
                  list.map((m) => (
                    <Row key={m.key} m={m} lang={lang} base={base} cur={filters.cur} isOpen={open.has(m.key)} provider={names[m.provider]} max={max} onToggle={toggle} />
                  ))
                ) : (
                  <tr className="empty"><td colSpan={7}>{S.empty}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
