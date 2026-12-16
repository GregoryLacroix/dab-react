import Button from './Button.jsx';
import { useContent } from '../../store/store.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';

// Petit décor par thème (le reste est en CSS : .announcement--christmas, --valentine…)
export const ANNOUNCEMENT_THEMES = {
  neutral: { label: 'Neutre', icon: '✨' },
  christmas: { label: 'Noël', icon: '🎄' },
  valentine: { label: 'Saint-Valentin', icon: '💝' },
  easter: { label: 'Pâques', icon: '🌷' },
  mothers: { label: 'Fête des mères / des pères', icon: '🎁' },
  summer: { label: 'Été', icon: '☀️' },
  sale: { label: 'Promotions / soldes', icon: '🏷️' },
};

// Date du jour à Paris, au format AAAA-MM-JJ (comparable aux dates du back-office)
const todayParis = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

/** Le message est-il visible aujourd'hui ? Activé, avec un titre, et dans la période choisie (dates facultatives). */
export function announcementVisible(a, today = todayParis()) {
  if (!a?.enabled || !(a.title ?? '').trim()) return false;
  if (a.startsAt && today < a.startsAt) return false;
  if (a.endsAt && today > a.endsAt) return false;
  return true;
}

// Message temporaire en haut de l'accueil, réglé dans le back-office (Contenu du site)
export default function Announcement({ preview }) {
  const { l, lang } = useI18n();
  const { announcement: live } = useContent();
  const a = preview ?? live;
  if (!preview && !announcementVisible(a)) return null;

  const en = lang === 'en';
  const title = (en && a.titleEn?.trim()) || a.title;
  const text = (en && a.textEn?.trim()) || a.text;
  const cta = (en && a.ctaLabelEn?.trim()) || a.ctaLabel;
  const theme = ANNOUNCEMENT_THEMES[a.theme] ? a.theme : 'neutral';
  const external = /^https?:\/\//.test(a.to ?? '');

  return (
    <section className={`announcement announcement--${theme}`} aria-label={title}>
      <div className="container announcement__inner">
        <span className="announcement__icon" aria-hidden="true">{ANNOUNCEMENT_THEMES[theme].icon}</span>
        <div className="announcement__text">
          <h2>{title}</h2>
          {text?.trim() && <p>{text}</p>}
        </div>
        {cta?.trim() && a.to && (external
          ? <a className="btn btn--ghost announcement__cta" href={a.to} target="_blank" rel="noreferrer">{cta}</a>
          : <Button to={preview ? undefined : l(a.to)} variant="ghost" className="announcement__cta">{cta}</Button>)}
      </div>
    </section>
  );
}
