// « Vus récemment » : les derniers galets consultés, gardés seulement dans le navigateur du visiteur (pas de donnée personnelle)
const KEY = 'dab-recent';
const MAX = 8;
const listeners = new Set();

export function recentProducts() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** À l'ouverture d'une fiche : le produit passe en tête de liste */
export function rememberViewed(p) {
  if (!p?.id) return;
  const entry = { id: p.id, name: p.name, nameEn: p.translations?.en?.name ?? null, price: p.price, image: p.images?.[0]?.src ?? null, soldOut: !(p.stock > 0) };
  const list = [entry, ...recentProducts().filter((x) => x.id !== p.id)].slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* stockage indisponible */ }
  listeners.forEach((l) => l(list));
}

export const onRecentChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
