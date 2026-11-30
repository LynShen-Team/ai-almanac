import { useId, useMemo, useState } from 'react';
import { STR } from '../lib/strings.js';
import { mainRow, priceValue, priceText, matchesQuery, providerName } from '../lib/format.js';
import Logo from './Logo.jsx';

// The main action: type a model name, see its main price at once, open its row in the table.
// Without script the form still jumps to the table.
export default function HeroSearch({ lang, data, base, onFind, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const hits = useMemo(() => {
    const s = q.trim();
    if (!s) return [];
    const found = data.models.filter((m) => matchesQuery(m, s));
    // Current models first, then legacy.
    const rank = (m) => (m.status === 'legacy' || m.status === 'deprecated' ? 1 : 0);
    return found.map((m, i) => [m, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).slice(0, 5).map(([m]) => m);
  }, [q, data]);
  const showList = q.trim().length > 0;

  const submit = (e) => {
    e.preventDefault();
    if (hits[active]) onReveal(hits[active]);
    else {
      onFind({ q: q.trim() });
      document.getElementById('prices')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  const onKey = (e) => {
    if (!hits.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + hits.length) % hits.length);
    } else if (e.key === 'Escape') setQ('');
  };

  return (
    <form className="find" role="search" action="#prices" onSubmit={submit}>
      <label className="find__label" htmlFor={`${id}-q`}>{S.heroSearchLabel}</label>
      <div className="find__row">
        <div className="find__field">
          <svg className="find__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input
            id={`${id}-q`}
            name="q"
            type="search"
            placeholder={S.heroSearch}
            autoComplete="off"
            spellCheck="false"
            role="combobox"
            aria-expanded={showList}
            aria-controls={`${id}-list`}
            aria-activedescendant={hits[active] ? `${id}-o${active}` : undefined}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
          />
        </div>
        <button className="btn" type="submit">{S.findPrice}</button>
      </div>
      <ul className="find__list" id={`${id}-list`} role="listbox" hidden={!showList}>
        {hits.map((m, i) => {
          const r = mainRow(m);
          const pin = priceValue(r, 'input', 'orig');
          const pout = priceValue(r, 'output', 'orig');
          return (
            <li
              key={m.key}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
              className="find__opt"
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                onReveal(m);
              }}
            >
              <Logo id={m.provider} base={base} size={16} />
              <span className="find__name">{m.name}<span className="find__prov">{names[m.provider]}</span></span>
              <span className="find__price">
                {pin ? priceText(pin) : S.none}
                <span className="find__sep"> / </span>
                {pout ? priceText(pout) : S.none}
              </span>
            </li>
          );
        })}
        {showList && !hits.length ? <li className="find__none" role="option" aria-selected="false">{S.noMatch}</li> : null}
      </ul>
    </form>
  );
}
