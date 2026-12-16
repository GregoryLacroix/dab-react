import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { eventName, useEventDates } from '../pages/Agenda.jsx';

const SOON_DAYS = 30; // l'encart n'apparaît que si le prochain événement est dans moins d'un mois

// Accueil : « Retrouvez-moi au prochain marché » (agenda activé et un événement dans les 30 jours)
export default function NextMarket() {
  const { features } = useContent();
  if (!features?.agenda) return null;
  return <NextMarketInner />;
}

function NextMarketInner() {
  const { t, l, lang } = useI18n();
  const dates = useEventDates();
  const query = useQuery(() => api.agenda.list(), []); // GET /api/agenda
  const next = query.data?.data?.[0];
  if (!next) return null;
  const days = (new Date(`${next.startsOn}T12:00:00Z`) - Date.now()) / 86400000;
  if (days > SOON_DAYS) return null;
  const more = (query.data.data.length ?? 1) - 1;

  return (
    <section className="section next-market" aria-labelledby="next-market-title">
      <div className="container next-market__inner">
        <span className="next-market__icon" aria-hidden="true">📍</span>
        <div className="next-market__text">
          <p className="next-market__kicker">{t('agenda.nextKicker')}</p>
          <h2 id="next-market-title">{eventName(next, lang)}</h2>
          <p>{dates(next)}{next.hours && ` · ${next.hours}`} — {next.placeName}, {next.address}</p>
        </div>
        <div className="next-market__actions">
          <a className="btn btn--ghost" href={next.mapUrl} target="_blank" rel="noreferrer">{t('agenda.map')}</a>
          <Link className="btn btn--ghost" to={l('/agenda')}>{more > 0 ? t('agenda.allDates', { n: more }) : t('agenda.seeAgenda')}</Link>
        </div>
      </div>
    </section>
  );
}
