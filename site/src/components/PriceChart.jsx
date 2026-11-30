import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName } from '../lib/format.js';
import { flagships, priceOf, money, ticks } from '../lib/metrics.js';
import Logo from './Logo.jsx';

export function Seg({ label, value, options, onChange, className = '' }) {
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

// The first screen's answer: flagship models ranked by price per 1M tokens, drawn to a linear scale from zero.
// Blended = 3 parts input + 1 part output, shown as two segments. Toggling re-ranks the rows (they slide) and
// the bars grow or shrink to their new length.
export default function PriceChart({ lang, data, base, play, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const [metric, setMetric] = useState('blended');
  const [cur, setCur] = useState(lang === 'zh' ? 'CNY' : 'USD');
  const list = useRef(null);
  const before = useRef(null);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const models = useMemo(() => flagships(data.models), [data]);

  const rows = models
    .map((m) => ({ m, p: priceOf(m, metric, cur) }))
    .filter((r) => r.p)
    .sort((x, y) => x.p.v - y.p.v);
  const tk = ticks(Math.max(...rows.map((r) => r.p.v)), 4);
  const top = tk[tk.length - 1];
  const pct = (v) => (v / top) * 100;

  const remember = () => {
    if (!list.current) return;
    const m = new Map();
    list.current.querySelectorAll('.pc__row').forEach((el) => {
      m.set(el.dataset.key, { y: el.offsetTop, w: el.querySelector('.pc__bar').style.width, a: el.querySelector('.pc__a')?.style.flexGrow });
    });
    before.current = m;
  };
  const change = (fn) => (v) => {
    remember();
    fn(v);
  };

  useLayoutEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const els = [...list.current.querySelectorAll('.pc__row')];
    if (!before.current) {
      if (play && !reduce) {
        gsap.fromTo(
          els.map((el) => el.querySelector('.pc__bar')),
          { width: '0%' },
          { width: (i, el) => el.dataset.w, duration: 1.1, ease: 'expo.out', stagger: 0.035, delay: 0.35 },
        );
        gsap.fromTo(els.map((el) => el.querySelector('.pc__val')), { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.035, delay: 0.75 });
      }
      before.current = 'done';
      return;
    }
    if (!(before.current instanceof Map)) return;
    const old = before.current;
    before.current = 'done';
    if (reduce) return;
    els.forEach((el) => {
      const o = old.get(el.dataset.key);
      if (!o) return;
      const bar = el.querySelector('.pc__bar');
      const dy = o.y - el.offsetTop;
      if (dy) gsap.fromTo(el, { y: dy }, { y: 0, duration: 0.7, ease: 'power3.inOut', clearProps: 'transform' });
      gsap.fromTo(bar, { width: o.w }, { width: bar.dataset.w, duration: 0.7, ease: 'power3.inOut' });
    });
  }, [metric, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const anyConv = rows.some((r) => r.p.conv);
  return (
    <figure className="pc card" aria-labelledby={`${id}-t`} data-ui>
      <div className="pc__head">
        <div>
          <h2 className="pc__title" id={`${id}-t`}>{S.chartTitle}</h2>
          <p className="pc__sub">{S[`chartSub_${metric}`]}</p>
        </div>
        <div className="pc__ctl">
          <Seg label={S.metric} value={metric} onChange={change(setMetric)} options={[['blended', S.mBlended], ['input', S.colInput], ['output', S.colOutput]]} />
          <Seg label={S.currency} value={cur} onChange={change(setCur)} options={[['USD', 'USD'], ['CNY', 'CNY']]} />
        </div>
      </div>
      {metric === 'blended' ? (
        <div className="legend" aria-hidden="true">
          <span><i className="sw sw--a" />{S.colInput} × ¾</span>
          <span><i className="sw sw--b" />{S.colOutput} × ¼</span>
        </div>
      ) : null}
      <div className="pc__plot">
        <div className="pc__axis" aria-hidden="true">
          {tk.map((v) => (
            <span key={v} className="pc__tick" style={{ left: `${pct(v)}%` }}>
              <span>{money(v, cur)}</span>
            </span>
          ))}
        </div>
        <ol className="pc__rows" ref={list}>
          {rows.map(({ m, p }) => {
            const w = `${pct(p.v).toFixed(3)}%`;
            return (
              <li key={m.key} className="pc__row" data-key={m.key}>
                <button type="button" className="pc__btn" onClick={() => onReveal(m)} aria-label={`${m.name}, ${names[m.provider]}: ${money(p.v, cur, p.conv)}`}>
                  <span className="pc__lab">
                    <Logo id={m.provider} base={base} size={18} />
                    <span className="pc__name">{m.name}</span>
                  </span>
                  <span className="pc__track">
                    <span className="pc__bar" data-w={w} style={{ width: w }}>
                      {p.a ? <span className={`pc__seg ${metric === 'output' ? 'pc__b' : 'pc__a'}`} style={{ flexGrow: p.a }} /> : null}
                      {p.b ? <span className="pc__seg pc__b" style={{ flexGrow: p.b }} /> : null}
                      <span className="pc__val">{money(p.v, cur, p.conv)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="pc__note">
        {S.chartNote}
        {anyConv ? ` ${S.chartNoteFx}` : ''}
      </figcaption>
    </figure>
  );
}
