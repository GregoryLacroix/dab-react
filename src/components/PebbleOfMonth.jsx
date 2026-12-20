import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductImage from './ui/ProductImage.jsx';
import { api } from '../services/api.js';
import { cover, useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Galet du mois : chargé une seule fois par visite (accueil + fiche produit)
let cache = null;
export function usePebbleOfMonth() {
  const { features } = useContent();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!features?.monthlyPebble) { setData(null); return undefined; }
    let alive = true;
    cache ??= api.pebbleOfMonth.current().then((r) => r.data ?? null, () => { cache = null; return null; }); // GET /api/pebble-of-the-month
    cache.then((d) => { if (alive) setData(d); });
    return () => { alive = false; };
  }, [features?.monthlyPebble]);
  return data;
}

export const monthName = (month, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long' }).format(new Date(`${month}-15T12:00:00`));
export const daysLeft = (endsOn) => Math.max(0, Math.ceil((new Date(`${endsOn}T23:59:59`) - Date.now()) / 86400000));

// Accueil : « 🌟 Le galet du mois », photo, histoire, prix et compte à rebours jusqu'à la fin du mois
export default function PebbleOfMonth() {
  const pom = usePebbleOfMonth();
  const { t, l, lang, money, loc } = useI18n();
  if (!pom) return null;
  const product = loc(pom.product);
  const img = cover(pom.product);
  const title = (lang === 'en' && pom.titleEn) || pom.title || product.name;
  const story = (lang === 'en' && pom.storyEn) || pom.story;
  const left = daysLeft(pom.endsOn);
  const soldOut = pom.product.stock <= 0;

  return (
    <section className="section pom" aria-labelledby="pom-title">
      <div className="container pom__inner">
        <Link to={l(`/produits/${product.id}`)} className="pom__img" tabIndex={-1} aria-hidden="true">
          <ProductImage tone={img.tone} src={img.src} label={product.name} sizes="(min-width: 900px) 40vw, 92vw" />
        </Link>
        <div className="pom__text">
          <p className="pom__kicker">🌟 {t('pom.kicker', { month: monthName(pom.month, lang) })}</p>
          <h2 id="pom-title">{title}</h2>
          {story && <p className="pom__story">{story}</p>}
          <p className="pom__meta">
            <span className="price">{money(product.price)}</span>
            <span className={`pom__left${soldOut ? ' is-sold' : ''}`}>{soldOut ? t('pom.adopted') : left <= 1 ? t('pom.lastDay') : t('pom.daysLeft', { n: left })}</span>
          </p>
          <Link className="btn btn--primary" to={l(`/produits/${product.id}`)}>{t('pom.cta')}</Link>
        </div>
      </div>
    </section>
  );
}

// Fiche produit : bandeau si ce produit est le galet du mois
export function PebbleOfMonthBadge({ productId }) {
  const pom = usePebbleOfMonth();
  const { t, lang } = useI18n();
  if (!pom || pom.product.id !== productId) return null;
  const story = (lang === 'en' && pom.storyEn) || pom.story;
  return (
    <div className="pom-badge">
      <p className="pom-badge__title">🌟 {t('pom.badge', { month: monthName(pom.month, lang) })} · {t('pom.daysLeft', { n: daysLeft(pom.endsOn) })}</p>
      {story && <p className="pom-badge__story">{story}</p>}
    </div>
  );
}
