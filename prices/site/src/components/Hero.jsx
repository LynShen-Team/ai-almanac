import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import SplitText from '../vendor/react-bits/SplitText.jsx';
import CountUp from '../vendor/react-bits/CountUp.jsx';
import HeroSearch from './HeroSearch.jsx';
import PriceChart from './PriceChart.jsx';

// First screen: a short headline with one fact line and the search, then the answer itself: the flagship price chart.
// Entrance (once, only when script arrived in time): the h1 rises, the fact line and search fade up, the bars grow.
export default function Hero({ lang, data, base, enter, onFind, onReveal }) {
  const S = STR[lang];
  const col = useRef(null);
  const [play] = useState(enter);
  const total = data.models.length;

  useLayoutEffect(() => {
    clearTimeout(window.__mEnter);
    const shown = () => document.documentElement.classList.add('m-enter-done');
    if (!play || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown();
      return undefined;
    }
    const ctx = gsap.context(() => {
      const items = col.current.querySelectorAll('[data-enter-item]');
      gsap.fromTo(items, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.52, ease: 'expo.out', stagger: 0.06, delay: 0.3, clearProps: 'transform' });
    });
    shown();
    return () => ctx.revert();
  }, [play]);

  return (
    <section className="hero" id="chart" aria-labelledby="hero-h" data-enter>
      <div className="wrap">
        <div className="hero__head" ref={col}>
          <div className="hero__text">
            <SplitText tag="h1" id="hero-h" className="hero__h1" text={S.h1} play={play} />
            <p className="hero__facts" data-enter-item>
              <span><CountUp to={total} from={Math.round(total * 0.6)} duration={1} delay={0.3} play={play} /> {S.factModels}</span>
              <span>{data.providers.length} {S.factMakers}</span>
              <span>{t(lang, 'updated', { d: data.generatedAt.slice(0, 10) })}</span>
            </p>
            <nav className="subnav" aria-label={S.title} data-enter-item>
              <a href="#compare">{S.navCompare}</a>
              <a href="#changes">{S.tabRecent}</a>
              <a href="#prices">{S.navAll}</a>
              <a href="#data">{S.navData}</a>
            </nav>
          </div>
          <div className="hero__find" data-enter-item>
            <HeroSearch lang={lang} data={data} base={base} onFind={onFind} onReveal={onReveal} />
          </div>
        </div>
        <PriceChart lang={lang} data={data} base={base} play={play} onReveal={onReveal} />
      </div>
    </section>
  );
}
