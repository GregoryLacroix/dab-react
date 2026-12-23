import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useContent } from '../../store/store.js';
import { vacationDate, vacationState } from '../../services/vacation.js';

// Bandeau « Atelier en vacances » sous l'en-tête, sur toutes les pages, pendant l'annonce et la fermeture
export default function VacationBanner() {
  const content = useContent();
  const { t, lang } = useI18n();
  const v = vacationState(content);
  if (v.state === 'off') return null;
  const d = (ymd) => vacationDate(ymd, lang);
  const key = v.state === 'upcoming' ? (v.mode === 'pause' ? 'vacation.upcomingPause' : 'vacation.upcomingDelay') : (v.mode === 'pause' ? 'vacation.closedPause' : 'vacation.closedDelay');
  const extra = lang === 'en' ? v.messageEn : v.message; // mot personnel facultatif (Mode vacances)
  return (
    <div className="vacation-banner" role="status">
      <p><span aria-hidden="true">🏖️ </span>{t(key, { from: d(v.from), to: d(v.to), reopens: d(v.reopens), last: d(v.lastOrderDay) })}{extra && <> {extra}</>}</p>
    </div>
  );
}
