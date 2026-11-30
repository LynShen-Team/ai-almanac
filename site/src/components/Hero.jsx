import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import SplitText from '../vendor/react-bits/SplitText.jsx';
import CountUp from '../vendor/react-bits/CountUp.jsx';
import HeroSearch from './HeroSearch.jsx';
import Calculator from './Calculator.jsx';

// Hero entrance: the h1 rises line by line, then the lead, the search and the link fade up 12px, and the
// calculator settles from .98 while its bars grow. Once per visit, about 1.1 s, only when script arrived in time.
export default function Hero({ lang, data, base, enter, onFind, onReveal }) {
  const S = STR[lang];
  const col = useRef(null);
  const frame = useRef(null);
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
      gsap.fromTo(items, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.52, ease: 'expo.out', stagger: 0.06, delay: 0.35, clearProps: 'transform' });
      gsap.fromTo(frame.current, { scale: 0.98 }, { scale: 1, duration: 0.9, ease: 'expo.out', delay: 0.1, clearProps: 'transform' });
    });
    shown();
    return () => ctx.revert();
  }, [play]);

  const date = data.generatedAt.slice(0, 10);
  return (
    <section className="hero" aria-labelledby="hero-h" data-enter>
      <div className="wrap hero__grid">
        <div className="hero__text" ref={col}>
          <p className="hero__notice" data-enter-item>
            <span className="dot" aria-hidden="true" />
            {t(lang, 'updated', { d: date })}
          </p>
          <SplitText tag="h1" id="hero-h" className="hero__h1" text={S.h1} play={play} />
          <p className="hero__lead" data-enter-item>
            <strong>
              <CountUp to={total} from={Math.round(total * 0.6)} duration={1} delay={0.3} play={play} />
              {lang === 'en' ? ' models' : ' 个模型'}
            </strong>
            {t(lang, 'leadRest', { p: data.providers.length })}
          </p>
          <div data-enter-item>
            <HeroSearch lang={lang} data={data} base={base} onFind={onFind} onReveal={onReveal} />
          </div>
          <p className="hero__alt" data-enter-item>
            <a className="link" href="#data">{S.getJson}</a>
          </p>
        </div>
        <div className="hero__visual" ref={frame}>
          <Calculator lang={lang} data={data} base={base} play={play} onReveal={onReveal} />
        </div>
      </div>
    </section>
  );
}
