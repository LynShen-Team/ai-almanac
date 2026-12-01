import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Logo from './Logo.jsx';
import History from './History.jsx';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import { priceValue, priceText, bandText, hostOf } from '../lib/format.js';

export function Price({ row, field, m, cur, lang }) {
  const S = STR[lang];
  const p = priceValue(row, field, cur);
  if (!p) {
    if ((m.unverified || []).includes(field)) return <span className="pending">{S.pending}</span>;
    return <span className="nil">{S.none}</span>;
  }
  return p.conv ? <span className="conv">{priceText(p)}</span> : priceText(p);
}

// offers.json is loaded once, the first time any row is opened.
let offersPromise = null;
function loadOffers(base) {
  if (!offersPromise) offersPromise = fetch(base + 'v1/offers.json').then((r) => r.json()).catch(() => null);
  return offersPromise;
}

function Offers({ m, cur, lang, base }) {
  const S = STR[lang];
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    loadOffers(base).then((d) => live && setData(d || { offers: [], platforms: [] }));
    return () => {
      live = false;
    };
  }, [base]);
  if (!data) return null;
  const keys = new Set([m.key, ...m.aliases.map((a) => `${m.provider}/${a}`)]);
  const list = data.offers.filter((o) => keys.has(o.canonical));
  const names = Object.fromEntries(data.platforms.map((p) => [p.id, lang === 'zh' && p.name_zh ? p.name_zh : p.name]));
  return (
    <div className="offers">
      <p className="dline">
        <span className="k">{S.offersTitle}</span> {list.length ? S.offersNote : S.offersNone}
      </p>
      {list.length ? (
        <div className="dtable">
          <table>
            <thead>
              <tr>
                <th>{S.colPlatform}</th>
                <th className="num">{S.colInput}</th>
                <th className="num">{S.colOutput}</th>
                <th className="num">{S.colCacheRead}</th>
                <th>{S.colSource}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => {
                const r = o.prices[0];
                return (
                  <tr key={o.key}>
                    <td>
                      <span className="oname">
                        <Logo id={o.provider} base={base} size={14} />
                        {names[o.provider] || o.provider}
                      </span>
                      <code className="oid">{o.id}</code>
                    </td>
                    {['input', 'output', 'cache_read'].map((f) => (
                      <td key={f} className="num">
                        {r ? <Price row={r} field={f} m={o} cur={cur} lang={lang} /> : <span className="nil">{S.none}</span>}
                      </td>
                    ))}
                    <td>
                      <a href={(r && r.source) || o.sources.pricing} rel="noopener" target="_blank">{hostOf((r && r.source) || o.sources.pricing)}</a>
                      <span className="ttl">{t(lang, 'checked', { d: o.verified })}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

const DETAIL_FIELDS = ['input', 'output', 'cache_write', 'cache_write_long', 'cache_read', 'cache_storage_per_hour'];

// Every price row of one model, its aliases, sources and checked date. Opens with a short settle.
export function Detail({ m, cur, lang, base }) {
  const S = STR[lang];
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const tween = gsap.fromTo(ref.current, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'all' });
    return () => tween.kill();
  }, []);
  const rows = [...m.prices, ...(m.upcoming || [])];
  return (
    <div className="dwrap" ref={ref}>
      {m.aliases.length ? (
        <p className="dline">
          <span className="k">{S.aliases}</span> {m.aliases.map((a) => <code key={a}>{a}</code>)}
        </p>
      ) : null}
      <div className="dtable">
        <table>
          <thead>
            <tr>
              <th>{S.condition}</th>
              <th className="num">{S.colInput}</th>
              <th className="num">{S.colOutput}</th>
              <th className="num">{S.colCacheWrite}</th>
              <th className="num">{S.cacheWriteLong}</th>
              <th className="num">{S.colCacheRead}</th>
              <th className="num">{S.cacheStorage}</th>
              <th>{S.colSource}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const dates = [r.from && r.from > m.verified ? t(lang, 'fromDate', { d: r.from }) : '', r.until ? t(lang, 'untilDate', { d: r.until }) : ''];
              const cond = [S.tiers[r.tier], r.region, bandText(r.when, lang), ...dates].filter(Boolean).join(' · ');
              const ttl = { cache_write: r.cache_write_ttl, cache_write_long: r.cache_write_long_ttl };
              return (
                <tr key={i}>
                  <td>
                    {cond}
                    {r.note ? <div className="rnote">{r.note}</div> : null}
                  </td>
                  {DETAIL_FIELDS.map((f) => (
                    <td key={f} className="num">
                      <Price row={r} field={f} m={{ unverified: [] }} cur={cur} lang={lang} />
                      {ttl[f] && r[f] !== null ? <span className="ttl">{ttl[f]}</span> : null}
                    </td>
                  ))}
                  <td>
                    <a href={r.source} rel="noopener" target="_blank">{hostOf(r.source)}</a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {base !== undefined ? <History m={m} lang={lang} base={base} /> : null}
      {base !== undefined ? <Offers m={m} cur={cur} lang={lang} base={base} /> : null}
      {m.notes ? <p className="dline">{m.notes}</p> : null}
      {m.unverified.length ? <p className="dline pending">{t(lang, 'unverifiedFields', { f: m.unverified.join(', ') })}</p> : null}
      <p className="meta">
        <a href={m.sources.pricing} rel="noopener" target="_blank">{S.pricing}</a>
        {m.sources.specs ? (
          <>
            {' · '}
            <a href={m.sources.specs} rel="noopener" target="_blank">{S.specs}</a>
          </>
        ) : null}
        {' · '}
        {t(lang, 'checked', { d: m.verified })}
        {' · '}
        <code>{m.key}</code>
      </p>
    </div>
  );
}
