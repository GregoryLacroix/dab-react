import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';

const FavoritesContext = createContext(null);

// Favoris du compte connecté : identifiants chargés à la connexion, mise à jour immédiate à l'écran puis envoyée à l'API (annulée si elle échoue)
export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const [ids, setIds] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!user) { setIds([]); return undefined; }
    let alive = true;
    api.account.favorites().then((res) => { if (alive) setIds(res.ids ?? []); }, () => {});
    return () => { alive = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(async (productId) => {
    const was = ids.includes(productId);
    setFailed(false);
    setIds((cur) => (was ? cur.filter((i) => i !== productId) : [productId, ...cur]));
    try {
      await (was ? api.account.removeFavorite(productId) : api.account.addFavorite(productId));
    } catch {
      setIds((cur) => (was ? [productId, ...cur] : cur.filter((i) => i !== productId)));
      setFailed(true);
    }
  }, [ids]);

  const value = useMemo(() => ({
    ids, count: ids.length, failed, toggle,
    has: (id) => ids.includes(id),
    // Après une suppression depuis la page « Favoris », garde la liste synchronisée
    forget: (id) => setIds((cur) => cur.filter((i) => i !== id)),
  }), [ids, failed, toggle]);

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
