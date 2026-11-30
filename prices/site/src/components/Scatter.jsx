import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName, fmtTokens } from '../lib/format.js';
import { isCurrent, priceOf, money, logScale } from '../lib/metrics.js';
import { Seg } from './PriceChart.jsx';
import Logo from './Logo.jsx';

const pow = (lo, hi, base) => {
  const out = [];
  for (let v = lo; v <= hi * 1.0001; v *= base) out.push(v);
  return out;
};

// Price against context window, both on log scales, one mark per current model (its maker's logo).
// Moment: the first time the plot comes into view the marks settle into place, left to right.
export default function Scatter({ lang, data, base, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const [region, setRegion] = useState('');
  const [hover, setHover] = useState(null);
  const plot = useRef(null);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const regionOf = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, p.region])), [data]);

  const pts = useMemo(
    () =>
      data.models
        .filter((m) => isCurrent(m) && m.context_window)
        .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
        .filter((x) => x.p && x.p.v > 0)
        .sort((a, b) => a.m.context_window - b.m.context_window),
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

  useEffect(() => {
    const el = plot.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined;
    const marks = el.querySelectorAll('.sc__pt');
    let armed = false;
    let tl;
    // Arm just before the plot enters (nothing visible changes), play once it is well in view.
    const arm = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting || armed) return;
        if (e[0].intersectionRatio > 0.05) return arm.disconnect();
        armed = true;
        gsap.set(marks, { opacity: 0, scale: 0.3 });
        arm.disconnect();
      },
      { rootMargin: '0px 0px 25% 0px', threshold: [0, 0.05] },
    );
    const play = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return;
        play.disconnect();
        if (armed) tl = gsap.to(marks, { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.4)', stagger: { amount: 1.1 }, clearProps: 'opacity,transform' });
      },
      { threshold: 0.35 },
    );
    arm.observe(el);
    play.observe(el);
    return () => {
      arm.disconnect();
      play.disconnect();
      tl?.kill();
      gsap.set(marks, { clearProps: 'opacity,transform' });
    };
  }, []);

  const h = hover !== null ? pts[hover] : null;
  return (
    <section className="sect" id="compare" aria-labelledby={`${id}-h`}>
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id={`${id}-h`}>{S.scTitle}</h2>
            <p className="sect__sub">{S.scSub}</p>
          </div>
          <Seg label={S.region} value={region} onChange={setRegion} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
        </div>
        <div className="sc card" data-ui>
          <div className="sc__ylab" aria-hidden="true">{S.scY.replace('{c}', cur)}</div>
          <div className={`sc__plot${hover !== null ? ' is-hover' : ''}`} ref={plot}>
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
            {pts.map(({ m, p }, i) => {
              const off = region && regionOf[m.provider] !== region;
              return (
                <button
                  key={m.key}
                  type="button"
                  className={`sc__pt${off ? ' is-off' : ''}${hover === i ? ' is-on' : ''}`}
                  style={{ left: `${X(m.context_window)}%`, top: `${Y(p.v)}%` }}
                  tabIndex={off ? -1 : 0}
                  aria-label={`${m.name}, ${names[m.provider]}: ${money(p.v, cur, p.conv)}, ${fmtTokens(m.context_window)}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => onReveal(m)}
                >
                  <Logo id={m.provider} base={base} size={14} />
                </button>
              );
            })}
            {h ? (
              <div
                className={`tip${X(h.m.context_window) > 60 ? ' tip--left' : ''}${Y(h.p.v) < 30 ? ' tip--below' : ''}`}
                style={{ left: `${X(h.m.context_window)}%`, top: `${Y(h.p.v)}%` }}
                role="status"
              >
                <strong>{h.m.name}</strong>
                <span className="tip__maker">{names[h.m.provider]}</span>
                <span className="tip__row"><span>{S.mBlended}</span><b>{money(h.p.v, cur, h.p.conv)}</b></span>
                <span className="tip__row"><span>{S.colContext}</span><b>{fmtTokens(h.m.context_window)}</b></span>
              </div>
            ) : null}
          </div>
          <div className="sc__xlab" aria-hidden="true">{S.scX}</div>
        </div>
      </div>
    </section>
  );
}
