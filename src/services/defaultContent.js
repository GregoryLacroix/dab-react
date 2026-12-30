// Textes affichés tant que l'API n'a pas répondu (ou si elle est injoignable).
// Les vrais textes viennent de GET /api/content et se modifient dans le back-office.
/** Blocs de la page d'accueil, dans l'ordre par défaut */
export const HOME_SECTION_IDS = ['pebbleOfMonth', 'latest', 'poll', 'hiddenPebble', 'ricochet', 'giftFinder', 'paintStory', 'photos', 'reviews', 'travelers', 'trust', 'nextMarket', 'band'];

export const DEFAULT_CONTENT = {
  hero: {
    title: 'Des galets peints à la main, des murs qui prennent vie.',
    text: 'Chaque galet est peint à la main et verni, chaque fresque est pensée pour votre mur. Choisissez une pièce unique ou demandez la vôtre.',
    primaryLabel: 'Voir la boutique', primaryTo: '/produits',
    secondaryLabel: 'Demander une fresque', secondaryTo: '/devis',
  },
  marquee: ['Peinture sur galet', 'Fresque murale', 'Boutique en ligne'],
  // Bandeau de réassurance (un titre vide masque l'élément)
  trust: {
    enabled: true,
    items: [
      { icon: 'hand', title: 'Peint à la main', text: 'Chaque pièce est unique', titleEn: 'Hand-painted', textEn: 'Every piece is unique' },
      { icon: 'varnish', title: 'Vernis protecteur', text: 'Une peinture faite pour durer', titleEn: 'Protective varnish', textEn: 'Paint made to last' },
      { icon: 'ship', title: 'Expédition soignée', text: 'Colis protégé, suivi par e-mail', titleEn: 'Careful shipping', textEn: 'Protected parcel, tracked by e-mail' },
      { icon: 'pay', title: 'Paiement sécurisé', text: 'Par carte, via Stripe', titleEn: 'Secure payment', textEn: 'By card, through Stripe' },
    ],
  },
  // Message temporaire en haut de l'accueil (Noël, Saint-Valentin…) : désactivé par défaut
  announcement: {
    enabled: false, theme: 'christmas',
    title: 'Bientôt Noël !', text: 'Découvrez nos galets spéciaux fêtes : de jolis cadeaux uniques, peints à la main.',
    titleEn: 'Christmas is coming!', textEn: 'Discover our festive pebbles: lovely unique gifts, hand-painted.',
    ctaLabel: 'Découvrir', ctaLabelEn: 'Discover', to: '/produits', startsAt: '', endsAt: '',
  },
  // Page « À propos » (masquée tant qu'elle n'est pas activée dans le back-office)
  about: {
    enabled: false,
    title: 'À propos', lead: 'Des galets et des murs peints à la main, un par un.',
    text: 'Chaque galet est peint à la main à l’acrylique, puis verni pour durer. Chaque pièce est unique.\n\nLes fresques murales sont pensées pour votre mur : on échange sur votre projet, puis je peins sur place.',
    titleEn: 'About', leadEn: 'Pebbles and walls painted by hand, one at a time.',
    textEn: 'Every pebble is hand-painted in acrylic, then varnished to last. Every piece is unique.\n\nMurals are designed for your wall: we talk about your project, then I paint on site.',
    image: '', signature: '',
  },
  // Galet de l'accueil : 'animation' (peinture au scroll) ou 'photos' (une photo par étape)
  storyView: { mode: 'animation', images: ['', '', ''] },
  // Fonctionnalités activables depuis le back-office
  features: { quotes: true, workshops: true, realisations: true, agenda: false, blog: false, customerPhotos: false, referral: false, travelers: false, certificates: false, giftFinder: false, progress: false, mystery: false, reminders: false, monthlyPebble: false, muralSimulator: false, giftMessages: false, collection: false, polls: false, vacation: false, animations: true, seasonal: false, realSize: true, colorFilter: true, showcase: true, reviewsAutoplay: true, stickyBuy: true, recentlyViewed: true, heroInteractive: true, quickView: true, ricochet: true, hiddenPebble: false, ricochetChallenge: false, colorMatch: true, staging: true, mandala: true, coloring: true, nameStones: true },
  hiddenPebble: { winners: 5, amount: 5, minOrder: 25, validDays: 30, page: 'auto' }, // galet caché : gagnants par semaine, bon, minimum, validité, cachette
  ricochetChallenge: { winners: 1, amount: 10, minOrder: 25, validDays: 30, dailyThrows: 10 }, // défi ricochets : gagnants du mois, bon, minimum, validité, lancers comptés par jour
  mandalaProducts: [], // « Mon mandala unique » : produits (tailles) commandables depuis sa page
  seasonMode: 'auto', // touche de saison : « auto » = selon la date, ou winter / spring / autumn
  muralSimulator: { intro: '', introEn: '', motifs: [] },
  reminders: { intro: '', introEn: '' },
  giftMessages: { voice: true, maxSeconds: 60, intro: '', introEn: '' },
  collection: { rewards: { collector: 0, bigCollector: 0 }, disabled: [] },
  seo: { description: '', descriptionEn: '' }, // description de l'accueil pour Google (vide : texte par défaut)
  // Page d'accueil : ordre et affichage des blocs (réglables dans le back-office → Page d'accueil)
  homeSections: HOME_SECTION_IDS.map((id) => ({ id, visible: true })),
  // Galet mystère : thèmes et textes viennent de l'API (SiteContent)
  mystery: { intro: '', introEn: '', askNote: true, themes: [] },
  // Trouveur de cadeau : les questions par défaut viennent de l'API (SiteContent)
  giftFinder: { title: 'Trouver le cadeau idéal', titleEn: 'Find the perfect gift', intro: '', introEn: '', askBudget: true, askPersonalized: true, questions: [] },
  // Certificats d'authenticité : technique par défaut et signature
  certificate: { technique: 'Peint à la main à l’acrylique, détails au feutre Posca, vernis de protection.', signature: 'Ambre' },
  // Parrainage : remise du filleul (%), minimum de commande (€), bon offert au parrain (€)
  referral: { percent: 10, minOrder: 30, reward: 5 },
  // Emballage cadeau (option payante au panier, avec petit message)
  giftWrap: { enabled: false, price: 3 },
  bundles: { enabled: false, tiers: [{ minQty: 3, percent: 10 }, { minQty: 5, percent: 15 }] },
  story: [
    { title: 'Le galet nu', text: 'Je choisis une pierre sur la plage. Sa forme décide du motif.' },
    { title: 'Les couleurs prennent forme', text: 'À l’acrylique, couche après couche, les fleurs, les mandalas et les points apparaissent.' },
    { title: 'Le vernis', text: 'Un vernis brillant protège la peinture. Votre galet est prêt à vivre chez vous.' },
  ],
  slider: { enabled: true, mode: 'auto', count: 5, delay: 5, productIds: [] },
  latest: { title: 'Les dernières créations', count: 3 },
  // Zoom des photos (fiche produit) : réglé dans le back-office, « Contenu du site »
  zoom: { lens: true, lensLevel: 2.5, fullLevel: 2.5 },
  blocks: [
    { title: 'Peinture sur galet', text: 'Des galets ramassés, peints à l’acrylique, vernis pour durer. Chacun est unique.', cta: 'Voir les galets', to: '/produits?categorie=galets' },
    { title: 'Fresque murale', text: 'Intérieur ou extérieur : on échange sur votre projet, puis je peins sur place.', cta: 'Demander un devis', to: '/devis' },
  ],
  contact: {
    title: 'Contactez-nous',
    text: 'Une question sur un galet, une commande sur mesure ou une fresque ? Écrivez-nous, nous répondons en général sous 48 h ouvrées.',
    email: 'contact@dab-boutique.fr',
    instagram: 'https://www.instagram.com/piloute_s/',
  },
  // Informations légales : à compléter dans le back-office (Contenu du site). Elles alimentent les pages légales.
  legal: {
    company: '', status: '', siret: '', address: '', email: '', phone: '', publisher: '',
    host: '', hostAddress: '', mediator: '',
    vatNote: 'Les prix sont indiqués en euros, toutes taxes comprises (TTC).',
    deliveryDelay: '1 à 2 semaines après la commande pour les galets en stock',
    shippingTerms: 'Les frais de livraison sont indiqués avant la validation de la commande.',
  },
  comingSoon: {
    enabled: false,
    title: 'Bientôt disponible',
    text: 'La boutique de galets peints à la main et de décoration murale ouvre très prochainement. Revenez nous voir !',
    date: '', autoOpen: false,
  },
  footer: { text: 'Les galets d’Ambre – Peinture sur galets & décoration murale' },
};

/** Réglages du zoom, complétés par les valeurs par défaut (une API plus ancienne n'envoie pas encore `zoom`) */
/** Réglage du galet de l'accueil, complété par les valeurs par défaut (une API plus ancienne n'envoie pas encore `storyView`) */
export const storyViewSettings = (v) => ({ ...DEFAULT_CONTENT.storyView, ...v, images: [0, 1, 2].map((i) => v?.images?.[i] ?? '') });
export const zoomSettings = (zoom) => ({ ...DEFAULT_CONTENT.zoom, ...zoom });

// Version anglaise des textes par défaut. Les liens (`to`), l'e-mail, Instagram, le slider et les champs légaux ne sont pas des textes à traduire.
export const DEFAULT_CONTENT_EN = {
  hero: {
    title: 'Hand-painted pebbles, walls that come to life.',
    text: 'Every pebble is painted by hand and varnished, every mural is designed for your wall. Choose a unique piece or ask for one of your own.',
    primaryLabel: 'Browse the shop', secondaryLabel: 'Request a mural',
  },
  marquee: ['Pebble painting', 'Wall murals', 'Online shop'],
  story: [
    { title: 'The bare pebble', text: 'I choose a stone on the beach. Its shape decides the design.' },
    { title: 'Colours take shape', text: 'In acrylic, layer after layer, flowers, mandalas and dots appear.' },
    { title: 'The varnish', text: 'A glossy varnish protects the paint. Your pebble is ready to make itself at home.' },
  ],
  latest: { title: 'Latest creations' },
  blocks: [
    { title: 'Pebble painting', text: 'Pebbles gathered by hand, painted in acrylic and varnished to last. Each one is unique.', cta: 'See the pebbles' },
    { title: 'Wall murals', text: 'Indoors or outdoors: we talk through your project, then I paint on site.', cta: 'Request a quote' },
  ],
  contact: {
    title: 'Get in touch',
    text: 'A question about a pebble, a made-to-measure order or a mural? Write to us — we usually reply within 48 working hours.',
  },
  legal: {
    vatNote: 'Prices are shown in euros, including all taxes (VAT).',
    deliveryDelay: '1 to 2 weeks after ordering for pebbles in stock',
    shippingTerms: 'Delivery costs are shown before the order is confirmed.',
  },
  comingSoon: {
    title: 'Coming soon',
    text: 'Our shop of hand-painted pebbles and wall decor opens very soon. Come back and visit us!',
  },
  footer: { text: 'Les galets d’Ambre – Pebble painting & wall decor' },
};

// Parcourt le contenu reçu de l'API en parallèle des textes par défaut : tout texte encore identique au texte français par défaut
// passe en anglais ; un texte modifié dans le back-office est conservé tel quel (français) tant qu'il n'a pas de version anglaise.
function swap(actual, fr, en) {
  if (typeof fr === 'string') return actual === fr && typeof en === 'string' ? en : actual;
  if (Array.isArray(fr)) return Array.isArray(actual) ? actual.map((a, i) => (i < fr.length ? swap(a, fr[i], en?.[i]) : a)) : actual;
  if (fr && typeof fr === 'object' && actual && typeof actual === 'object') {
    const out = { ...actual };
    for (const k of Object.keys(fr)) if (k in actual) out[k] = swap(actual[k], fr[k], en?.[k]);
    return out;
  }
  return actual;
}
const merge = (base, over) => {
  if (Array.isArray(over)) return over.map((o, i) => (base?.[i] && typeof o === 'object' ? merge(base[i], o) : o));
  if (over && typeof over === 'object' && base && typeof base === 'object' && !Array.isArray(base)) {
    const out = { ...base };
    for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
    return out;
  }
  return over ?? base;
};

/**
 * Contenu du site dans la langue demandée.
 * 1. textes par défaut non modifiés -> version anglaise ;
 * 2. si l'API renvoie un objet `en` dans le contenu (ex. { hero: { title: '…' } }), il l'emporte sur le reste.
 */
export function localizeContent(content, lang) {
  if (lang !== 'en' || !content) return content;
  const { en, ...rest } = content;
  return en ? merge(swap(rest, DEFAULT_CONTENT, DEFAULT_CONTENT_EN), en) : swap(rest, DEFAULT_CONTENT, DEFAULT_CONTENT_EN);
}

/** Compléments par défaut pour une API plus ancienne qui n'enverrait pas encore `trust` / `about` */
export const withContentDefaults = (c) => ({
  ...c,
  trust: { ...DEFAULT_CONTENT.trust, ...c?.trust, items: DEFAULT_CONTENT.trust.items.map((d, i) => ({ ...d, ...c?.trust?.items?.[i] })) },
  about: { ...DEFAULT_CONTENT.about, ...c?.about },
  announcement: { ...DEFAULT_CONTENT.announcement, ...c?.announcement },
  referral: { ...DEFAULT_CONTENT.referral, ...c?.referral },
  certificate: { ...DEFAULT_CONTENT.certificate, ...c?.certificate },
  giftFinder: { ...DEFAULT_CONTENT.giftFinder, ...c?.giftFinder },
  mystery: { ...DEFAULT_CONTENT.mystery, ...c?.mystery },
  reminders: { ...DEFAULT_CONTENT.reminders, ...c?.reminders },
  muralSimulator: { ...DEFAULT_CONTENT.muralSimulator, ...c?.muralSimulator },
  giftMessages: { ...DEFAULT_CONTENT.giftMessages, ...c?.giftMessages },
  seo: { ...DEFAULT_CONTENT.seo, ...c?.seo },
  collection: { ...DEFAULT_CONTENT.collection, ...c?.collection, rewards: { ...DEFAULT_CONTENT.collection.rewards, ...c?.collection?.rewards } },
  homeSections: homeSections(c?.homeSections),
  features: { ...DEFAULT_CONTENT.features, ...c?.features },
  giftWrap: { ...DEFAULT_CONTENT.giftWrap, ...c?.giftWrap },
  bundles: { ...DEFAULT_CONTENT.bundles, ...c?.bundles, tiers: c?.bundles?.tiers ?? DEFAULT_CONTENT.bundles.tiers },
});

/** Ordre enregistré, nettoyé : blocs inconnus ignorés, nouveaux blocs ajoutés à la fin (affichés) */
export function homeSections(saved) {
  const list = Array.isArray(saved) ? saved.filter((x) => HOME_SECTION_IDS.includes(x?.id)) : [];
  const seen = new Set(list.map((x) => x.id));
  const out = list.map((x) => ({ id: x.id, visible: x.visible !== false }));
  // Nouveau bloc : placé juste après celui qui le précède dans l'ordre par défaut (sinon en tête)
  HOME_SECTION_IDS.forEach((id, i) => {
    if (seen.has(id)) return;
    const after = out.findIndex((x) => x.id === HOME_SECTION_IDS[i - 1]);
    out.splice(after + 1, 0, { id, visible: true });
    seen.add(id);
  });
  return out;
}
