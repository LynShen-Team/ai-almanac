import { useEffect, useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { onFirstView } from '../lib/motion.js';
import { STR, t } from '../lib/strings.js';
import { SYMBOL, fmtNum, providerName } from '../lib/format.js';
import Logo from './Logo.jsx';

// The latest official price changes, one row per model and day. A row opens the model in the table, where its
// price history is drawn.
export default function Recent({ lang, data, base, recent = [], onReveal, active = true }) {
  const S = STR[lang];
  const byKey = useMemo(() => new Map(data.models.map((m) => [m.key, m])), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const list = useRef(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!list.current) return undefined;
    const rows = () => list.current.querySelectorAll('.rc__row');
    return onFirstView(
      list.current,
      () => gsap.set(rows(), { opacity: 0, y: 10 }),
      () => gsap.to(rows(), { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05, clearProps: 'all' }),
      { threshold: 0.15 },
    );
  }, [active]);

  if (!recent.length) return <p className="rc__none">{S.rcNone}</p>;
  const money = (v, c) => (SYMBOL[c] || '') + fmtNum(v);
  const cell = (c, f) => {
    const x = c.fields[f];
    if (!x) return <span className="nil">—</span>;
    return (
      <>
        <s>{money(x.before, c.currency)}</s>
        <span className="rc__ar" aria-hidden="true">→</span>
        <b>{money(x.after, c.currency)}</b>
      </>
    );
  };
  return (
    <ol className="rc" ref={list}>
      {recent.map((c) => {
        const m = byKey.get(c.key);
        if (!m) return null;
        const main = c.fields.input || c.fields.output || c.fields.cache_read;
        const up = main.pct > 0;
        const ahead = c.date > today;
        return (
          <li key={`${c.key}|${c.date}`}>
            <button type="button" className="rc__row" onClick={() => onReveal(m)}>
              <span className="rc__when">
                {ahead || c.basis === 'from' ? t(lang, 'rcFrom', { d: c.date }) : t(lang, 'rcRecorded', { d: c.date })}
                {ahead ? <em>{S.histAhead}</em> : null}
              </span>
              <span className="rc__name">
                <Logo id={m.provider} base={base} size={16} />
                <span>
                  {m.name}
                  <span className="rc__maker">{names[m.provider]}</span>
                </span>
              </span>
              <span className="rc__f">
                <span className="rc__k">{S.colInput}</span>
                {cell(c, 'input')}
              </span>
              <span className="rc__f">
                <span className="rc__k">{S.colOutput}</span>
                {cell(c, 'output')}
              </span>
              <span className={`rc__pct ${up ? 'is-up' : 'is-down'}`}>{`${up ? '+' : ''}${main.pct}%`}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
