import { Link } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { Pebble } from '../components/HiddenPebble.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Page du jeu « Le galet caché » : /galet-cache (anglais : /en/hidden-pebble) — principe, indice de la semaine, règlement
const PAGE_PATHS = { home: '/', shop: '/produits', product: '/produits', faq: '/faq', contact: '/contact', giftCard: '/carte-cadeau', gallery: '/realisations',
  workshops: '/ateliers', about: '/a-propos', blog: '/blog', agenda: '/agenda', customerPhotos: '/vos-galets', travelers: '/galets-voyageurs' };

export default function HiddenPebblePage() {
  const { t, l, money, date } = useI18n();
  const { user } = useAuth();
  const query = useQuery(() => api.hiddenPebble.info(), [user?.id]); // GET /api/hidden-pebble (avec le bon du client connecté)
  const g = query.data;
  const enabled = g?.enabled === true;
  useSeo({ title: t('hp.seoTitle'), description: t('hp.seoDesc'), path: '/galet-cache', noindex: !enabled });

  return (
    <section className="section">
      <div className="container hp-page">
        <h1>{t('hp.title')}</h1>
        {query.loading && !g && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('hp.loadError')}</p>}
        {g && !enabled && <p className="notice">{t('hp.disabled')}</p>}
        {enabled && (
          <>
            <p className="lead">{t('hp.intro', { winners: g.winners, amount: money(g.amount) })}</p>
            <div className="hp-hint">
              <div className="hp-hint__art" aria-hidden="true"><Pebble /></div>
              <div>
                <h2>{t('hp.hintTitle')}</h2>
                <p className="hp-hint__text">{t(`hp.hint.${g.hint.page}`, { letter: g.hint.letter ?? '?' })}</p>
                <p><Link to={l(PAGE_PATHS[g.hint.page] ?? '/')}>{g.hint.page === 'product' ? t('hp.goShop') : t('hp.go')} →</Link></p>
                <p className="hp-hint__left">{g.remaining > 0 ? t('hp.remaining', { count: g.remaining }) : t('hp.allGone')}</p>
                <p className="note">{t('hp.nextHide', { date: date(new Date(new Date(g.weekEnds).getTime() - 1000).toISOString()) })}</p>
                {g.mine?.found && <p className="notice">{t('hp.youFound', { code: g.mine.code })}</p>}
                {!user && <p className="note">{t('hp.needAccount', {}, [(c) => <Link to={`${l('/connexion')}?retour=${encodeURIComponent('/galet-cache')}`}>{c}</Link>])}</p>}
              </div>
            </div>

            <ol className="travel-rules">
              <li><span aria-hidden="true">🔎</span><strong>{t('hp.rule1')}</strong>{t('hp.rule1Text')}</li>
              <li><span aria-hidden="true">👆</span><strong>{t('hp.rule2')}</strong>{t('hp.rule2Text')}</li>
              <li><span aria-hidden="true">🎁</span><strong>{t('hp.rule3')}</strong>{t('hp.rule3Text', { winners: g.winners, amount: money(g.amount) })}</li>
              <li><span aria-hidden="true">📅</span><strong>{t('hp.rule4')}</strong>{t('hp.rule4Text')}</li>
            </ol>

            <details className="hp-terms">
              <summary>{t('hp.termsTitle')}</summary>
              <ol>
                <li>{t('hp.t1')}</li>
                <li>{t('hp.t2')}</li>
                <li>{t('hp.t3', { winners: g.winners })}</li>
                <li>{g.minOrder > 0 ? t('hp.t4min', { amount: money(g.amount), min: money(g.minOrder), days: g.validDays }) : t('hp.t4', { amount: money(g.amount), days: g.validDays })}</li>
                <li>{t('hp.t5')}</li>
                <li>{t('hp.t6')}</li>
                <li>{t('hp.t7')}</li>
              </ol>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
