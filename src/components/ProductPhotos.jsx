import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import PhotoGallery from './PhotoGallery.jsx';

// Fiche produit : « Ils l'ont adopté » (photos de clients validées pour ce galet)
export default function ProductPhotos({ productId }) {
  const { features } = useContent();
  if (!features?.customerPhotos) return null;
  return <Inner productId={productId} />;
}

function Inner({ productId }) {
  const { t } = useI18n();
  const query = useQuery(() => api.customerPhotos.list({ productId, perPage: 12 }), [productId]); // GET /api/customer-photos?productId=
  const photos = query.data?.data ?? [];
  if (!photos.length) return null;
  return (
    <section className="product-photos" aria-labelledby="product-photos-title">
      <h2 id="product-photos-title">{t('photos.adopted')}</h2>
      <PhotoGallery photos={photos} showProduct={false} />
    </section>
  );
}
