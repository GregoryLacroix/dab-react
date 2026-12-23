import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Ateliers de peinture sur galets : /ateliers (anglais : /en/workshops) — sessions à venir, et lien « atelier privé ou de groupe »
export default function Workshops() {
  const { t, l } = useI18n();
  const query = useQuery(() => api.workshops.list(), []); // GET /api/workshops
  const list = query.data?.data ?? [];
  const enabled = query.data?.enabled !== false; // ateliers désactivés dans le back-office
  useSeo({ title: t('ws.seoTitle'), description: t('ws.seoDesc'), path: '/ateliers', noindex: !enabled });

  return (
    <section className="section">
      <div className="container">
        <h1>{t('ws.title')}</h1>
        <p className="lead">{t('ws.intro')}</p>

        {query.loading && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('ws.loadError')}</p>}
        {query.data && !enabled && <p className="notice">{t('ws.disabled')}</p>}
        {!query.loading && !query.error && enabled && list.length === 0 && <p className="notice">{t('ws.none')}</p>}

        <ul className="workshops">
          {list.map((w) => <WorkshopCard key={w.id} w={w} />)}
        </ul>

        <aside className="workshops__private">
          <h2>{t('ws.privateTitle')}</h2>
          <p>{t('ws.privateText')}</p>
          <Button to={`${l('/contact')}?sujet=atelier`} variant="ghost">{t('ws.privateCta')}</Button>
        </aside>
      </div>
    </section>
  );
}

export function useWhen() {
  const { lang } = useI18n();
  const locale = lang === 'en' ? 'en-GB' : 'fr-FR';
  return {
    date: (iso) => new Date(iso).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }),
    time: (iso) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }),
  };
}

function WorkshopCard({ w }) {
  const { t, l, money } = useI18n();
  const when = useWhen();
  const full = w.seatsLeft === 0;
  return (
    <li className="workshop-card">
      <p className="workshop-card__date">{when.date(w.startsAt)} · {when.time(w.startsAt)}–{when.time(w.endsAt)}</p>
      <h2><Link to={l(`/ateliers/${w.id}`)}>{w.title}</Link></h2>
      <p className="workshop-card__place">{w.place.name} — {w.place.address}</p>
      <p className="workshop-card__price">
        {money(w.price)} <span>{t('ws.perAdult')}</span>
        {w.childPrice !== null && <> · {money(w.childPrice)} <span>{t('ws.perChild')}</span></>}
      </p>
      <p className={`workshop-card__seats${full ? ' is-full' : ''}`}>{full ? t('ws.full') : t('ws.seatsLeft', { count: w.seatsLeft })}</p>
      <Button to={l(`/ateliers/${w.id}`)} variant={full ? 'ghost' : undefined}>{full ? t('ws.waitlistCta') : t('ws.bookCta')}</Button>
    </li>
  );
}
