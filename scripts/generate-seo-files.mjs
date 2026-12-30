// Génère public/sitemap.xml (pages + toutes les fiches produit publiées) et public/robots.txt.
// Lancé automatiquement avant `npm run build` ; à lancer à la main avec `npm run seo` après avoir ajouté des produits.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { convertPath } from '../src/i18n/routes.js';

// Le plan du site est fait pour la production : .env.production (s'il existe) l'emporte sur .env (adresses de développement)
const fileEnv = {};
for (const file of ['.env', '.env.production']) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) fileEnv[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const get = (key, fallback) => process.env[key] ?? fileEnv[key] ?? fallback;
const SITE = get('VITE_SITE_URL', 'http://localhost:5173').replace(/\/$/, '');
const API = get('VITE_API_URL', 'http://localhost:8000').replace(/\/$/, '');

// Adresses françaises de référence ; la version anglaise (/en/…) est déduite de src/i18n/routes.js
const paths = ['/', '/produits', '/realisations', '/ateliers', '/carte-cadeau', '/faq', '/devis', '/contact', '/mentions-legales', '/politique-de-confidentialite', '/conditions-generales-de-vente'];
try {
  for (let page = 1; ; page++) {
    const res = await fetch(`${API}/api/products?page=${page}&perPage=100`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { data, meta } = await res.json();
    data.forEach((p) => paths.push(`/produits/${p.id}`));
    if (page >= meta.pageCount) break;
  }
  // Sessions d'atelier à venir
  try {
    const res = await fetch(`${API}/api/workshops`);
    const ws = res.ok ? await res.json() : null;
    if (ws?.enabled === false) paths.splice(paths.indexOf('/ateliers'), 1); // ateliers désactivés : pas dans le plan du site
    else ws?.data.forEach((w) => paths.push(`/ateliers/${w.id}`));
  } catch { /* sans les sessions : la page /ateliers suffit */ }
  // Demandes de devis désactivées dans le back-office : /devis n'est pas listé
  try {
    const res = await fetch(`${API}/api/content`);
    const features = res.ok ? (await res.json()).features ?? {} : {};
    // Pages désactivées dans le back-office : pas dans le plan du site
    for (const [key, path] of [['quotes', '/devis'], ['realisations', '/realisations']]) {
      if (features[key] === false && paths.includes(path)) paths.splice(paths.indexOf(path), 1);
    }
    if (features.giftFinder) paths.push('/trouver-un-cadeau'); // trouveur de cadeau activé
    if (features.hiddenPebble) paths.push('/galet-cache'); // jeu du galet caché activé
    if (features.ricochetChallenge) paths.push('/defi-ricochets'); // défi ricochets activé
    if (features.colorMatch !== false) paths.push('/assortir'); // assortir à mon intérieur
    if (features.mandala !== false) paths.push('/mon-mandala'); // mon mandala unique
    if (features.coloring !== false) paths.push('/coloriage'); // coloriage mandala
    if (features.nameStones !== false) paths.push('/mon-prenom-en-galets'); // mon prénom en galets
  } catch { /* contenu indisponible : liste par défaut */ }
  // Blog : liste et articles publiés, si le blog est activé
  try {
    const res = await fetch(`${API}/api/blog?perPage=100`);
    const list = res.ok ? await res.json() : null;
    if (list?.enabled) paths.push('/blog', ...(list.data ?? []).map((p) => `/blog/${p.slug}`));
  } catch { /* blog indisponible : non listé */ }
  // Galets voyageurs : la page et celle de chaque galet, si la rubrique est activée
  try {
    const res = await fetch(`${API}/api/travelers`);
    const list = res.ok ? await res.json() : null;
    if (list?.enabled) paths.push('/galets-voyageurs', ...(list.data ?? []).map((p) => `/galet-voyageur/${p.code}`));
  } catch { /* rubrique indisponible : non listée */ }
  // « Vos galets chez vous » : listé si la rubrique est activée
  try {
    const res = await fetch(`${API}/api/customer-photos?perPage=1`);
    if (res.ok && (await res.json()).enabled) paths.push('/vos-galets');
  } catch { /* rubrique indisponible : non listée */ }
  // Agenda des marchés : listé seulement s'il est activé dans le back-office
  try {
    const res = await fetch(`${API}/api/agenda`);
    if (res.ok && (await res.json()).enabled) paths.push('/agenda');
  } catch { /* agenda indisponible : non listé */ }
  console.log(`Plan du site : ${paths.length} adresses × 2 langues (produits récupérés depuis ${API}).`);
} catch (err) {
  console.warn(`API injoignable (${err.message}) : plan du site généré sans les fiches produit. Relancez « npm run seo » quand l'API tourne.`);
}

// Chaque page est listée en français et en anglais, avec les liens hreflang croisés (recommandation de Google)
const entry = (p, lang) => {
  const en = convertPath(p, 'en');
  const loc = lang === 'en' ? en : p;
  return `  <url>
    <loc>${SITE}${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fr" href="${SITE}${p}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${p}"/>
  </url>`;
};
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths.flatMap((p) => [entry(p, 'fr'), entry(p, 'en')]).join('\n')}
</urlset>
`;
writeFileSync('public/sitemap.xml', xml);

// Pages sans intérêt pour Google, dans les deux langues
const hidden = ['/panier', '/commande', '/connexion', '/connexion/retour', '/connexion/verification', '/mot-de-passe-oublie', '/nouveau-mot-de-passe', '/inscription', '/mon-compte', '/suivi-commande', '/erreur-serveur'];
writeFileSync('public/robots.txt', `User-agent: *
Allow: /
Disallow: /admin
Disallow: /vitrine
${hidden.map((p) => `Disallow: ${p}`).join('\n')}
${hidden.map((p) => `Disallow: ${convertPath(p, 'en')}`).join('\n')}
# Pages de devis reçues par e-mail (clé personnelle dans l'adresse) : jamais indexées. La page /devis (formulaire) l'est.
Disallow: /devis/
Disallow: /en/quote/

Sitemap: ${SITE}/sitemap.xml
`);
console.log('public/sitemap.xml et public/robots.txt écrits.');
