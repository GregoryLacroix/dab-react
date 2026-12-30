// Personnalisation d'un produit : texte à peindre (prénom…) et/ou couleur au choix, avec un supplément éventuel.
export const isCustomizable = (p) => !!p?.customName || (p?.customColors?.length ?? 0) > 0 || !!p?.mystery;
/** Supplément payant : texte ou couleur seulement (le galet mystère n'en a pas) */
const hasSurcharge = (p) => !!p?.customName || (p?.customColors?.length ?? 0) > 0;

/** Prix unitaire à payer : prix + supplément (le serveur recalcule de toute façon) */
export const unitPrice = (p) => Math.round(((p?.price ?? 0) + (hasSurcharge(p) ? (p?.customSurcharge ?? 0) : 0)) * 100) / 100;

/** Libellé d'une couleur dans la langue du site (la couleur est enregistrée avec son nom français) */
export const colorLabel = (p, fr, lang) => {
  const c = p?.customColors?.find((x) => x.fr === fr);
  return c ? (lang === 'en' ? c.en : c.fr) : fr;
};

/** Libellé d'un thème mystère dans la langue du site (enregistré avec son nom français) */
export const themeLabel = (themes, fr, lang) => {
  const th = themes?.find((x) => x.label === fr);
  return th ? `${th.emoji ? `${th.emoji} ` : ''}${(lang === 'en' && th.labelEn) || th.label}` : fr;
};

/** « Texte : Léa · Couleur : Bleu · Thème mystère : Animaux » pour une ligne du panier */
export const customSummary = (item, t, lang, themes = []) => {
  if (!item?.custom) return '';
  const parts = [];
  if (item.custom.theme) parts.push(`${t('mystery.theme')} : ${themeLabel(themes, item.custom.theme, lang)}`);
  if (item.custom.note) parts.push(`${t('mystery.note')} : ${item.custom.note}`);
  if (item.custom.name) parts.push(`${t('custom.text')} : ${item.custom.name}`);
  if (item.custom.color) parts.push(`${t('custom.color')} : ${colorLabel(item, item.custom.color, lang)}`);
  const g = item.custom.letters; // « Mon prénom en galets »
  if (g) parts.push(`${t('ns.cartLabel')} : ${g.text} (${t('ns.stones', { count: g.count })}) · ${t(`ns.pal.${g.palette}`)} · ${t(`ns.font.${g.font ?? 'ronde'}`)}`);
  const m = item.custom.mandala; // « Mon mandala unique »
  if (m) parts.push([`${t('md.cartLabel')} : ${m.name}`, m.date && new Date(`${m.date}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR'), `${t(`md.pal.${m.palette}`)}, ${t('md.cartStone')} ${t(`md.stone.${m.stone}`).toLowerCase()}`].filter(Boolean).join(' · '));
  return parts.join(' · ');
};

/** Clé d'une ligne du panier : même produit + mêmes options = même ligne */
export const lineKey = (id, custom) => {
  if (custom?.mandala) { const m = custom.mandala; return `${id}:mandala|${m.name}|${m.date ?? ''}|${m.palette}|${m.stone}`; }
  if (custom?.letters) { const g = custom.letters; return `${id}:letters|${g.text}|${g.palette}|${g.decor}|${g.font ?? 'ronde'}`; }
  return custom && (custom.name || custom.color || custom.theme)
    ? `${id}:${custom.name ?? ''}|${custom.color ?? ''}|${custom.theme ?? ''}|${custom.note ?? ''}` : String(id);
};

/** Produits « galet mandala » (Options du site) : ils se commandent depuis la page « Mon mandala unique » */
export const mandalaIds = (content) => (content?.features?.mandala === false ? [] : (content?.mandalaProducts ?? []).map(Number));
export const isMandalaProduct = (p, content) => !!p && mandalaIds(content).includes(Number(p.id));
/** Produits « galet lettre » (Options du site) : vendus au galet depuis « Mon prénom en galets » */
export const letterIds = (content) => (content?.features?.nameStones === false ? [] : (content?.letterProducts ?? []).map(Number));
export const isLetterProduct = (p, content) => !!p && letterIds(content).includes(Number(p.id));
