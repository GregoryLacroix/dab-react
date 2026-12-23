import ProductCard from './ui/ProductCard.jsx';
import Reveal from './effects/Reveal.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Vous aimerez aussi » sous une fiche produit. Discret : rien ne s'affiche tant que ça charge, s'il n'y a aucun autre produit
// disponible ou si l'API répond mal (la fiche reste utilisable).
export default function RelatedProducts({ productId }) {
  const { t } = useI18n();
  const { data } = useQuery(() => api.products.related(productId, 4), [productId]);
  const items = data?.data ?? [];
  if (items.length === 0) return null;

  return (
    <div className="container related">
      <h2>{t('related.title')}</h2>
      <p>{t('related.lead')}</p>
      <div className="product-grid product-grid--four">
        {items.map((p, i) => <Reveal key={p.id} delay={i * 90}><ProductCard product={p} /></Reveal>)}
      </div>
    </div>
  );
}
