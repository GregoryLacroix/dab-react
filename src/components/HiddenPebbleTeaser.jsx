import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pebble } from './HiddenPebble.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Accueil : encart « Un galet se cache sur le site… » (option « hiddenPebble »), avec les bons restants et un lien vers l'indice
export default function HiddenPebbleTeaser() {
  const { features } = useContent();
  const { user } = useAuth();
  const { t, l, money } = useI18n();
  const [g, setG] = useState(null);
  useEffect(() => {
    if (!features?.hiddenPebble) return undefined;
    let alive = true;
    api.hiddenPebble.info().then((r) => { if (alive) setG(r); }, () => {});
    return () => { alive = false; };
  }, [features?.hiddenPebble, user?.id]);
  if (!features?.hiddenPebble || !g?.enabled) return null;

  const status = g.mine?.found ? t('hpt.youFound')
    : g.remaining <= 0 ? t('hpt.allGone')
      : g.hint?.page === 'home' ? t('hpt.nearby')
        : t('hp.remaining', { count: g.remaining });
  return (
    <section className="section hp-teaser" aria-labelledby="hp-teaser-title">
      <div className="container hp-teaser__inner">
        <span className="hp-teaser__icon" aria-hidden="true"><Pebble /><span className="hp-teaser__lens">🔎</span></span>
        <div className="hp-teaser__text">
          <p className="hp-teaser__kicker">{t('hpt.kicker')}</p>
          <h2 id="hp-teaser-title">{t('hpt.title')}</h2>
          <p>{t('hpt.text', { winners: g.winners, amount: money(g.amount) })}</p>
          <p className="hp-teaser__status">{status}</p>
        </div>
        <Link className="btn btn--primary" to={l('/galet-cache')}>{g.mine?.found || g.remaining <= 0 ? t('hpt.ctaRules') : t('hpt.cta')}</Link>
      </div>
    </section>
  );
}
