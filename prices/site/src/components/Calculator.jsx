import { useEffect, useMemo, useRef, useState } from 'react';
import { field, money } from '../lib/metrics.js';
import { mainRow } from '../lib/format.js';
import Logo from './Logo.jsx';
import './Calculator.css';

// Monthly cost of one workload on several models. Main price of each model (standard tier, first row); cached
// tokens are part of the input and billed at the cache-read price. State lives in the #cost hash so a link shares it.
const L = {
  en: {
    h: 'Monthly cost',
    sub: 'Your daily traffic on several models, at each model’s main price. 30 days.',
    req: 'Requests a day',
    inp: 'Input tokens per request',
    out: 'Output tokens per request',
    cache: 'of which cached',
    add: 'Add a model',
    remove: 'Remove',
    perDay: 'a day',
    perMonth: '/ month',
    share: 'Copy link',
    copied: 'Link copied',
    legend: ['Input', 'Cached input', 'Output'],
    nil: 'no price',
    note: 'Batch, long-context bands, regional prices and discounts are not included. Converted amounts use the ECB rate.',
  },
  zh: {
    h: '每月成本',
    sub: '同一份每日用量放到几个模型上，按各模型的主价格算，每月按 30 天。',
    req: '每天请求数',
    inp: '每次输入 token',
    out: '每次输出 token',
    cache: '其中命中缓存',
    add: '添加模型',
    remove: '移除',
    perDay: '每天',
    perMonth: '/ 月',
    share: '复制链接',
    copied: '链接已复制',
    legend: ['输入', '缓存输入', '输出'],
    nil: '无价格',
    note: '不含批量、长上下文分段、地区价格和折扣。换算使用欧洲央行汇率。',
  },
};

const DEFAULT_MODELS = ['anthropic/claude-sonnet-5-5', 'openai/gpt-6.2-sol', 'google/gemini-4-neon', 'deepseek/deepseek-v4-pro', 'alibaba/qwen4-max'];
const DEFAULTS = { r: 1000, i: 2000, o: 500, c: 0 };
const MAX = 8;
const ROW_H = 58;

function parseHash(byKey) {
  if (!location.hash.startsWith('#cost')) return null;
  const q = new URLSearchParams(location.hash.slice(location.hash.indexOf('?') + 1));
  const n = (k) => {
    const v = Number(q.get(k));
    return Number.isFinite(v) && v >= 0 ? Math.round(v) : DEFAULTS[k];
  };
  const models = (q.get('m') || '').split(',').filter((k) => byKey.has(k)).slice(0, MAX);
  return { r: n('r'), i: n('i'), o: n('o'), c: n('c'), models: models.length ? models : null, cur: ['USD', 'CNY'].includes(q.get('cur')) ? q.get('cur') : null };
}

function NumField({ label, value, onChange, max }) {
  return (
    <label className="calc__f">
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max={max}
        step="1"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.min(max ?? Infinity, Math.round(Number(e.target.value) || 0))))}
      />
    </label>
  );
}

export default function Calculator({ lang, data, base }) {
  const t = L[lang];
  const byKey = useMemo(() => new Map(data.models.map((m) => [m.key, m])), [data]);
  const options = useMemo(() => data.models.filter((m) => (m.status === 'active' || m.status === 'preview') && mainRow(m)), [data]);
  const provName = useMemo(() => new Map(data.providers.map((p) => [p.id, lang === 'zh' && p.name_zh ? p.name_zh : p.name])), [data, lang]);
  const [w, setW] = useState(DEFAULTS);
  const [keys, setKeys] = useState(() => DEFAULT_MODELS.filter((k) => byKey.has(k)));
  const [cur, setCur] = useState(lang === 'zh' ? 'CNY' : 'USD');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);
  const ready = useRef(false);
  const timer = useRef(0);

  useEffect(() => {
    const h = parseHash(byKey);
    if (h) {
      setW({ r: h.r, i: h.i, o: h.o, c: Math.min(h.c, h.i) });
      if (h.models) setKeys(h.models);
      if (h.cur) setCur(h.cur);
      requestAnimationFrame(() => document.getElementById('cost')?.scrollIntoView({ block: 'start' }));
    }
    ready.current = true;
  }, [byKey]);

  const link = () => {
    const p = new URLSearchParams({ r: w.r, i: w.i, o: w.o, c: w.c, m: keys.join(','), cur });
    return `#cost?${p.toString().replace(/%2F/g, '/').replace(/%2C/g, ',')}`;
  };
  useEffect(() => {
    if (!ready.current) return;
    if (location.hash.startsWith('#cost')) history.replaceState(null, '', location.pathname + location.search + link());
  }); // keeps a shared link in step once someone has opened one

  const rows = useMemo(() => {
    const out = keys.map((k) => {
      const m = byKey.get(k);
      const r = m && mainRow(m);
      const inp = field(r, 'input', cur);
      const outp = field(r, 'output', cur);
      const cr = field(r, 'cache_read', cur) || inp;
      if (!inp || !outp) return { k, m, total: null };
      const days = 30 * w.r;
      const parts = [((w.i - w.c) * inp.v * days) / 1e6, (w.c * cr.v * days) / 1e6, (w.o * outp.v * days) / 1e6];
      return { k, m, parts, total: parts[0] + parts[1] + parts[2], conv: inp.conv || outp.conv };
    });
    return out.sort((a, b) => (a.total === null) - (b.total === null) || (a.total ?? 0) - (b.total ?? 0));
  }, [keys, w, cur, byKey]);
  const top = Math.max(...rows.map((r) => r.total || 0), 1e-9);

  const add = (value) => {
    const m = options.find((x) => `${provName.get(x.provider)} · ${x.name}` === value || x.id === value || x.key === value);
    if (!m) return false;
    setKeys((ks) => (ks.includes(m.key) || ks.length >= MAX ? ks : [...ks, m.key]));
    setQ('');
    return true;
  };
  const share = async () => {
    const url = location.origin + location.pathname + location.search + link();
    history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      /* the address bar has the link */
    }
  };
  const fmt = (v, conv) => (v === null ? t.nil : money(v, cur, conv));

  return (
    <section className="sect calc" id="cost" aria-labelledby="cost-h">
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id="cost-h">{t.h}</h2>
            <p className="sect__sub">{t.sub}</p>
          </div>
          <div className="seg" role="group" aria-label="Currency">
            {['USD', 'CNY'].map((c) => (
              <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="calc__grid card">
          <div className="calc__in">
            <NumField label={t.req} value={w.r} max={1e9} onChange={(r) => setW({ ...w, r })} />
            <NumField label={t.inp} value={w.i} max={1e7} onChange={(i) => setW({ ...w, i, c: Math.min(w.c, i) })} />
            <NumField label={t.cache} value={w.c} max={w.i} onChange={(c) => setW({ ...w, c: Math.min(c, w.i) })} />
            <NumField label={t.out} value={w.o} max={1e7} onChange={(o) => setW({ ...w, o })} />
            <button type="button" className="calc__share" onClick={share}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6.5 9.5 9.5 6.5M7 4.5l1.2-1.2a2.6 2.6 0 0 1 3.7 3.7L10.7 8.2M9 11.5l-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7L5.3 7.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
              <span aria-live="polite">{copied ? t.copied : t.share}</span>
            </button>
          </div>
          <div className="calc__out">
            <ol className="calc__list" style={{ height: rows.length * ROW_H }}>
              {rows.map((r, i) => (
                <li key={r.k} className="calc__row" style={{ transform: `translateY(${i * ROW_H}px)` }}>
                  <div className="calc__name">
                    <Logo id={r.m?.provider} base={base} />
                    <span>
                      <b>{r.m?.name || r.k}</b>
                      <small>{provName.get(r.m?.provider)}</small>
                    </span>
                  </div>
                  <div className="calc__bar" aria-hidden="true">
                    {r.parts ? (
                      <span className="calc__fill" style={{ transform: `scaleX(${r.total / top})` }}>
                        {r.parts.map((p, j) => (
                          <i key={j} className={`p${j}`} style={{ flexGrow: r.total ? p / r.total : 0 }} />
                        ))}
                      </span>
                    ) : null}
                  </div>
                  <div className="calc__v">
                    <b>{fmt(r.total, r.conv)}</b>
                    <small>{r.total === null ? '' : `${fmt(r.total / 30, r.conv)} ${t.perDay}`}</small>
                  </div>
                  <button type="button" className="calc__x" aria-label={`${t.remove} ${r.m?.name || r.k}`} onClick={() => setKeys((ks) => ks.filter((k) => k !== r.k))}>
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                  </button>
                </li>
              ))}
            </ol>
            <div className="calc__foot">
              {keys.length < MAX ? (
                <label className="calc__add">
                  <span className="sr">{t.add}</span>
                  <input
                    list="calc-models"
                    placeholder={`+ ${t.add}`}
                    value={q}
                    onChange={(e) => (add(e.target.value) ? null : setQ(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && add(q)}
                  />
                  <datalist id="calc-models">
                    {options.filter((m) => !keys.includes(m.key)).map((m) => (
                      <option key={m.key} value={`${provName.get(m.provider)} · ${m.name}`} />
                    ))}
                  </datalist>
                </label>
              ) : null}
              <p className="calc__legend">
                {t.legend.map((x, j) => (
                  <span key={x}>
                    <i className={`p${j}`} />
                    {x}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
        <p className="calc__note">{t.note}</p>
      </div>
    </section>
  );
}
