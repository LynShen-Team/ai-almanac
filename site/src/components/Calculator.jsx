import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { STR, t } from '../lib/strings.js';
import { mainRow, priceValue, fmtTokens, fmtMoney, providerName } from '../lib/format.js';
import Logo from './Logo.jsx';

// Popular models shown in the hero calculator; a key that leaves the data is skipped.
const PICKS = [
  'anthropic/claude-sonnet-5-5',
  'openai/gpt-6.2-sol',
  'google/gemini-3.8-flash',
  'xai/grok-4.7',
  'deepseek/deepseek-flash',
  'alibaba/qwen3.7-plus',
  'moonshot/kimi-k3.1-pro',
];
const STOPS = [1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8, 2e8, 5e8, 1e9, 2e9, 5e9, 1e10];

function pickModels(models) {
  const byKey = new Map(models.map((m) => [m.key, m]));
  const chosen = PICKS.map((k) => byKey.get(k)).filter((m) => m && mainRow(m));
  if (chosen.length >= 4) return chosen;
  const seen = new Set(chosen.map((m) => m.provider));
  for (const m of models) {
    if (chosen.length >= 6) break;
    if (m.status === 'active' && mainRow(m) && !seen.has(m.provider)) {
      chosen.push(m);
      seen.add(m.provider);
    }
  }
  return chosen;
}

export default function Calculator({ lang, data, base, play, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const [inIdx, setIn] = useState(8);
  const [outIdx, setOut] = useState(6);
  const list = useRef(null);
  const flip = useRef(null);
  const prev = useRef(null);
  const models = useMemo(() => pickModels(data.models), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);

  const tin = STOPS[inIdx];
  const tout = STOPS[outIdx];
  const rows = models
    .map((m) => {
      const r = mainRow(m);
      const a = priceValue(r, 'input', cur);
      const b = priceValue(r, 'output', cur);
      const cost = ((a ? a.v : 0) * tin + (b ? b.v : 0) * tout) / 1e6;
      return { m, cost, conv: (a && a.conv) || (b && b.conv) };
    })
    .sort((x, y) => x.cost - y.cost);
  const max = Math.max(...rows.map((r) => r.cost)) || 1;
  const scales = Object.fromEntries(rows.map((r) => [r.m.key, Math.max(0.015, r.cost / max)]));

  // Bars grow on the hero entrance; afterwards each change slides the bars to their new length and
  // re-ranked rows to their new place.
  useLayoutEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fills = [...list.current.querySelectorAll('.calc__fill')];
    if (prev.current === null) {
      prev.current = scales;
      if (play && !reduce) {
        gsap.fromTo(fills, { scaleX: 0 }, { scaleX: (i, el) => scales[el.dataset.key], duration: 0.9, ease: 'expo.out', stagger: 0.06, delay: 0.45 });
      }
      return;
    }
    if (!reduce) {
      fills.forEach((el) => {
        const k = el.dataset.key;
        gsap.fromTo(el, { scaleX: prev.current[k] }, { scaleX: scales[k], duration: 0.55, ease: 'power3.out', overwrite: true });
      });
      if (flip.current) Flip.from(flip.current, { duration: 0.55, ease: 'power3.inOut' });
    }
    flip.current = null;
    prev.current = scales;
  }, [inIdx, outIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (setter) => (e) => {
    if (list.current) flip.current = Flip.getState(list.current.querySelectorAll('.calc__row'));
    setter(Number(e.target.value));
  };
  const anyConv = rows.some((r) => r.conv);

  return (
    <div className="calc" role="group" aria-labelledby={`${id}-t`} data-ui>
      <div className="calc__head">
        <p className="calc__title" id={`${id}-t`}>{S.calcTitle}</p>
        <span className="calc__cur">{cur}</span>
      </div>
      <div className="calc__inputs">
        <div className="calc__slider">
          <label className="calc__lab" htmlFor={`${id}-in`}>{S.calcIn}</label>
          <output className="calc__val" htmlFor={`${id}-in`}>{fmtTokens(tin)}</output>
          <input id={`${id}-in`} type="range" min="0" max={STOPS.length - 1} step="1" value={inIdx} onChange={change(setIn)} style={{ '--p': inIdx / (STOPS.length - 1) }} aria-valuetext={fmtTokens(tin)} />
        </div>
        <div className="calc__slider">
          <label className="calc__lab" htmlFor={`${id}-out`}>{S.calcOut}</label>
          <output className="calc__val" htmlFor={`${id}-out`}>{fmtTokens(tout)}</output>
          <input id={`${id}-out`} type="range" min="0" max={STOPS.length - 1} step="1" value={outIdx} onChange={change(setOut)} style={{ '--p': outIdx / (STOPS.length - 1) }} aria-valuetext={fmtTokens(tout)} />
        </div>
      </div>
      <ol className="calc__list" ref={list}>
        {rows.map((r, i) => (
          <li key={r.m.key} className={`calc__row${i === 0 ? ' is-low' : ''}`} data-flip-id={r.m.key}>
            <button type="button" className="calc__btn" onClick={() => onReveal(r.m)} title={r.m.id}>
              <span className="calc__who">
                <Logo id={r.m.provider} base={base} size={16} />
                <span className="calc__name">{r.m.name}</span>
              </span>
              <span className="calc__bar" aria-hidden="true">
                <span className="calc__fill" data-key={r.m.key} style={{ transform: `scaleX(${scales[r.m.key]})` }} />
              </span>
              <span className="calc__cost">
                {r.conv ? '≈' : ''}
                {fmtMoney(r.cost, cur)}
              </span>
              <span className="sr">{names[r.m.provider]}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="calc__note">
        {S.calcNote}
        {anyConv ? ' ' + t(lang, 'calcNoteFx', { d: data.fx.date }) : ''}
      </p>
    </div>
  );
}
