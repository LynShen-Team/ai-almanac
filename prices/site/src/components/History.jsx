import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import { SYMBOL, fmtNum } from '../lib/format.js';
import { reduced } from '../lib/motion.js';

// history.json is loaded once, the first time any row is opened.
let historyPromise = null;
export function loadHistory(base) {
  if (!historyPromise) historyPromise = fetch(base + 'v1/history.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return historyPromise;
}

const W = 640;
const H = 170;
const PAD = { l: 8, r: 64, t: 18, b: 26 };
const DAY = 86400000;
const ms = (d) => Date.parse(d + 'T00:00:00Z');
const SERIES = [
  ['input', 'var(--aa-s-a)'],
  ['output', 'var(--aa-s-b)'],
];

// Step chart of the main price: one step per documented change. Dates after today are drawn dashed.
function Chart({ h, lang }) {
  const S = STR[lang];
  const svg = useRef(null);
  const today = new Date().toISOString().slice(0, 10);
  const pts = h.points;
  const x0 = ms(pts[0].date);
  const last = ms(pts[pts.length - 1].date);
  const x1 = Math.max(last, ms(today)) + Math.max(7 * DAY, (Math.max(last, ms(today)) - x0) * 0.12);
  const max = Math.max(...pts.flatMap((p) => SERIES.map(([f]) => p[f] ?? 0))) * 1.18 || 1;
  const X = (d) => PAD.l + ((ms(d) - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
  const Y = (v) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const xEnd = W - PAD.r;
  const xToday = X(today);
  const sym = SYMBOL[h.currency] || '';
  const fmt = (v) => sym + fmtNum(v);

  // Each series splits into the part up to today (solid) and announced steps after it (dashed).
  const paths = SERIES.map(([f, color]) => {
    const seq = pts.filter((p) => p[f] !== null);
    if (!seq.length) return null;
    let past = '';
    let ahead = '';
    seq.forEach((p, i) => {
      const xa = X(p.date);
      const xb = i + 1 < seq.length ? X(seq[i + 1].date) : xEnd;
      const y = Y(p[f]);
      const nextY = i + 1 < seq.length ? Y(seq[i + 1][f]) : null;
      const seg = `M${xa},${y}H${xb}${nextY !== null ? `V${nextY}` : ''}`;
      if (p.date > today) ahead += seg;
      else if (i + 1 < seq.length && seq[i + 1].date > today) {
        past += `M${xa},${y}H${Math.max(xa, Math.min(xb, xToday))}`;
        ahead += `M${Math.max(xa, Math.min(xb, xToday))},${y}H${xb}V${nextY}`;
      } else past += seg;
    });
    const end = seq[seq.length - 1];
    return { f, color, past, ahead, seq, endY: Y(end[f]), endV: end[f] };
  }).filter(Boolean);

  useLayoutEffect(() => {
    if (reduced() || !svg.current) return undefined;
    const lines = svg.current.querySelectorAll('.hist__line');
    const dots = svg.current.querySelectorAll('.hist__dot');
    const tl = gsap.timeline();
    lines.forEach((l) => {
      const n = l.getTotalLength();
      gsap.set(l, { strokeDasharray: n, strokeDashoffset: n });
    });
    tl.to(lines, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.12, clearProps: 'strokeDasharray,strokeDashoffset' })
      .from(dots, { scale: 0, transformOrigin: '50% 50%', duration: 0.35, ease: 'back.out(2)', stagger: 0.04 }, 0.5);
    return () => tl.kill();
  }, [h]);

  return (
    <svg ref={svg} className="hist__svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${S.histTitle}: ${pts.map((p) => `${p.date} ${fmt(p.input)} / ${fmt(p.output)}`).join('; ')}`}>
      <line x1={PAD.l} x2={xEnd} y1={H - PAD.b} y2={H - PAD.b} className="hist__axis" />
      {xToday > PAD.l && xToday < xEnd ? (
        <g className="hist__today">
          <line x1={xToday} x2={xToday} y1={PAD.t - 6} y2={H - PAD.b} />
          <text x={xToday} y={PAD.t - 8} textAnchor="middle">{S.histToday}</text>
        </g>
      ) : null}
      {paths.map((p) => (
        <g key={p.f}>
          {p.past ? <path className="hist__line" d={p.past} stroke={p.color} /> : null}
          {p.ahead ? <path className="hist__line hist__ahead" d={p.ahead} stroke={p.color} /> : null}
          {p.seq.map((q) => (
            <circle key={q.date} className="hist__dot" cx={X(q.date)} cy={Y(q[p.f])} r="3.5" fill={p.color}>
              <title>{`${q.date} · ${fmt(q[p.f])}`}</title>
            </circle>
          ))}
          <text className="hist__end" x={xEnd + 8} y={p.endY + 4} fill={p.color}>{fmt(p.endV)}</text>
        </g>
      ))}
      {pts.map((q, i) => (
        <text key={q.date} className="hist__date" x={X(q.date)} y={H - 8} textAnchor={i === 0 ? 'start' : 'middle'}>
          {q.date}
        </text>
      ))}
    </svg>
  );
}

export default function History({ m, lang, base }) {
  const S = STR[lang];
  const [h, setH] = useState(undefined);
  useEffect(() => {
    let live = true;
    loadHistory(base).then((d) => live && setH(d?.models?.[m.key] || null));
    return () => {
      live = false;
    };
  }, [base, m.key]);
  if (!h) return null;
  if (h.points.length < 2) {
    return (
      <p className="dline">
        <span className="k">{S.histTitle}</span> {t(lang, 'histOnly', { d: h.points[0].date })}
      </p>
    );
  }
  return (
    <div className="hist">
      <p className="dline">
        <span className="k">{S.histTitle}</span>
        <span className="hist__key">
          <i style={{ background: 'var(--aa-s-a)' }} />
          {S.colInput}
          <i style={{ background: 'var(--aa-s-b)' }} />
          {S.colOutput}
        </span>
        <span className="hist__note">{S.histNote}</span>
      </p>
      <div className="hist__frame">
        <Chart h={h} lang={lang} />
      </div>
    </div>
  );
}
