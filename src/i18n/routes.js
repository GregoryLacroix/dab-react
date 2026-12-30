// Table des adresses : la version française est la référence (celle utilisée partout dans le code),
// la version anglaise vit sous /en. Ce fichier ne dépend de rien : le script du plan du site le lit aussi.
export const LANGS = ['fr', 'en'];
export const DEFAULT_LANG = 'fr';

export const ROUTES = [
  { key: 'home',    fr: '/',                              en: '/en' },
  { key: 'shop',    fr: '/produits',                      en: '/en/shop' },
  { key: 'product', fr: '/produits/:id',                  en: '/en/shop/:id' },
  { key: 'quote',   fr: '/devis',                         en: '/en/quote' },          // demande de devis (fresques)
  { key: 'quotePay',fr: '/devis/:token',                  en: '/en/quote/:token' },   // page du devis reçue par e-mail
  { key: 'gallery', fr: '/realisations',                  en: '/en/gallery' },        // galerie des fresques réalisées
  { key: 'workshops', fr: '/ateliers',                   en: '/en/workshops' },      // ateliers de peinture : dates et réservation
  { key: 'workshop',  fr: '/ateliers/:id',               en: '/en/workshops/:id' },  // une session : détail, réservation, liste d'attente
  { key: 'nameStones', fr: '/mon-prenom-en-galets',         en: '/en/my-name-in-pebbles' },      // mon prénom en galets (activable)
  { key: 'coloring',   fr: '/coloriage',                   en: '/en/coloring' },               // coloriage mandala en ligne (activable)
  { key: 'mandala',    fr: '/mon-mandala',                 en: '/en/my-mandala' },              // mon mandala unique : prénom -> mandala de points (activable)
  { key: 'colorMatch', fr: '/assortir',                    en: '/en/match-my-home' },           // assortir à mon intérieur : couleurs d'une photo -> galets (activable)
  { key: 'ricochetChallenge', fr: '/defi-ricochets',       en: '/en/stone-skipping' },          // défi ricochets du mois : jeu, classement, règlement (activable)
  { key: 'hiddenPebble', fr: '/galet-cache',                en: '/en/hidden-pebble' },           // jeu du galet caché : indice et règlement (activable)
  { key: 'poll',     fr: '/vote',                          en: '/en/vote' },                    // vote du prochain motif (activable)
  { key: 'giftFinder', fr: '/trouver-un-cadeau',            en: '/en/gift-finder' },             // trouveur de cadeau (activable)
  { key: 'withdrawal', fr: '/retractation',               en: '/en/withdrawal' },              // « Renoncer au contrat ici » (obligatoire, sans compte)
  { key: 'progress',  fr: '/carnet/:token',               en: '/en/progress/:token' },         // carnet de suivi d'une création (lien secret)
  { key: 'giftMessageWrite', fr: '/message/ecrire/:ref/:key', en: '/en/message/write/:ref/:key' }, // galet message : rédaction (lien signé)
  { key: 'giftMessage', fr: '/message/:token',            en: '/en/message/:token' },          // galet message : page du destinataire (QR code)
  { key: 'certificate', fr: '/certificat/:code',             en: '/en/certificate/:code' },      // certificat d'authenticité (QR code)
  { key: 'travelers', fr: '/galets-voyageurs',            en: '/en/travelling-pebbles' },        // galets voyageurs (activable)
  { key: 'traveler',  fr: '/galet-voyageur/:code',         en: '/en/travelling-pebble/:code' },   // page du QR code d'un galet
  { key: 'customerPhotos', fr: '/vos-galets',             en: '/en/your-pebbles' },   // photos des clients (activable dans l'admin)
  { key: 'blog',     fr: '/blog',                        en: '/en/blog' },           // blog de l'atelier (activable dans l'admin)
  { key: 'blogPost', fr: '/blog/:slug',                  en: '/en/blog/:slug' },     // un article
  { key: 'agenda',  fr: '/agenda',                        en: '/en/events' },         // marchés et salons (activable dans l'admin)
  { key: 'about',   fr: '/a-propos',                      en: '/en/about' },          // page « À propos » (activable dans l'admin)
  { key: 'faq',     fr: '/faq',                           en: '/en/faq' },            // questions fréquentes
  { key: 'tracking',fr: '/suivi-commande',                en: '/en/order-tracking' }, // suivre une commande (numéro + e-mail)
  { key: 'giftCard',fr: '/carte-cadeau',                  en: '/en/gift-card' },      // achat d'une carte cadeau (+ retour de Stripe)
  { key: 'cart',    fr: '/panier',                        en: '/en/cart' },
  { key: 'order',   fr: '/commande',                      en: '/en/order' }, // retour de Stripe après le paiement
  { key: 'contact', fr: '/contact',                       en: '/en/contact' },
  { key: 'login',   fr: '/connexion',                     en: '/en/login' },
  { key: 'forgot',  fr: '/mot-de-passe-oublie',          en: '/en/forgot-password' },
  { key: 'reset',   fr: '/nouveau-mot-de-passe',          en: '/en/reset-password' }, // lien reçu par e-mail
  { key: 'twofactor', fr: '/connexion/verification',      en: '/en/login/verification' }, // code de double authentification (après Google)
  { key: 'oauth',   fr: '/connexion/retour',              en: '/en/login/callback' }, // retour de Google / Facebook
  { key: 'register',fr: '/inscription',                   en: '/en/register' },
  { key: 'account', fr: '/mon-compte',                    en: '/en/account' },
  { key: 'favorites', fr: '/favoris',                     en: '/en/favorites' },      // produits mis de côté (compte connecté)
  { key: 'legal',   fr: '/mentions-legales',              en: '/en/legal-notice' },
  { key: 'privacy', fr: '/politique-de-confidentialite',  en: '/en/privacy-policy' },
  { key: 'terms',   fr: '/conditions-generales-de-vente', en: '/en/terms-and-conditions' },
  { key: 'error',   fr: '/erreur-serveur',                en: '/en/server-error' },
];

// Paramètres d'adresse qui changent de nom d'une langue à l'autre (?categorie=… / ?category=…)
const QUERY = { fr: { category: 'categorie' }, en: { categorie: 'category' } };

export const isEnglishPath = (pathname) => pathname === '/en' || pathname.startsWith('/en/');
export const langFromPath = (pathname) => (isEnglishPath(pathname) ? 'en' : 'fr');

const toRegex = (pattern) => new RegExp(`^${pattern.replace(/:[^/]+/g, '([^/]+)')}/?$`);
const MATCHERS = ROUTES.flatMap((r) => LANGS.map((lang) => ({ ...r, lang, re: toRegex(r[lang]) })));

/** Convertit une adresse (avec ?requête et #ancre éventuels) d'une langue à l'autre. Les adresses inconnues (/admin, liens externes…) ne changent pas. */
export function convertPath(path, to) {
  if (typeof path !== 'string' || !path.startsWith('/')) return path;
  const [, pathname, rest = ''] = path.match(/^([^?#]*)(.*)$/);
  const m = MATCHERS.find((x) => x.re.test(pathname));
  if (!m) return path;
  const values = pathname.match(m.re).slice(1);
  let i = 0;
  const target = m[to === 'en' ? 'en' : 'fr'].replace(/:[^/]+/g, () => values[i++]);
  let query = rest;
  const rename = QUERY[to === 'en' ? 'en' : 'fr'];
  if (rest.startsWith('?')) {
    const hashAt = rest.indexOf('#');
    const q = new URLSearchParams(hashAt === -1 ? rest.slice(1) : rest.slice(1, hashAt));
    const renamed = new URLSearchParams();
    for (const [k, v] of q) renamed.append(rename[k] ?? k, v);
    const s = renamed.toString();
    query = (s ? `?${s}` : '') + (hashAt === -1 ? '' : rest.slice(hashAt));
  }
  return target + query;
}

/** Adresse française de référence à partir d'une adresse dans n'importe quelle langue */
/** Clé de route et paramètre (:id…) d'une adresse, ex. { key: 'product', param: '12' } ; null si inconnue */
export function routeOf(pathname) {
  const m = MATCHERS.find((x) => x.re.test(pathname));
  return m ? { key: m.key, param: pathname.match(m.re)[1] ?? null } : null;
}

export const toFrench = (path) => convertPath(path, 'fr');
/** Adresse dans la langue demandée, à partir d'une adresse française de référence */
export const localizePath = (path, lang) => (lang === 'en' ? convertPath(path, 'en') : path);
