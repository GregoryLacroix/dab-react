import { createContext, useContext, useEffect, useReducer, useMemo, useState } from 'react';

import { maxQty, soldOut } from '../services/stock.js';
import { isCustomizable, lineKey, unitPrice } from '../services/custom.js';

const CartContext = createContext(null);

// Le panier survit à l'aller-retour chez Stripe (et à un rechargement de page) grâce au stockage de SESSION du navigateur :
// il disparaît à la fermeture de l'onglet et ne contient que les produits, options et quantités. Nécessaire au service demandé : pas de consentement requis.
const KEY = 'dab-cart';
const load = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return Array.isArray(saved)
      ? saved.filter((i) => i && Number.isInteger(i.id) && Number.isInteger(i.qty) && i.qty > 0).map((i) => ({ ...i, key: i.key ?? lineKey(i.id, i.custom) }))
      : [];
  } catch {
    return [];
  }
};

// Quantité déjà dans le panier pour ce produit (toutes options confondues) : le stock est partagé entre les lignes
const usedQty = (items, id, exceptKey) => items.filter((i) => i.id === id && i.key !== exceptKey).reduce((n, i) => n + i.qty, 0);

function reducer(items, action) {
  switch (action.type) {
    case 'add': {
      const p = action.product;
      if (soldOut(p)) return items; // pièce vendue : jamais dans le panier
      if (isCustomizable(p) && !action.custom) return items; // une pièce personnalisable se choisit sur sa fiche
      const key = lineKey(p.id, action.custom);
      if (usedQty(items, p.id) >= maxQty(p)) return items;
      const found = items.find((i) => i.key === key);
      // Pièces uniques : la quantité ne dépasse pas le stock (le serveur vérifie de toute façon)
      return found
        ? items.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        // « Mon prénom en galets » : la ligne vaut le prix d'un galet × le nombre de galets (comme sur le serveur)
        : [...items, { ...p, price: action.custom?.letters ? Math.round(unitPrice(p) * action.custom.letters.count * 100) / 100 : unitPrice(p), custom: action.custom ?? null, key, qty: 1 }];
    }
    case 'setQty':
      return items.map((i) => (i.key === action.key ? { ...i, qty: Math.min(Math.max(1, maxQty(i) - usedQty(items, i.id, i.key)), Math.max(1, action.qty)) } : i));
    case 'remove':
      return items.filter((i) => i.key !== action.key);
    case 'clear':
      return [];
    default:
      return items;
  }
}

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(reducer, undefined, load);
  const [drawer, setDrawer] = useState(false); // mini-panier latéral, ouvert après un ajout
  useEffect(() => {
    try {
      if (items.length) sessionStorage.setItem(KEY, JSON.stringify(items)); else sessionStorage.removeItem(KEY);
    } catch { /* stockage indisponible (navigation privée stricte) : le panier reste en mémoire */ }
  }, [items]);
  const value = useMemo(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      total: items.reduce((n, i) => n + i.qty * i.price, 0),
      drawer,
      openDrawer: () => setDrawer(true),
      closeDrawer: () => setDrawer(false),
      // custom = { name, color } pour un produit personnalisable
      add: (product, custom = null) => { dispatch({ type: 'add', product, custom }); if (!soldOut(product) && (!isCustomizable(product) || custom)) setDrawer(true); },
      setQty: (key, qty) => dispatch({ type: 'setQty', key, qty }),
      remove: (key) => dispatch({ type: 'remove', key }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [items, drawer]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
