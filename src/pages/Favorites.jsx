import { Navigate } from 'react-router-dom';
import ProductCard from '../components/ui/ProductCard.jsx';
import Reveal from '../components/effects/Reveal.jsx';
import Button from '../components/ui/Button.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { ServerErrorView } from '../components/ui/ErrorPages.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFavorites } from '../context/FavoritesContext.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Mes favoris » : les produits mis de côté par la personne connectée
export default function Favorites() {
  const { t, l } = useI18n();
  const { user, loading } = useAuth();
  const { ids, failed } = useFavorites();
  const { data, error, loading: busy, reload } = useQuery(() => (user ? api.account.favorites() : Promise.resolve(null)), [user?.id]);
  useSeo({ title: t('fav.title'), path: '/favoris', noindex: true });

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={l('/connexion')} replace />;
  if (error) return <ServerErrorView error={error} onRetry={reload} />;
  if (busy || !data) return <PageLoader />;

  // Un cœur retiré sur cette page disparaît tout de suite ; l'ordre reste celui de l'API (plus récent d'abord)
  const items = data.items.filter((p) => ids.includes(p.id));

  return (
    <section className="section">
      <div className="container">
        <h1>{t('fav.title')}</h1>
        <p className="lead">{t('fav.intro')}</p>
        {failed && <p className="notice notice--error" role="alert">{t('fav.error')}</p>}
        {items.length === 0 ? (
          <div className="fav-empty">
            <p>{t('fav.empty')}</p>
            <Button to={l('/produits')}>{t('fav.browse')}</Button>
          </div>
        ) : (
          <div className="product-grid">
            {items.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 90}><ProductCard product={p} /></Reveal>)}
          </div>
        )}
      </div>
    </section>
  );
}
