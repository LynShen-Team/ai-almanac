import { useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { mainRow } from '../lib/format.js';

function CopyButton({ text, lang }) {
  const S = STR[lang];
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch {
      /* clipboard refused: the text stays selectable */
    }
  };
  // Markup of the site's copy button (scripts/ui/kit.css): the clipboard turns into a tick and the label rolls up.
  return (
    <button type="button" className="copy k-copy" onClick={copy} data-done={done ? '' : undefined} aria-label={`${done ? S.copied : S.copy}: ${text.split('\n')[0]}`}>
      <span className="k-copy__ico" aria-hidden="true">
        <svg className="k-clip" viewBox="0 0 16 16"><rect x="5.5" y="5.5" width="8" height="8" rx="2" /><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" /></svg>
        <svg className="k-check" viewBox="0 0 16 16"><path d="M3.5 8.5 6.5 11.5 12.5 5" /></svg>
      </span>
      <span className="k-swap">
        <span>{S.copy}</span>
        <span aria-hidden="true">{S.copied}</span>
      </span>
    </button>
  );
}

export default function DataSection({ lang, data, siteUrl, repoUrl, base }) {
  const S = STR[lang];
  const resp = useRef(null);
  const json = `${siteUrl}v1/models.json`;
  const sample = data.models.find((m) => m.key === 'anthropic/claude-sonnet-5-5') || data.models.find((m) => mainRow(m));
  const [got, setGot] = useState(sample);
  const p = got.prices[0];
  const snippet = `const url = '${json}';
const data = await fetch(url).then((r) => r.json());
const m = data.models.find((m) => m.id === '${sample.id}');
const p = m.prices[0]; // main price, per 1M tokens`;
  const lines = [
    ['id', JSON.stringify(got.id)],
    ['currency', JSON.stringify(p.currency)],
    ['input', String(p.input)],
    ['output', String(p.output)],
    ['cache_read', String(p.cache_read)],
    ['verified', JSON.stringify(got.verified)],
  ];

  // Moment: "Run the request" really fetches models.json and the response arrives line by line, as from fetch.
  // At rest (no script, reduced motion, before a click) the response is shown in full.
  const [ms, setMs] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    const el = resp.current;
    const items = el.querySelectorAll('.resp__line');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) gsap.set(items, { opacity: 0, x: -6 });
    const t0 = performance.now();
    try {
      const d = await fetch(base + 'v1/models.json').then((r) => r.json());
      const m = d.models.find((x) => x.id === sample.id);
      if (m) setGot(m);
    } catch {
      /* offline: the response shown is the build's own copy */
    }
    setMs(Math.max(1, Math.round(performance.now() - t0)));
    if (!reduce) gsap.to(items, { opacity: 1, x: 0, duration: 0.32, ease: 'power2.out', stagger: 0.09, delay: 0.1, onComplete: () => setBusy(false) });
    else setBusy(false);
  };

  const urls = [
    [S.dataJson, json],
    [S.dataCsv, `${siteUrl}v1/models.csv`],
    [S.dataSchema, `${siteUrl}v1/models.schema.json`],
  ];
  return (
    <section className="data" id="data" aria-labelledby="data-h">
      <div className="wrap data__grid">
        <div className="data__text">
          <h2 id="data-h">{S.dataH2}</h2>
          <p className="data__lead">{S.dataLead}</p>
          <ul className="urls">
            {urls.map(([label, url]) => (
              <li key={url}>
                <span className="urls__label">{label}</span>
                <a className="urls__url" href={url}>{url.replace(/^https:\/\//, '')}</a>
                <CopyButton text={url} lang={lang} />
              </li>
            ))}
          </ul>
          <p>
            <a className="link" href={repoUrl}>{S.sourceCode}</a>
          </p>
        </div>
        <div className="code" data-ui>
          <div className="code__bar">
            <span>fetch.js</span>
            <span className="code__acts">
              <button type="button" className="copy run" onClick={run} disabled={busy}>
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4.5 3.2v9.6L12.5 8z" fill="currentColor" /></svg>
                <span>{S.run}</span>
              </button>
              <CopyButton text={snippet} lang={lang} />
            </span>
          </div>
          <pre className="code__src"><code>{snippet}</code></pre>
          <div className="resp" ref={resp}>
            <div className="resp__status" aria-live="polite"><span className="ok">200</span> application/json{ms ? ` · ${ms} ms` : ''}</div>
            <pre className="resp__body"><code>
              <span className="resp__line">{'p = {'}</span>
              {lines.map(([k, v]) => (
                <span className="resp__line" key={k}>
                  {'  '}<span className="k">{k}</span>: <span className="v">{v}</span>,
                </span>
              ))}
              <span className="resp__line">{'  …'}</span>
              <span className="resp__line">{'}'}</span>
            </code></pre>
          </div>
        </div>
      </div>
    </section>
  );
}
