import { STR, t } from '../lib/strings.js';

export default function Footer({ lang, data, repoUrl }) {
  const S = STR[lang];
  const fx = data.fx;
  return (
    <footer className="foot">
      <div className="wrap foot__grid">
        <p className="foot__fx">{t(lang, 'fx', { d: fx.date, r: fx.per_usd.CNY.toFixed(4) })}</p>
        <p>
          {S.footnote} <a className="link" href={`${repoUrl}/issues/new?template=price-correction.yml`}>{S.report}</a>
        </p>
        <p className="foot__legal">
          <span>{S.license}</span>
          <span>{S.trademarks}</span>
          <span>Made by LynShen-Team</span>
        </p>
      </div>
    </footer>
  );
}
