import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pebble } from './HiddenPebble.jsx';
import { monthName } from '../pages/RicochetChallenge.jsx';
import { api } from '../services/api.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Accueil : encart « Défi ricochets de décembre » (option « ricochetChallenge ») : record du mois et lien vers le défi
export default function RicochetTeaser() {
  const { features } = useContent();
  const { t, l, lang, money } = useI18n();
  const [g, setG] = useState(null);
  useEffect(() => {
    if (!features?.ricochetChallenge) return undefined;
    let alive = true;
    api.ricochet.info().then((r) => { if (alive) setG(r); }, () => {});
    return () => { alive = false; };
  }, [features?.ricochetChallenge]);
  if (!features?.ricochetChallenge || !g?.enabled) return null;
  const top = g.leaderboard?.[0];
  return (
    <section className="section hp-teaser rc-teaser" aria-labelledby="rc-teaser-title">
      <div className="container hp-teaser__inner">
        <span className="rc-teaser__art" aria-hidden="true"><span className="rc-teaser__pebble"><Pebble /></span><i /><i /><i /></span>
        <div className="hp-teaser__text">
          <p className="hp-teaser__kicker">{t('rct.kicker')}</p>
          <h2 id="rc-teaser-title">{t('rc.title', { month: monthName(g.month, lang) })}</h2>
          <p>{g.winners > 1 ? t('rc.introMany', { winners: g.winners, amount: money(g.amount) }) : t('rc.intro', { amount: money(g.amount) })}</p>
          <p className="hp-teaser__status">{top ? t('rct.record', { count: top.best, name: top.name }) : t('rct.empty')}</p>
        </div>
        <Link className="btn btn--primary" to={l('/defi-ricochets')}>{t('rct.cta')}</Link>
      </div>
    </section>
  );
}
