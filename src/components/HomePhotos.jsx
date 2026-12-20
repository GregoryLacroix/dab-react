import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import PhotoGallery from './PhotoGallery.jsx';

// Accueil : « Vos galets chez vous » (6 dernières photos), si la rubrique est activée et qu'il y a au moins 3 photos
export default function HomePhotos() {
  const { features } = useContent();
  if (!features?.customerPhotos) return null;
  return <Inner />;
}

function Inner() {
  const { t, l } = useI18n();
  const query = useQuery(() => api.customerPhotos.list({ perPage: 6 }), []); // GET /api/customer-photos
  const photos = query.data?.data ?? [];
  if (photos.length < 3) return null;
  return (
    <section className="section home-photos" aria-labelledby="home-photos-title" style={{ '--n': photos.length }}>
      <div className="container">
        {/* Titre et bouton sur la même ligne (ordinateur) ; sur téléphone, le bouton passe sous les photos */}
        <div className="home-photos__head">
          <div>
            <h2 id="home-photos-title">{t('photos.title')}</h2>
            <p className="lead">{t('photos.homeIntro')}</p>
          </div>
          <Link className="btn btn--ghost home-photos__more" to={l('/vos-galets')}>{t('photos.seeAll')} →</Link>
        </div>
        <PhotoGallery photos={photos} />
        <div className="home-photos__foot"><Link className="btn btn--ghost" to={l('/vos-galets')}>{t('photos.seeAll')} →</Link></div>
      </div>
    </section>
  );
}
