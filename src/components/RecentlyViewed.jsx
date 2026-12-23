import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductImage from './ui/ProductImage.jsx';
import { useContent } from '../store/store.js';
import { onRecentChange, recentProducts } from '../services/recent.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Vus récemment » (option « recentlyViewed ») : petit ruban des derniers galets consultés, en bas de la boutique et des fiches.
// Rien tant qu'il n'y a pas au moins 2 galets à montrer (le produit affiché est exclu).
export default function RecentlyViewed({ excludeId = null }) {
  const { t, l, lang, money } = useI18n();
  const enabled = useContent().features?.recentlyViewed !== false;
  const [list, setList] = useState(recentProducts);
  useEffect(() => onRecentChange(setList), []);
  const items = list.filter((p) => String(p.id) !== String(excludeId)).slice(0, 5);
  if (!enabled || items.length < 2) return null;
  return (
    <section className="container recent" aria-labelledby="recent-title">
      <h2 id="recent-title">{t('recent.title')}</h2>
      <ul className="recent__list">
        {items.map((p) => (
          <li key={p.id}>
            <Link to={l(`/produits/${p.id}`)} className="recent__item">
              <span className="recent__img"><ProductImage src={p.image} label="" sizes="120px" /></span>
              <span className="recent__name">{(lang === 'en' && p.nameEn) || p.name}</span>
              <span className="recent__price">{p.soldOut ? t('product.soldOut') : money(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
