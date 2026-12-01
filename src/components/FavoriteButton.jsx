import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFavorites } from '../context/FavoritesContext.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Cœur « favori » : réservé aux comptes connectés (sinon on propose de se connecter)
export default function FavoriteButton({ productId, name, className = '' }) {
  const { t, l } = useI18n();
  const { user } = useAuth();
  const fav = useFavorites();
  const navigate = useNavigate();
  const on = fav.has(productId);

  const click = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { navigate(l('/connexion')); return; }
    fav.toggle(productId);
  };

  return (
    <button type="button" className={`fav ${on ? 'is-on' : ''} ${className}`} onClick={click} aria-pressed={on}
      aria-label={on ? t('fav.remove', { name }) : t('fav.add', { name })}
      title={user ? undefined : t('fav.loginHint')}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 2.8 5 6.3 5c2 0 3.5 1.1 4.2 2.4h3C14.2 6.1 15.7 5 17.7 5c3.5 0 5.4 3.6 3.9 6.9C19.5 16.4 12 21 12 21z"
          fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
