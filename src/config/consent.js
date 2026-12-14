// Services OPTIONNELS soumis au consentement (cookies / traceurs non indispensables).
// Aujourd'hui le site n'en utilise AUCUN : pas de mesure d'audience, pas de publicité, polices hébergées sur le site.
// Tant que cette liste est vide, aucune bannière n'est affichée (elle serait inutile).
// Pour ajouter un service, ajoutez-le ici : son script ne se chargera qu'APRÈS le "oui" du visiteur.
//
// Exemple (mesure d'audience) :
// {
//   id: 'audience',
//   label: { fr: 'Mesure d’audience', en: 'Audience measurement' },   // une simple chaîne fonctionne aussi
//   description: { fr: 'Statistiques de fréquentation pour améliorer le site.', en: 'Visit statistics to help us improve the site.' },
//   enable: () => {
//     const s = document.createElement('script');
//     s.src = 'https://matomo.exemple.fr/matomo.js';
//     s.async = true;
//     document.head.appendChild(s);
//   },
// },

// Google Analytics 4 : activé seulement si VITE_GA_ID (G-XXXXXXXXXX) est renseigné dans .env.production,
// et chargé seulement après l'accord du visiteur. Le back-office n'est jamais mesuré.
const GA_ID = import.meta.env.VITE_GA_ID;

const googleAnalytics = {
  id: 'audience',
  label: { fr: 'Mesure d’audience (Google Analytics)', en: 'Audience measurement (Google Analytics)' },
  description: {
    fr: 'Statistiques de fréquentation anonymes pour comprendre quelles pages vous intéressent et améliorer le site.',
    en: 'Anonymous visit statistics to understand which pages interest you and improve the site.',
  },
  cookies: '_ga, _ga_*',
  duration: { fr: '13 mois maximum', en: '13 months at most' },
  enable: () => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
    window.gtag('js', new Date());
    // Pages vues envoyées à la main à chaque changement de page (voir trackPageView), pas de signaux publicitaires
    window.gtag('config', GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 13 * 30 * 86400 });
    const s = document.createElement('script');
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    s.async = true;
    document.head.appendChild(s);
    trackPageView();
  },
  // Accord refusé ou retiré : on efface les cookies Google Analytics déjà posés
  cleanup: () => {
    const host = window.location.hostname.replace(/^www\./, '');
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => n === '_ga' || n.startsWith('_ga_')).forEach((n) => {
      for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    });
  },
};

// Page vue (appelée à chaque changement de page du site public ; sans effet tant que le visiteur n'a pas accepté)
let lastPage = null;
export function trackPageView() {
  if (typeof window.gtag !== 'function' || lastPage === window.location.href) return; // pas de doublon
  lastPage = window.location.href;
  window.gtag('event', 'page_view', { page_location: window.location.href, page_title: document.title });
}

// Événement e-commerce ou autre (sans effet sans accord), ex. trackEvent('purchase', { … })
export function trackEvent(name, params = {}) {
  if (typeof window.gtag === 'function') window.gtag('event', name, params);
}

export const OPTIONAL_SERVICES = GA_ID ? [googleAnalytics] : [];

// Le choix du visiteur est conservé 6 mois (recommandation de la CNIL), puis redemandé
export const CONSENT_DAYS = 180;
