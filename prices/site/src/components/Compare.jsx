import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { reduced, EASE } from '../lib/motion.js';
import { Seg } from './PriceChart.jsx';
import Scatter from './Scatter.jsx';
import Boards from './Boards.jsx';
import Recent from './Recent.jsx';
import CapScatter from './CapScatter.jsx';

// Three views in one place: price against context (scatter), capability against price (with its best-value line)
// and the leaderboards. Both are in the static HTML;
// the tab only decides which one shows. Switching: the old view lifts away, the frame eases to the new height,
// the new view rises in and replays its own entrance. The underline under the tab titles slides between them.
export default function Compare({ lang, data, base, platform, recent = [], capability = null, onReveal }) {
  const S = STR[lang];
  const [tab, setTab] = useState('scatter');
  const [region, setRegion] = useState('');
  const [metric, setMetric] = useState('overall');
  const frame = useRef(null);
  const tabs = useRef(null);
  const ind = useRef(null);
  const prevH = useRef(null);
  const first = useRef(true);

  const placeInd = (animate) => {
    const on = tabs.current?.querySelector('[aria-selected="true"]');
    if (!on || !ind.current) return;
    const to = { x: on.offsetLeft, width: on.offsetWidth };
    if (!animate || reduced()) gsap.set(ind.current, to);
    else gsap.to(ind.current, { ...to, duration: 0.5, ease: EASE, overwrite: true });
  };
  useLayoutEffect(() => {
    placeInd(!first.current);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => placeInd(false));
    ro.observe(tabs.current);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // #changes (linked from the top of the page) opens the recent price changes.
  useEffect(() => {
    const go = () => {
      if (location.hash !== '#changes') return;
      setTab('recent');
      requestAnimationFrame(() => document.getElementById('compare')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }));
    };
    go();
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);

  const choose = (t) => {
    if (t === tab) return;
    prevH.current = frame.current.offsetHeight;
    setTab(t);
  };
  useLayoutEffect(() => {
    placeInd(!first.current);
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const from = prevH.current;
    prevH.current = null;
    if (reduced() || from === null) return undefined;
    const el = frame.current;
    const panel = el.querySelector('.cmp__panel:not([hidden])');
    const to = el.offsetHeight;
    const tl = gsap.timeline();
    tl.set(el, { overflow: 'hidden' }, 0);
    tl.fromTo(el, { height: from }, { height: to, duration: 0.55, ease: EASE, clearProps: 'height,overflow' }, 0);
    tl.fromTo(panel, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', clearProps: 'opacity,transform' }, 0.08);
    return () => tl.kill();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = [
    ['scatter', S.tabScatter, S.scSub],
    ...(capability ? [['capability', S.tabCapability, S.cpSub]] : []),
    ['boards', S.tabBoards, S.bdSub],
    ['recent', S.tabRecent, S.rcSub],
  ];
  return (
    <section className="sect cmp" id="compare" aria-label={S.navCompare}>
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 className="sr">{S.scTitle} · {S.bdTitle}</h2>
            <div className="tabs" role="tablist" ref={tabs}>
              {list.map(([id, label]) => (
                <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`panel-${id}`} aria-selected={tab === id} onClick={() => choose(id)}>
                  <span className="tabs__t">{label}</span>
                </button>
              ))}
              <span className="tabs__ind" ref={ind} aria-hidden="true" />
            </div>
            <p className="sect__sub">{list.find((x) => x[0] === tab)[2]}</p>
          </div>
          <div className="cmp__ctls">
            <div className={`cmp__ctl${tab === 'scatter' ? '' : ' is-off'}`} aria-hidden={tab !== 'scatter'} inert={tab !== 'scatter' ? true : undefined}>
              <Seg label={S.region} value={region} onChange={setRegion} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
            </div>
            {capability ? (
              <div className={`cmp__ctl${tab === 'capability' ? '' : ' is-off'}`} aria-hidden={tab !== 'capability'} inert={tab !== 'capability' ? true : undefined}>
                <Seg label={S.cpMetric} value={metric} onChange={setMetric} options={[['overall', S.cpOverall], ['coding', S.cpCoding], ['reasoning', S.cpReasoning]]} />
              </div>
            ) : null}
          </div>
        </div>
        <div className="cmp__frame card" ref={frame}>
          <div className="cmp__panel" id="panel-scatter" role="tabpanel" aria-labelledby="tab-scatter" hidden={tab !== 'scatter'}>
            <Scatter lang={lang} data={data} base={base} onReveal={onReveal} region={region} active={tab === 'scatter'} />
          </div>
          {capability ? (
            <div className="cmp__panel" id="panel-capability" role="tabpanel" aria-labelledby="tab-capability" hidden={tab !== 'capability'}>
              <CapScatter lang={lang} data={data} base={base} capability={capability} metric={metric} onReveal={onReveal} active={tab === 'capability'} />
            </div>
          ) : null}
          <div className="cmp__panel" id="panel-boards" role="tabpanel" aria-labelledby="tab-boards" hidden={tab !== 'boards'}>
            <Boards lang={lang} data={data} base={base} platform={platform} capability={capability} onReveal={onReveal} active={tab === 'boards'} />
          </div>
          <div className="cmp__panel" id="panel-recent" role="tabpanel" aria-labelledby="tab-recent" hidden={tab !== 'recent'}>
            <Recent lang={lang} data={data} base={base} recent={recent} onReveal={onReveal} active={tab === 'recent'} />
          </div>
        </div>
      </div>
    </section>
  );
}
