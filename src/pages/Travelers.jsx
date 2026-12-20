import { Link } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import TravelMap from '../components/TravelMap.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

export const travelerName = (p, lang) => (lang === 'en' && p.nameEn) || p.name;

// Les galets voyageurs : /galets-voyageurs (anglais : /en/travelling-pebbles) — règle du jeu, carte de tous les voyages, liste
export default function Travelers() {
  const { t, l, lang, date } = useI18n();
  const query = useQuery(() => api.travelers.list(), []); // GET /api/travelers
  const enabled = query.data?.enabled !== false;
  const list = query.data?.data ?? [];
  useSeo({ title: t('travel.seoTitle'), description: t('travel.seoDesc'), path: '/galets-voyageurs', noindex: !enabled });

  const journeys = list.map((p) => ({
    id: p.id, name: travelerName(p, lang),
    points: [...(p.start.lat != null ? [{ lat: p.start.lat, lng: p.start.lng, label: `${t('travel.start')} : ${p.start.place}` }] : []),
      ...p.points.map((x) => ({ lat: x.lat, lng: x.lng, label: x.city }))],
    ...(p.nextStop?.lat != null ? { next: { lat: p.nextStop.lat, lng: p.nextStop.lng, label: t('travel.nextLabel', { place: p.nextStop.place }) } } : {}),
  }));
  const totalKm = list.reduce((n, p) => n + p.km, 0);
  const totalFinds = list.reduce((n, p) => n + p.sightingsCount, 0);

  return (
    <section className="section">
      <div className="container">
        <h1>{t('travel.title')}</h1>
        <p className="lead">{t('travel.intro')}</p>
        {query.loading && !query.data && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('travel.loadError')}</p>}
        {query.data && !enabled && <p className="notice">{t('travel.disabled')}</p>}
        {query.data && enabled && (
          <>
            <ol className="travel-rules">
              <li><span aria-hidden="true">🔎</span><strong>{t('travel.rule1')}</strong>{t('travel.rule1Text')}</li>
              <li><span aria-hidden="true">📱</span><strong>{t('travel.rule2')}</strong>{t('travel.rule2Text')}</li>
              <li><span aria-hidden="true">✍️</span><strong>{t('travel.rule3')}</strong>{t('travel.rule3Text')}</li>
              <li><span aria-hidden="true">🌍</span><strong>{t('travel.rule4')}</strong>{t('travel.rule4Text')}</li>
            </ol>
            {list.length > 0 && <p className="travel-stats">{t('travel.stats', { n: list.length, finds: totalFinds, km: totalKm.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR') })}</p>}
            <TravelMap journeys={journeys} height={420} />
            {list.length === 0 && <p className="notice">{t('travel.none')}</p>}
            <ul className="travel-list">
              {list.map((p) => (
                <li key={p.id}>
                  <Link to={l(`/galet-voyageur/${p.code}`)} className="travel-card">
                    {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="travel-card__noimg" aria-hidden="true">🪨</span>}
                    <span className="travel-card__body">
                      <strong>{travelerName(p, lang)}</strong>
                      <small>{t('travel.from', { place: p.start.place })}</small>
                      <small>{p.lastSeen ? t('travel.lastSeen', { city: p.lastSeen.city, date: date(p.lastSeen.date) }) : t('travel.notFoundYet')}</small>
                      <small>{t('travel.cardStats', { n: p.sightingsCount, km: p.km })}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
