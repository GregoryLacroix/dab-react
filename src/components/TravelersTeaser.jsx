import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Accueil : « 🌍 Les galets voyageurs » — chiffres du voyage et dernière découverte (sans carte : légère et sans appel à OpenStreetMap)
export default function TravelersTeaser() {
  const { features } = useContent();
  if (!features?.travelers) return null;
  return <Inner />;
}

function ago(iso, t) {
  const days = Math.floor((Date.now() - new Date(iso)) / 86400000);
  return days <= 0 ? t('travTeaser.today') : days === 1 ? t('travTeaser.yesterday') : t('travTeaser.daysAgo', { n: days });
}

function Inner() {
  const { t, l, lang } = useI18n();
  const query = useQuery(() => api.travelers.summary(), []); // GET /api/travelers/summary
  const s = query.data;
  if (!s?.enabled || !s.latest) return null;
  const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'fr-FR');
  const pebble = s.latest.pebble;
  const name = (lang === 'en' && pebble.nameEn) || pebble.name;
  const photo = s.latest.photo || pebble.image;

  return (
    <section className="section trav-teaser" aria-labelledby="trav-teaser-title">
      <div className="container trav-teaser__inner">
        <div className="trav-teaser__text">
          <p className="trav-teaser__kicker">🌍 {t('travTeaser.kicker')}</p>
          <h2 id="trav-teaser-title">{t('travTeaser.title')}</h2>
          <ul className="trav-teaser__stats">
            <li><strong>{nf.format(s.pebbles)}</strong>{t('travTeaser.pebbles', { n: s.pebbles })}</li>
            <li><strong>{nf.format(s.km)}</strong>{t('travTeaser.km')}</li>
            <li><strong>{nf.format(s.cities)}</strong>{t('travTeaser.cities', { n: s.cities })}</li>
          </ul>
          <Link className="btn btn--primary" to={l('/galets-voyageurs')}>{t('travTeaser.cta')}</Link>
        </div>
        <Link className="trav-teaser__latest" to={l(`/galet-voyageur/${pebble.code}`)}>
          {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <span className="trav-teaser__ph" aria-hidden="true">🪨</span>}
          <span className="trav-teaser__caption">
            <small>{t('travTeaser.latest')}</small>
            <strong>{t('travTeaser.found', { name, city: s.latest.city })}</strong>
            <small>{ago(s.latest.date, t)}</small>
          </span>
        </Link>
      </div>
    </section>
  );
}
