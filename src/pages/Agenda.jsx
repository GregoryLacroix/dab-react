import { PageLoader } from '../components/ui/Loaders.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo, { SITE_NAME, SITE_URL } from '../services/seo.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « 13 – 14 décembre 2026 », « samedi 9 mai 2027 » : dates des événements (jours, heure de Paris)
export function useEventDates() {
  const { lang } = useI18n();
  const fmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
  const short = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
  const day = (ymd) => new Date(`${ymd}T12:00:00Z`);
  return (e) => {
    if (!e.endsOn) return fmt.format(day(e.startsOn));
    try { return short.formatRange(day(e.startsOn), day(e.endsOn)); } catch { return `${short.format(day(e.startsOn))} – ${short.format(day(e.endsOn))}`; }
  };
}

export const eventName = (e, lang) => (lang === 'en' && e.nameEn) || e.name;

// Agenda : /agenda (anglais : /en/events) — marchés, foires et salons à venir, si l'agenda est activé dans le back-office
export default function Agenda() {
  const { t, lang } = useI18n();
  const { features } = useContent();
  const dates = useEventDates();
  const query = useQuery(() => api.agenda.list(), []); // GET /api/agenda
  const list = query.data?.data ?? [];
  const enabled = query.data ? query.data.enabled : features?.agenda !== false;

  useSeo({
    title: t('agenda.seoTitle'), description: t('agenda.seoDesc'), path: '/agenda', noindex: !enabled,
    // Données structurées « Event » : les marchés peuvent apparaître dans les résultats de Google
    jsonLd: list.length ? {
      '@context': 'https://schema.org',
      '@graph': list.map((e) => ({
        '@type': 'Event', name: `${eventName(e, lang)} – ${SITE_NAME}`, startDate: e.startsOn, endDate: e.endsOn ?? e.startsOn,
        eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: { '@type': 'Place', name: e.placeName, address: e.address },
        description: ((lang === 'en' && e.descriptionEn) || e.description || t('agenda.defaultDesc')).slice(0, 300),
        image: e.image ? [e.image] : undefined, url: e.url || `${SITE_URL}/agenda`,
        organizer: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      })),
    } : undefined,
  });

  return (
    <section className="section">
      <div className="container">
        <h1>{t('agenda.title')}</h1>
        <p className="lead">{t('agenda.intro')}</p>

        {query.loading && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('agenda.loadError')}</p>}
        {query.data && !enabled && <p className="notice">{t('agenda.disabled')}</p>}
        {query.data && enabled && list.length === 0 && <p className="notice">{t('agenda.none')}</p>}

        <ul className="agenda">
          {list.map((e) => (
            <li key={e.id} className="agenda__item">
              {e.image && <img className="agenda__img" src={e.image} alt="" loading="lazy" decoding="async" />}
              <div className="agenda__body">
                <p className="agenda__date">{dates(e)}{e.hours && <span> · {e.hours}</span>}</p>
                <h2>{eventName(e, lang)}</h2>
                <p className="agenda__place">
                  <strong>{e.placeName}</strong> — {e.address}{' '}
                  <a href={e.mapUrl} target="_blank" rel="noreferrer">{t('agenda.map')}</a>
                </p>
                {((lang === 'en' && e.descriptionEn) || e.description) && <p className="agenda__text">{(lang === 'en' && e.descriptionEn) || e.description}</p>}
                {e.url && <a className="agenda__link" href={e.url} target="_blank" rel="noreferrer">{t('agenda.more')}</a>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
