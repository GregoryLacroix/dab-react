// Personnalisation d'un produit : texte à peindre (prénom…) et/ou couleur au choix, avec un supplément éventuel.
export const isCustomizable = (p) => !!p?.customName || (p?.customColors?.length ?? 0) > 0;

/** Prix unitaire à payer : prix + supplément (le serveur recalcule de toute façon) */
export const unitPrice = (p) => Math.round(((p?.price ?? 0) + (isCustomizable(p) ? (p?.customSurcharge ?? 0) : 0)) * 100) / 100;

/** Libellé d'une couleur dans la langue du site (la couleur est enregistrée avec son nom français) */
export const colorLabel = (p, fr, lang) => {
  const c = p?.customColors?.find((x) => x.fr === fr);
  return c ? (lang === 'en' ? c.en : c.fr) : fr;
};

/** « Texte : Léa · Couleur : Bleu » pour une ligne du panier */
export const customSummary = (item, t, lang) => {
  if (!item?.custom) return '';
  const parts = [];
  if (item.custom.name) parts.push(`${t('custom.text')} : ${item.custom.name}`);
  if (item.custom.color) parts.push(`${t('custom.color')} : ${colorLabel(item, item.custom.color, lang)}`);
  return parts.join(' · ');
};

/** Clé d'une ligne du panier : même produit + mêmes options = même ligne */
export const lineKey = (id, custom) => (custom && (custom.name || custom.color) ? `${id}:${custom.name ?? ''}|${custom.color ?? ''}` : String(id));
