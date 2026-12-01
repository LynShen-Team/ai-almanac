import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName } from '../lib/format.js';
import { isCurrent, priceOf, money, logScale, frontier } from '../lib/metrics.js';
import { reduced, onFirstView } from '../lib/motion.js';
import Logo from './Logo.jsx';

const Y_TICKS = [0, 25, 50, 75, 100];
const decades = (lo, hi) => {
  const out = [];
  for (let v = lo; v <= hi * 1.0001; v *= 10) out.push(v);
  return out;
};

// Marks that would overlap are nudged sideways (price axis only, a few pixels), nearest free place first, so two
// models at the same price and score both stay visible. Deterministic; the score never moves.
function spread(pts, W = 1000, H = 440, D = 25) {
  const placed = [];
  return pts.map((p) => {
    const x = (p.left / 100) * W;
    const y = (p.top / 100) * H;
    let off = 0;
    for (let k = 0; k < 30; k++) {
      off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7;
      if (!placed.some((q) => (q.x - x - off) ** 2 + (q.y - y) ** 2 < D * D)) break;
    }
    placed.push({ x: x + off, y });
    return (off / W) * 100;
  });
}

// Names for the best-value models, placed where they cover no mark and no other name: left of the mark first (the
// region above-left of the line is empty by definition), then right, above, below. Positions in plot pixels.
const textW = (t) => [...t].reduce((w, ch) => w + (/[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 12 : 6.7), 0) + 10;
function placeNames(front, marks, w, h, fixed = []) {
  const R = 14;
  const boxes = [...fixed];
  const hits = (b) =>
    marks.reduce((n, m) => n + (m.x + R > b.x && m.x - R < b.x + b.w && m.y + R > b.y && m.y - R < b.y + b.h ? 1 : 0), 0) +
    boxes.reduce((n, o) => n + (o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y ? 2 : 0), 0) +
    (b.x < 0 || b.x + b.w > w || b.y < 0 || b.y + b.h > h ? 3 : 0);
  return front.map((f) => {
    const bw = textW(f.name);
    const bh = 18;
    const c = [
      { x: f.x - 17 - bw, y: f.y - bh / 2 },
      { x: f.x + 17, y: f.y - bh / 2 },
      { x: f.x - bw / 2, y: f.y - 17 - bh },
      { x: f.x - bw - 8, y: f.y - 14 - bh },
      { x: f.x + 8, y: f.y + 14 },
      { x: f.x - bw / 2, y: f.y + 17 },
    ].map((b) => ({ ...b, w: bw, h: bh }));
    let best = c[0];
    let bestN = Infinity;
    for (const b of c) {
      const n = hits(b);
      if (n < bestN) (best = b), (bestN = n);
      if (n === 0) break;
    }
    if (bestN > 0) return null; // no clear place: the tooltip still names it
    boxes.push(best);
    return { key: f.key, name: f.name, x: best.x, y: best.y };
  }).filter(Boolean);
}

// Capability score (a composite from rankings.json) against blended price, price on a log scale, one mark per model
// (its maker's logo). The step line is the Pareto frontier: models that no other model beats on both score and price.
// Motion: the marks settle in and the line draws once when the plot first comes into view; switching the ranking
// glides every mark to its new height while the line redraws; hovering lifts one mark and the tooltip glides to it.
export default function CapScatter({ lang, data, base, capability, metric = 'overall', onReveal, active = true }) {
  const S = STR[lang];
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const [hover, setHover] = useState(null);
  const [shown, setShown] = useState(null);
  const [size, setSize] = useState({ w: 1100, h: 420 });
  const plot = useRef(null);
  const tip = useRef(null);
  const svg = useRef(null);
  const last = useRef(null);
  const byKey = useMemo(() => new Map(data.models.map((m) => [m.key, m])), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const comps = capability?.composites || {};

  // Every model in any ranking, so a mark keeps its place (and its DOM node) when the ranking changes.
  const all = useMemo(() => {
    const keys = new Set();
    for (const c of Object.values(comps)) for (const e of c.entries) keys.add(e.key);
    return [...keys]
      .map((k) => byKey.get(k))
      .filter((m) => m && isCurrent(m))
      .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
      .filter((x) => x.p && x.p.v > 0)
      .sort((a, b) => a.p.v - b.p.v);
  }, [comps, byKey, cur]);
  const prices = all.map((x) => x.p.v);
  const x0 = 10 ** Math.floor(Math.log10(Math.min(...prices)));
  const x1 = 10 ** Math.ceil(Math.log10(Math.max(...prices)));
  const X = logScale(x0, x1, 0, 100);
  const Y = (v) => 100 - v;

  const entry = useMemo(() => new Map((comps[metric]?.entries || []).map((e) => [e.key, e])), [comps, metric]);
  const pts = all.map(({ m, p }) => {
    const e = entry.get(m.key);
    return { m, p, e, left: X(p.v), top: e ? Y(e.score) : 100 };
  });
  const onPts = pts.filter((q) => q.e);
  const offs = spread(onPts);
  const offOf = new Map(onPts.map((q, i) => [q.m.key, offs[i]]));
  const front = frontier(onPts.map((q) => ({ key: q.m.key, price: q.p.v, score: q.e.score })));
  const onFront = new Set(front.map((f) => f.key));

  // The step line in plot percent: right to the next model's price, then up to its score; flat to the right edge.
  const path = front.length
    ? front.reduce((d, f, i) => {
        const x = X(f.price);
        const y = Y(f.score);
        return i === 0 ? `M${x},${y}` : `${d} H${x} V${y}`;
      }, '') + ' H100'
    : '';

  const names2 = placeNames(
    front.map((f) => {
      const q = onPts.find((x) => x.m.key === f.key);
      return { key: f.key, name: q.m.name, x: ((q.left + offOf.get(f.key)) / 100) * size.w, y: (q.top / 100) * size.h };
    }),
    onPts.map((q) => ({ x: ((q.left + offOf.get(q.m.key)) / 100) * size.w, y: (q.top / 100) * size.h })),
    size.w,
    size.h,
    [
      { x: 0, y: 0, w: textW(S.cpBetter) + 34, h: 40 },
      { x: size.w - textW(S.cpFrontier) - 50, y: size.h - 40, w: textW(S.cpFrontier) + 50, h: 40 },
    ],
  );

  useLayoutEffect(() => {
    if (!plot.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([en]) => {
      const { width, height } = en.contentRect;
      if (width && height) setSize({ w: width, h: height });
    });
    ro.observe(plot.current);
    return () => ro.disconnect();
  }, []);

  const enterParts = () => {
    const marks = plot.current.querySelectorAll('.sc__pt:not(.is-off)');
    const tl = gsap.timeline();
    tl.to(marks, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.4)', stagger: { amount: 0.8 } }, 0);
    tl.fromTo(svg.current, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.45);
    tl.fromTo(plot.current.querySelectorAll('.cp__name, .sc__lab'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'opacity' }, 1.2);
    return tl;
  };
  const arm = () => {
    gsap.set(plot.current.querySelectorAll('.sc__pt:not(.is-off)'), { opacity: 0, scale: 0.3 });
    gsap.set(svg.current, { clipPath: 'inset(0% 100% 0% 0%)' });
    gsap.set(plot.current.querySelectorAll('.cp__name, .sc__lab'), { opacity: 0 });
  };
  useEffect(() => onFirstView(plot.current, arm, enterParts, { threshold: 0.35 }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Shown again by its tab: play the entrance again.
  const wasActive = useRef(active);
  useLayoutEffect(() => {
    if (active && !wasActive.current && !reduced()) {
      arm();
      enterParts().delay(0.15);
    }
    wasActive.current = active;
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ranking switch: each mark glides from where it was to its new height; marks that leave or join fade; the
  // frontier redraws from the left.
  useLayoutEffect(() => {
    const els = [...plot.current.querySelectorAll('.sc__pt')];
    const now = Object.fromEntries(els.map((el) => [el.dataset.key, { top: parseFloat(el.style.top), left: parseFloat(el.style.left), off: el.classList.contains('is-off') }]));
    const prev = last.current;
    last.current = now;
    if (!prev || reduced()) {
      els.forEach((el) => gsap.set(el, { opacity: el.classList.contains('is-off') ? 0 : 1, scale: el.classList.contains('is-off') ? 0.4 : 1 }));
      return undefined;
    }
    const tws = els.map((el, i) => {
      const a = prev[el.dataset.key];
      const b = now[el.dataset.key];
      const delay = (i / els.length) * 0.25;
      if (b.off) return gsap.to(el, { opacity: 0, scale: 0.4, duration: 0.35, ease: 'power2.out', delay, overwrite: 'auto' });
      const from = a && !a.off ? { top: `${a.top}%`, left: `${a.left}%`, opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 };
      return gsap.fromTo(el, from, { top: `${b.top}%`, left: `${b.left}%`, opacity: 1, scale: 1, duration: 0.7, ease: 'power3.inOut', delay, overwrite: 'auto' });
    });
    const line = gsap.fromTo(svg.current, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power3.inOut', delay: 0.35, clearProps: 'clipPath' });
    const labs = gsap.fromTo(plot.current.querySelectorAll('.cp__name'), { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.8, clearProps: 'opacity' });
    return () => [...tws, line, labs].forEach((t) => t.kill());
  }, [metric]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tooltip glides from mark to mark and fades when the pointer leaves the plot.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el) return;
    if (hover === null) {
      gsap.to(el, { opacity: 0, duration: 0.18, overwrite: 'auto' });
      return;
    }
    const q = pts.find((x) => x.m.key === hover);
    if (!q || !q.e) return;
    const left = q.left + (offOf.get(q.m.key) || 0);
    const side = { xPercent: left > 60 ? -100 : 0, x: left > 60 ? -18 : 18, yPercent: q.top < 25 ? 0 : q.top > 75 ? -100 : -50 };
    if (reduced() || Number(el.style.opacity || 0) < 0.05) gsap.set(el, { left: `${left}%`, top: `${q.top}%`, ...side });
    gsap.to(el, { left: `${left}%`, top: `${q.top}%`, ...side, opacity: 1, duration: reduced() ? 0 : 0.28, ease: 'power3.out', overwrite: 'auto' });
  }, [hover, metric]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = (k) => {
    setHover(k);
    setShown(k);
  };
  const h = shown ? pts.find((x) => x.m.key === shown && x.e) : null;
  let status = null;
  if (h) {
    if (onFront.has(h.m.key)) status = S.cpOnFront;
    else {
      const better = front.find((f) => f.price <= h.p.v && f.score > h.e.score);
      if (better) status = S.cpBeaten.replace('{m}', byKey.get(better.key).name);
    }
  }
  const metricName = { overall: S.cpOverall, coding: S.cpCoding, reasoning: S.cpReasoning }[metric];
  const c = comps[metric];

  return (
    <div className="sc cp" data-ui>
      <div className="sc__ylab" aria-hidden="true">{S.cpY.replace('{m}', metricName)}</div>
      <div className={`sc__plot${hover !== null ? ' is-hover' : ''}`} ref={plot} onMouseLeave={() => setHover(null)}>
        {Y_TICKS.map((v) => (
          <span key={`y${v}`} className="sc__gy" style={{ top: `${Y(v)}%` }} aria-hidden="true">
            <span>{v}</span>
          </span>
        ))}
        {decades(x0, x1).map((v) => (
          <span key={`x${v}`} className="sc__gx" style={{ left: `${X(v)}%` }} aria-hidden="true">
            <span>{money(v, cur)}</span>
          </span>
        ))}
        <svg className="sc__trend" ref={svg} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="cp__front" d={path} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="sc__lab cp__better" aria-hidden="true">
          <svg viewBox="0 0 12 12" width="11" height="11"><path d="M9.5 9.5 2.5 2.5M2.5 7.5v-5h5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {S.cpBetter}
        </span>
        <span className="sc__lab cp__key" aria-hidden="true">
          <i />
          {S.cpFrontier}
        </span>
        {pts.map(({ m, p, e, left, top }) => {
          const off = !e;
          const l = left + (offOf.get(m.key) || 0);
          const front = !off && onFront.has(m.key);
          return (
            <button
              key={m.key}
              data-key={m.key}
              type="button"
              className={`sc__pt${off ? ' is-off' : ''}${front ? ' is-front' : ''}${hover === m.key ? ' is-on' : ''}`}
              style={{ left: `${l}%`, top: `${top}%` }}
              tabIndex={off || !active ? -1 : 0}
              aria-hidden={off || undefined}
              aria-label={e ? `${m.name}, ${names[m.provider]}: ${S.cpScore} ${e.score.toFixed(1)}, ${money(p.v, cur, p.conv)}${front ? `, ${S.cpOnFront}` : ''}` : undefined}
              onMouseEnter={() => enter(m.key)}
              onFocus={() => enter(m.key)}
              onBlur={() => setHover(null)}
              onClick={() => onReveal(m)}
            >
              <span className="sc__in">
                <Logo id={m.provider} base={base} size={14} />
              </span>
            </button>
          );
        })}
        {names2.map((n) => (
          <span key={n.key} className={`cp__name${hover === n.key ? ' is-on' : ''}`} style={{ left: n.x, top: n.y }} aria-hidden="true">{n.name}</span>
        ))}
        <div className="tip" ref={tip} role="status" style={{ opacity: 0 }}>
          {h ? (
            <>
              <strong>{h.m.name}</strong>
              <span className="tip__maker">{names[h.m.provider]}</span>
              <span className="tip__row"><span>{metricName}</span><b>{h.e.score.toFixed(1)}</b></span>
              {c.inputs.map((i) => (
                <span className="tip__row tip__row--sub" key={i}>
                  <span>{capability.boards[i].title[lang]}</span>
                  <b>#{h.e.parts[i].rank} · {h.e.parts[i].score}</b>
                </span>
              ))}
              <span className="tip__row"><span>{S.cpPrice}</span><b>{money(h.p.v, cur, h.p.conv)}</b></span>
              {status ? <span className="tip__row"><span>{S.cpValue}</span><b>{status}</b></span> : null}
            </>
          ) : null}
        </div>
      </div>
      <div className="sc__xlab" aria-hidden="true">{S.cpX.replace('{c}', cur)}</div>
    </div>
  );
}
