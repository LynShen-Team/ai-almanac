import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName, fmtTokens } from '../lib/format.js';
import { isCurrent, priceOf, money, logScale } from '../lib/metrics.js';
import { reduced, onFirstView } from '../lib/motion.js';
import Logo from './Logo.jsx';

const pow = (lo, hi, base) => {
  const out = [];
  for (let v = lo; v <= hi * 1.0001; v *= base) out.push(v);
  return out;
};

// Beeswarm: marks that would overlap are moved sideways within their column, nearest free place first, so a pile
// at one context size (1M tokens) spreads into a readable swarm. Deterministic; the y position never moves.
// Worked out on a nominal 1000 x 440 plot with 27px marks; the offset is stored as a % of the plot width.
function swarm(points, X, Y) {
  const W = 1000;
  const H = 440;
  const D = 27;
  const placed = [];
  return points.map((p) => {
    const x = (X(p.x) / 100) * W;
    const y = (Y(p.y) / 100) * H;
    let off = 0;
    for (let k = 0; k < 40; k++) {
      off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7;
      const cx = x + off;
      if (!placed.some((q) => (q.x - cx) ** 2 + (q.y - y) ** 2 < D * D)) break;
    }
    placed.push({ x: x + off, y });
    return (off / W) * 100;
  });
}

// Least-squares line through (log10 context, log10 price): price ≈ 10^a · context^b.
export function trend(points) {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += Math.log10(p.x);
    sy += Math.log10(p.y);
  }
  const mx = sx / n;
  const my = sy / n;
  let sxy = 0;
  let sxx = 0;
  for (const p of points) {
    const dx = Math.log10(p.x) - mx;
    sxy += dx * (Math.log10(p.y) - my);
    sxx += dx * dx;
  }
  const b = sxx ? sxy / sxx : 0;
  return { a: my - b * mx, b };
}

// Price against context window, both on log scales, one mark per current model (its maker's logo), with the
// log-log trend line of the models shown drawn to the same scales and the cheaper side of it tinted.
// Motion: the marks settle in and the line draws once when the plot first comes into view; hovering lifts one mark
// and the tooltip glides to it; the region switch sends the other marks back in a left-to-right wave while the
// trend line swings to its new fit.
export default function Scatter({ lang, data, base, onReveal, region = '', active = true }) {
  const S = STR[lang];
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const [hover, setHover] = useState(null);
  const [shown, setShown] = useState(null);
  const [size, setSize] = useState({ w: 1000, h: 440 });
  const plot = useRef(null);
  const tip = useRef(null);
  const svg = useRef(null);
  const line = useRef(null);
  const area = useRef(null);
  const label = useRef(null);
  const firstRegion = useRef(true);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const regionOf = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, p.region])), [data]);

  const pts = useMemo(
    () =>
      data.models
        .filter((m) => isCurrent(m) && m.context_window)
        .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
        .filter((x) => x.p && x.p.v > 0)
        .sort((a, b) => a.m.context_window - b.m.context_window || a.p.v - b.p.v),
    [data, cur],
  );
  const xs = pts.map((x) => x.m.context_window);
  const ys = pts.map((x) => x.p.v);
  const x0 = 2 ** Math.floor(Math.log2(Math.min(...xs)));
  const x1 = 2 ** Math.ceil(Math.log2(Math.max(...xs)));
  const y0 = 10 ** Math.floor(Math.log10(Math.min(...ys)));
  const y1 = 10 ** Math.ceil(Math.log10(Math.max(...ys)));
  const X = logScale(x0, x1, 0, 100);
  const Y = logScale(y0, y1, 100, 0);
  const xt = pow(x0, x1, x1 / x0 > 1024 ? 4 : 2);
  const yt = pow(y0, y1, 10);
  const dx = useMemo(() => swarm(pts.map(({ m, p }) => ({ x: m.context_window, y: p.v })), X, Y), [pts]); // eslint-disable-line react-hooks/exhaustive-deps
  const posOf = (i) => ({ left: X(pts[i].m.context_window) + dx[i], top: Y(pts[i].p.v) });

  const fit = useMemo(
    () => trend(pts.filter(({ m }) => !region || regionOf[m.provider] === region).map(({ m, p }) => ({ x: m.context_window, y: p.v }))),
    [pts, region, regionOf],
  );
  // The line in plot percent: its height at the left and right edges.
  const ends = (f) => (f ? { l: Y(10 ** (f.a + f.b * Math.log10(x0))), r: Y(10 ** (f.a + f.b * Math.log10(x1))) } : { l: 50, r: 50 });
  const e = ends(fit);
  const expected = (ctx) => (fit ? 10 ** (fit.a + fit.b * Math.log10(ctx)) : null);

  // Label sits at the right end of the line, above the marks, turned to the line's angle on screen.
  const labelAt = (g, w = size.w, h = size.h) => {
    const ang = (Math.atan2(((g.r - g.l) / 100) * h, w) * 180) / Math.PI;
    return { left: '100%', top: `${g.r}%`, transform: `translate(-100%, calc(-100% - 5px)) rotate(${ang}deg)` };
  };
  const draw = (g) => {
    line.current?.setAttribute('y1', g.l);
    line.current?.setAttribute('y2', g.r);
    area.current?.setAttribute('points', `0,${g.l} 100,${g.r} 100,100 0,100`);
    if (label.current) Object.assign(label.current.style, labelAt(g));
  };

  useLayoutEffect(() => {
    if (!plot.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([en]) => {
      const { width, height } = en.contentRect;
      if (width && height) setSize({ w: width, h: height });
    });
    ro.observe(plot.current);
    return () => ro.disconnect();
  }, []);

  // Entrance, once: the marks settle in, then the trend line draws from left to right.
  const enterParts = () => {
    const marks = plot.current.querySelectorAll('.sc__pt');
    const tl = gsap.timeline();
    tl.to(marks, { opacity: (i, el) => (el.classList.contains('is-off') ? 0.12 : 1), scale: (i, el) => (el.classList.contains('is-off') ? 0.45 : 1), duration: 0.6, ease: 'back.out(1.4)', stagger: { amount: 0.9 } }, 0);
    tl.fromTo(svg.current, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.5);
    tl.fromTo(plot.current.querySelectorAll('.sc__lab'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'opacity' }, 1.3);
    return tl;
  };
  const arm = () => {
    gsap.set(plot.current.querySelectorAll('.sc__pt'), { opacity: 0, scale: 0.3 });
    gsap.set(svg.current, { clipPath: 'inset(0% 100% 0% 0%)' });
    gsap.set(plot.current.querySelectorAll('.sc__lab'), { opacity: 0 });
  };
  useEffect(() => onFirstView(plot.current, arm, enterParts, { threshold: 0.35 }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Shown again by its tab: play the entrance again.
  const wasActive = useRef(active);
  useLayoutEffect(() => {
    if (active && !wasActive.current && !reduced()) {
      arm();
      const tl = enterParts();
      tl.delay(0.15);
    }
    wasActive.current = active;
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // Region switch: a wave across the plot, left to right, and the trend line swings to the new fit.
  const lastEnds = useRef(e);
  useLayoutEffect(() => {
    const els = [...plot.current.querySelectorAll('.sc__pt')];
    const to = (el) => (el.classList.contains('is-off') ? { scale: 0.45, opacity: 0.12 } : { scale: 1, opacity: 1 });
    const from = lastEnds.current;
    lastEnds.current = e;
    if (firstRegion.current || reduced()) {
      firstRegion.current = false;
      if (reduced()) els.forEach((el) => gsap.set(el, to(el)));
      draw(e);
      return undefined;
    }
    els.forEach((el, i) => {
      const t = to(el);
      gsap.to(el, { ...t, duration: 0.5, ease: t.scale === 1 ? 'back.out(1.6)' : 'power3.out', delay: (i / els.length) * 0.4, overwrite: 'auto' });
    });
    const g = { ...from };
    draw(g);
    const tw = gsap.to(g, { l: e.l, r: e.r, duration: 0.9, ease: 'power3.inOut', delay: 0.1, onUpdate: () => draw(g) });
    return () => tw.kill();
  }, [region]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tooltip glides from mark to mark and fades when the pointer leaves the plot.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el) return;
    if (hover === null) {
      gsap.to(el, { opacity: 0, duration: 0.18, overwrite: 'auto' });
      return;
    }
    const { left, top } = posOf(hover);
    const side = { xPercent: left > 60 ? -100 : 0, x: left > 60 ? -18 : 18, yPercent: -50 };
    if (reduced() || Number(el.style.opacity || 0) < 0.05) gsap.set(el, { left: `${left}%`, top: `${top}%`, ...side });
    gsap.to(el, { left: `${left}%`, top: `${top}%`, ...side, opacity: 1, duration: reduced() ? 0 : 0.28, ease: 'power3.out', overwrite: 'auto' });
  }, [hover]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = (i) => {
    setHover(i);
    setShown(i);
  };
  const h = shown !== null ? pts[shown] : null;
  let vs = null;
  if (h && fit) {
    const r = h.p.v / expected(h.m.context_window) - 1;
    const p = Math.round(Math.abs(r) * 100);
    vs = p < 3 ? S.onTrend : (r < 0 ? S.below : S.above).replace('{p}', p);
  }
  return (
    <div className="sc" data-ui>
      <div className="sc__ylab" aria-hidden="true">{S.scY.replace('{c}', cur)}</div>
      <div className={`sc__plot${hover !== null ? ' is-hover' : ''}`} ref={plot} onMouseLeave={() => setHover(null)}>
        {yt.map((v) => (
          <span key={`y${v}`} className="sc__gy" style={{ top: `${Y(v)}%` }} aria-hidden="true">
            <span>{money(v, cur)}</span>
          </span>
        ))}
        {xt.map((v) => (
          <span key={`x${v}`} className="sc__gx" style={{ left: `${X(v)}%` }} aria-hidden="true">
            <span>{fmtTokens(v)}</span>
          </span>
        ))}
        <svg className="sc__trend" ref={svg} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon ref={area} className="sc__value" points={`0,${e.l} 100,${e.r} 100,100 0,100`} />
          <line ref={line} className="sc__line" x1="0" y1={e.l} x2="100" y2={e.r} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="sc__lab sc__lab--trend" ref={label} style={labelAt(e)} aria-hidden="true">{S.scTrend}</span>
        <span className="sc__lab sc__lab--value" aria-hidden="true">
          <svg viewBox="0 0 12 12" width="11" height="11"><path d="M6 2v8M2.5 6.5 6 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {S.scValue}
        </span>
        {pts.map(({ m, p }, i) => {
          const off = region && regionOf[m.provider] !== region;
          const { left, top } = posOf(i);
          return (
            <button
              key={m.key}
              type="button"
              className={`sc__pt${off ? ' is-off' : ''}${hover === i ? ' is-on' : ''}`}
              style={{ left: `${left}%`, top: `${top}%` }}
              tabIndex={off || !active ? -1 : 0}
              aria-label={`${m.name}, ${names[m.provider]}: ${money(p.v, cur, p.conv)}, ${fmtTokens(m.context_window)}`}
              onMouseEnter={() => enter(i)}
              onFocus={() => enter(i)}
              onBlur={() => setHover(null)}
              onClick={() => onReveal(m)}
            >
              <span className="sc__in">
                <Logo id={m.provider} base={base} size={14} />
              </span>
            </button>
          );
        })}
        <div className="tip" ref={tip} role="status" style={{ opacity: 0 }}>
          {h ? (
            <>
              <strong>{h.m.name}</strong>
              <span className="tip__maker">{names[h.m.provider]}</span>
              <span className="tip__row"><span>{S.mBlended}</span><b>{money(h.p.v, cur, h.p.conv)}</b></span>
              <span className="tip__row"><span>{S.colContext}</span><b>{fmtTokens(h.m.context_window)}</b></span>
              {vs ? <span className="tip__row"><span>{S.vsTrend}</span><b>{vs}</b></span> : null}
            </>
          ) : null}
        </div>
      </div>
      <div className="sc__xlab" aria-hidden="true">{S.scX}</div>
    </div>
  );
}
