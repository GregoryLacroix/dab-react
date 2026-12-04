# Les galets d’Ambre – Boutique (React + SASS)

    npm install
    npm run dev      # http://localhost:5173
    npm run build

Routes : `/` · `/produits` · `/produits/:id` · `/panier` · `/connexion` · `/inscription` (version anglaise : voir « Langues » ci-dessous)
- Produits : `src/data/products.js` (ajoutez `image` et remplacez `ProductImage`)
- Couleurs : `src/styles/_variables.scss`
- Paiement : Stripe Checkout (voir « Paiement en ligne » ci-dessous).

## Connexion avec Google / Facebook
Sous les formulaires Connexion et Inscription, des boutons « Continuer avec Google / Facebook » apparaissent **seulement si l'API a les clés du fournisseur** (sinon rien ne s'affiche). Le bouton est un simple lien vers l'API, qui renvoie sur `/connexion/retour` (anglais : `/en/login/callback`) avec le jeton dans le fragment de l'adresse ; `pages/OAuthReturn.jsx` l'efface de l'adresse, ouvre la session et redirige. Les échecs reviennent sur `/connexion?oauth=<raison>` avec un message (annulé, e-mail absent, compte déjà existant, e-mail à confirmer…).
- Mise en route chez Google / Facebook et règles de rattachement des comptes : README de `dab-api`, section « Connexion avec Google / Facebook ».
- Un compte créé ainsi n'a pas de mot de passe : la suppression du compte (page *Mon compte*) se confirme avec l'adresse e-mail.
- Politique de confidentialité mise à jour (données reçues du fournisseur, cookie technique `dab_oauth` posé par l'API, destinataires).

## Double authentification
Page *Mon compte → Double authentification* : activation avec QR code (application d'authentification), codes de secours, désactivation. À la connexion (site, back-office et Google), une 2e étape demande le code (`TwoFactorForm.jsx`, page `/connexion/verification` après Google). Le tableau de bord du back-office rappelle aux administrateurs de l'activer. **Nouvelle dépendance du site : `qrcode`** (génération du QR code, chargée seulement à l'activation) : lancez **`npm install`** avant `npm run build`. Détails, sécurité et dépannage : README de `dab-api`, section « Double authentification ».

## Avoirs
Une commande remboursée en totalité donne un **avoir** PDF (numéro `AV-2026-0001`…), joint à l'e-mail de remboursement et téléchargeable dans *Mon compte → Mes commandes* (bouton « Télécharger l'avoir ») et dans la page *Commandes* du back-office (« Avoir PDF »). Détails et limites : README de `dab-api`, section « Avoirs ».

## Devis de fresque
Page publique **`/devis`** (anglais `/en/quote`, aussi liée dans le pied de page et par les boutons « Demander une fresque / un devis » de l'accueil) : projet, dimensions, lieu, budget, jusqu'à 4 photos du mur (réduites dans le navigateur avant l'envoi). Côté back-office, menu **Devis** : liste filtrable, détail de la demande avec photos, note interne, montant / acompte / message, bouton **Envoyer le devis au client**. Le client reçoit un lien vers `/devis/<clé>` où il règle l'acompte par Stripe. Détails et prérequis : README de `dab-api`, section « Devis de fresque ». Si les liens de l'accueil enregistrés dans le back-office pointent encore vers `/contact`, remplacez-les par `/devis` dans *Contenu du site*.

## Vitesse et partage
- **Photos** : les photos envoyées via le back-office sont optimisées par l'API (WebP, plusieurs tailles) ; le site charge la version adaptée à l'écran (`srcset` dans `ProductImage.jsx`). Les grosses photos de téléphone sont réduites dans le navigateur avant l'envoi. Photos déjà en ligne : `php bin/console app:optimize-images` côté API.
- **Chargement** : l'agrandissement plein écran n'est téléchargé qu'au premier clic, et React / le routeur sont dans un fichier à part, gardé en cache entre deux mises en ligne (`vite.config.js`). Les images sont chargées à la demande (`loading="lazy"`), sauf la première de la page.
- **Aperçus de partage** : pour les robots de WhatsApp, Facebook, X, etc., `public/.htaccess` redirige les fiches produit vers une page de l'API qui contient nom, photo et prix (README de `dab-api`). Si l'adresse de l'API change, modifiez les deux lignes `RewriteRule` correspondantes.

## Stock, mot de passe oublié, suivi
- **Pièces vendues** : un produit à 0 en stock affiche un badge « Vendu » (liste, fiche, slider), son bouton d'ajout est désactivé et le panier est plafonné au stock. Le stock se règle dans le back-office (fiche produit : « Quantité en stock »).
- **Mot de passe oublié** : pages `/mot-de-passe-oublie` et `/nouveau-mot-de-passe` (anglais : `/en/forgot-password`, `/en/reset-password`), lien sous le formulaire de connexion.
- **Suivi du colis** : le back-office demande transporteur et numéro au passage à « expédiée » ; le client reçoit un e-mail et voit le suivi dans *Mon compte → Mes commandes*.

## Zoom des photos et commandes
- **Fiche produit** : à la souris, une loupe suit le curseur sur la photo principale (`components/ui/ZoomImage.jsx`) ; un clic, une touche Entrée ou un appui au doigt ouvre l'agrandissement plein écran (`Lightbox.jsx`) : clic ou bouton +/− pour zoomer, déplacement de la souris (ou du doigt) pour parcourir l'image, ← → pour changer de photo, Échap pour fermer. Les images sans photo (dégradés provisoires) ne sont pas agrandies. **Réglages dans le back-office** (*Contenu du site → Page produit : zoom des photos*) : loupe activée ou non, grossissement de la loupe (×1,5 à ×5, ×2,5 par défaut) et grossissement en plein écran (idem). Ils s'appliquent immédiatement, sans nouveau build. La qualité du zoom dépend de la résolution des photos téléversées.
- **Mon compte → Mes commandes** : liste des commandes (date, statut, total), détail au clic (articles, paiement, adresse de livraison) et bouton **Télécharger la facture (PDF)** pour les commandes payées. Le back-office propose le même bouton sur la page *Commandes*. Détails (numérotation, informations légales à remplir) : README de `dab-api`, section « Factures ».

## Paiement en ligne (Stripe)
Le bouton « Commander avec obligation de paiement » enregistre la commande dans l'API, qui renvoie l'adresse de la page de paiement **Stripe Checkout** ; le navigateur y est redirigé (aucune donnée bancaire sur ce site, pas de bibliothèque Stripe côté React, **aucune clé dans ce projet**). Au retour, la page `/commande` (anglais : `/en/order`) vérifie le paiement auprès de l'API et vide le panier ; si le client abandonne, il revient sur `/panier?cancelled=1` avec son panier intact.
- Mise en route, clés, webhook, frais de port, remboursements : voir le README de `dab-api` (section « Paiement en ligne »).
- Sans clé Stripe côté API, le site fonctionne comme avant (commande simplement enregistrée).
- Back-office : la page *Commandes* affiche l'état du paiement, l'adresse de livraison saisie chez Stripe et un bouton **Rembourser**.
- Hors du site : adressez-vous à votre conseil pour la TVA, le droit de rétractation et les mentions de la page de paiement (la raison sociale et le logo se règlent dans Stripe > Paramètres > Personnalisation).

## Langues : français et anglais
Le site existe en français (adresses d'origine, **inchangées**) et en anglais (sous `/en`). Le bouton **FR / EN** du menu mène à la même page dans l'autre langue.

| Français | Anglais |
|---|---|
| `/` · `/produits` · `/produits/:id` · `/panier` · `/contact` | `/en` · `/en/shop` · `/en/shop/:id` · `/en/cart` · `/en/contact` |
| `/connexion` · `/inscription` · `/mon-compte` | `/en/login` · `/en/register` · `/en/account` |
| `/mentions-legales` · `/politique-de-confidentialite` · `/conditions-generales-de-vente` | `/en/legal-notice` · `/en/privacy-policy` · `/en/terms-and-conditions` |

- **Aucun cookie** : la langue se déduit de l'adresse (`/en/…` = anglais). Pas de redirection automatique selon le navigateur (mauvais pour le référencement) : on choisit avec le bouton FR / EN.
- **Textes** : `src/i18n/fr.js` et `src/i18n/en.js` (mêmes clés ; une clé absente en anglais retombe sur le français). `{nom}` = variable, `<0>texte</0>` = morceau enveloppé par un lien ou du gras, `clé_one` / `clé_other` = singulier / pluriel. Dans le code : `const { t, l, money } = useI18n();` puis `t('cart.title')`, `l('/produits')` (adresse dans la langue courante), `money(12.5)` (« 12,50 € » / « €12.50 »).
- **Adresses** : `src/i18n/routes.js` (une ligne par page). Pour ajouter une page : une ligne dans ce fichier, la page dans `PAGES` (`src/App.jsx`), et `l('/adresse-francaise')` pour les liens. Le plan du site et `robots.txt` (`npm run seo`) reprennent ce fichier.
- **Référencement** : chaque page déclare son URL canonique dans sa langue et des liens `hreflang` vers l'autre version ; `og:locale` et `<html lang>` suivent la langue ; le plan du site liste les deux versions.
- **Pages légales** : version anglaise fournie comme traduction de courtoisie (phrase « la version française prévaut » dans `legal.courtesy` de `en.js`, à retirer ou à adapter). Comme les versions françaises, ce sont des modèles à faire relire.
- **Pages 404 / 500 statiques** (`public/`) : en anglais quand l'adresse commence par `/en` (ajoutez `error_page` côté serveur pour `/en/` si vous le souhaitez).
- **Back-office (`/admin`)** : reste en français.

### Contenus qui viennent de l'API (produits, catégories, textes éditables)
Ils sont saisis en français dans le back-office ; le site anglais les traduit ainsi :
- **Textes du site** (accueil, contact, pied de page, mentions de livraison…) : tant qu'un texte est celui d'origine, sa version anglaise (`DEFAULT_CONTENT_EN`, `src/services/defaultContent.js`) s'affiche ; un texte modifié dans le back-office reste en français tant qu'on ne lui donne pas d'équivalent. Si l'API renvoie un objet `en` dans le contenu (par exemple `{ "hero": { "title": "…" } }`), il prend le dessus.
- **Produits et catégories** : si l'API ajoute `translations: { en: { name, description } }` à un produit (ou `{ en: { name } }` à une catégorie), le site l'utilise automatiquement. Sans cela, les noms et descriptions restent en français ; les catégories d'origine `galets` et `fresques` ont un nom anglais de secours (`Pebbles`, `Murals`).
- **Messages de l'API** (erreurs de validation, texte de confirmation d'inscription ou de contact…) : le site envoie l'en-tête `Accept-Language: fr|en` ; l'API peut s'en servir pour répondre dans la bonne langue. Le lien de l'e-mail de confirmation d'inscription renvoie vers `/connexion` (français).

## Effets de scroll
- `hooks/useScrollVar.js` : écrit `--p` (0→1) selon le scroll ; le CSS anime avec `calc(var(--p) * …)`.
- `components/effects/` : Reveal, ScrollProgress, SplitWords, Marquee, WaveDivider, PaintStory.
- Tous les effets respectent `prefers-reduced-motion`.

## Fonctionnement : le site utilise l'API Symfony

Toutes les données (produits, catégories, commandes, messages, contenu, slider, comptes) viennent de l'API `dab-api` : aucun enregistrement dans le navigateur, hors le jeton de connexion (`dab-token`) et le panier (`dab-cart`, stockage de session : effacé à la fermeture de l'onglet, nécessaire pour retrouver son panier après le paiement). Les deux figurent dans la politique de confidentialité.

1. Lancez l'API (voir `dab-api/README.md`) : `php -S localhost:8000 -t public` après `composer install`, création de la base et `php bin/console app:seed --demo-admin`.
2. Dans ce projet, `.env` contient l'adresse de l'API : `VITE_API_URL=http://localhost:8000`. En production, `.env.production` (déjà rempli : site `https://dab.gregory-lacroix-pf.com`, API `https://dab.api.gregory-lacroix-pf.com`) est lu par `npm run build`.
3. `npm install` puis `npm run dev` : http://localhost:5173.

Un seul fichier parle à l'API : `src/services/api.js` (toutes les routes). Les erreurs de formulaire renvoyées par l'API (HTTP 422) sont affichées sous les champs concernés.

| Écran | Appels |
|---|---|
| Accueil | `GET /api/content`, `GET /api/slider`, `GET /api/products?perPage=3` |
| Boutique (scroll infini) | `GET /api/categories`, `GET /api/products?category=…&page=…&perPage=6` |
| Fiche produit | `GET /api/products/{id}` |
| Panier « Commander » | `POST /api/orders` |
| Contact | `POST /api/contact` |
| Créer un compte / Connexion | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/resend-verification` |
| Back-office | `/api/admin/stats`, `/api/products`, `/api/categories`, `/api/orders`, `/api/messages`, `/api/slider`, `/api/content`, `/api/uploads` |

**Inscription** : le compte doit être confirmé par le lien reçu par e-mail (redirection vers `/connexion?verified=1`) avant de pouvoir se connecter.
**Back-office** : `/admin`, réservé aux comptes administrateurs (`php bin/console app:create-admin vous@exemple.fr`, ou `admin@dab.fr` / `galet2026` avec `app:seed --demo-admin`, développement uniquement).

## Photos
Les photos d'exemple sont servies par l'API (`dab-api/public/uploads/seed/`). Les nouvelles photos se téléversent depuis la fiche produit du back-office (`POST /api/uploads`, 5 Mo maximum).

## Référencement (SEO)
- Chaque page définit son titre, sa description, son URL canonique et ses aperçus de partage (`src/services/seo.js`, hook `useSeo`). Les fiches produit ajoutent les données structurées Google (`Product`, fil d'Ariane) ; l'accueil ajoute `Organization` et `WebSite`.
- Panier, connexion, inscription et « Mon compte » sont en `noindex`.
- `public/robots.txt` et `public/sitemap.xml` sont générés par `npm run seo` (et automatiquement avant `npm run build`) : le plan du site inclut toutes les fiches produit publiées si l'API tourne. En production, régler `VITE_SITE_URL` (adresse publique du site) dans `.env`.
- Images : la première image visible est chargée en priorité, les autres à la demande ; pages chargées à la demande (code découpé) ; polices hébergées avec le site.
- Limite d'un site React : Google exécute le JavaScript et lit bien ces balises, mais les robots d'aperçu (WhatsApp, Facebook, LinkedIn) ne lisent que le HTML de départ. Pour des aperçus parfaits sur chaque fiche produit, il faudrait un pré-rendu (service de prérendu ou rendu côté serveur).

## RGPD
- Pages légales : `/mentions-legales`, `/politique-de-confidentialite`, `/conditions-generales-de-vente`. Leur contenu se complète dans le back-office (Contenu du site, « Informations légales ») ; les champs vides apparaissent en surbrillance « à compléter ». Ce sont des modèles : faites-les relire avant la mise en ligne.
- Aucun traceur : pas de mesure d'audience, pas de publicité, polices hébergées (aucune requête vers Google Fonts). Aucune bannière n'est donc nécessaire. Si vous ajoutez un jour un service optionnel (statistiques…), déclarez-le dans `src/config/consent.js` : le bandeau de choix (refuser aussi simple qu'accepter, choix conservé 6 mois) et le lien « Gérer mes cookies » apparaissent, et le service ne se charge qu'après accord.
- Formulaires : inscription (politique de confidentialité + CGV), commande (CGV, bouton « Commander avec obligation de paiement ») et contact (information + case de consentement). L'API refuse la demande si l'acceptation manque.
- Droits : page « Mon compte » (télécharger mes données, supprimer mon compte) ; purge automatique des données anciennes côté API (`app:purge-data`).

## Pages d'erreur
- **404** : adresse inconnue (`NotFoundView`, galet « perdu » + liens vers la boutique et les catégories) et fiche produit inexistante ou retirée de la vente.
- **500** : l'API répond par une erreur serveur, est injoignable (réseau coupé) ou une page plante à l'affichage (`ServerErrorView`, galet fendu, bouton « Réessayer », détails techniques repliés). Un écran blanc n'apparaît plus : `ErrorBoundary` affiche cette page, aussi lorsqu'une nouvelle version du site est mise en ligne pendant qu'un visiteur navigue (« Recharger la page »).
- Aperçu direct de la page 500 : `/erreur-serveur`. Dans le back-office : adresse inconnue et plantage d'une page (le menu reste utilisable).
- `public/404.html` et `public/500.html` sont des pages statiques autonomes pour le serveur web (quand l'application ne peut pas se charger). Exemple nginx :

```
location /assets/ { try_files $uri =404; }
location / { try_files $uri /index.html; }
error_page 404 /404.html;
error_page 500 502 503 504 /500.html;
```
Hébergement **Apache / LiteSpeed (PlanetHoster, o2switch, OVH…)** : `public/.htaccess` fait la même chose (il est copié dans `dist/` par `npm run build`). Il est indispensable : sans lui, recharger `/produits` ou `/panier` affiche une erreur 404, car le serveur cherche un fichier qui n'existe pas (c'est React qui affiche les pages).
- Mise en ligne : `npm run build` (avec `VITE_API_URL` = adresse de l'API et `VITE_SITE_URL` = adresse du site, dans `.env.production`), puis envoyez **le contenu** du dossier `dist/` (pas le dossier lui-même) à la racine du site (`public_html`). Le fichier `.htaccess` est caché : activez l'affichage des fichiers cachés dans le gestionnaire de fichiers / le client FTP, et vérifiez qu'il est bien présent sur le serveur.
- Activez « Forcer le HTTPS » dans l'espace PlanetHoster plutôt qu'une règle dans `.htaccess` (le serveur est derrière un proxy : une règle maison peut provoquer une boucle de redirection).

Limite d'un site React : un lien inconnu est servi avec le code HTTP 200 (puis l'application affiche la page 404) ; `noindex` empêche Google de l'indexer.

## Couleurs des animations
Palette pastel (bleu lavande, menthe, vert tendre, pêche, saumon, rose) utilisée par les vagues, le coup de pinceau du galet, le galet peint, la barre de lecture et les pages d'erreur. Pour la changer : les 6 valeurs de `src/config/palette.js` et `$pal-1` à `$pal-6` dans `src/styles/_variables.scss` (et les dégradés de `public/404.html` / `public/500.html`).

## Logo « Les galets d'Ambre »
- Badge complet : `src/assets/logo.svg` (accueil, connexion du back-office) ; logo horizontal du menu : composant `src/components/ui/Logo.jsx` (le nom reste du vrai texte) ; galet seul : `LogoMark`.
- Dans `public/` : `logo.svg`, `logo-horizontal.svg`, `favicon.svg`, `logo.png`, `favicon.png`, `icon-192.png`, `apple-touch-icon.png`, `og-default.jpg` (image de partage). Le nom de la marque se règle dans `src/services/seo.js` (`SITE_NAME`).


## Caractéristiques des produits et avis clients
- **Caractéristiques** : le formulaire produit du back-office a une carte « Caractéristiques » (taille en texte libre, largeur, hauteur, épaisseur en cm, poids en g, tout est facultatif). Elles s'affichent sous la description de la fiche produit (`productSpecs` dans `src/pages/ProductView.jsx`) et alimentent les données structurées.
- **Avis** : `src/components/ProductReviews.jsx` (note moyenne, répartition, liste, formulaire pour les acheteurs connectés) sous chaque fiche produit ; page de modération `src/admin/pages/Reviews.jsx` (menu « Avis clients », pastille des avis à modérer). Textes : clés `reviews.*` (FR/EN) et ligne `pp.r6` de la politique de confidentialité.
- **Logo** : le texte « décoration murale » est dessiné en tracés vectoriels (`src/assets/logo.svg`, `public/logo.svg`, `public/logo-horizontal.svg`) ; `public/logo.png` et `public/og-default.jpg` en sont des exports.

## Déconnexion pour inactivité
`src/components/IdleLogout.jsx` : un utilisateur connecté (site et back-office) est déconnecté après **5 minutes** (**10 minutes** pour l'administrateur) sans clic, frappe, défilement ni toucher, avec un avertissement 30 s avant (« Rester connecté »). L'activité est partagée entre onglets et un ordinateur mis en veille est déconnecté au réveil. Les durées se règlent avec `IDLE_LIMIT_MS` et `ADMIN_IDLE_LIMIT_MS` en haut du fichier. Le jeton est aussi révoqué côté serveur (`POST /api/auth/logout`).

## Tableau de bord (statistiques)
`src/admin/pages/Dashboard.jsx` : tâches du jour (commandes à traiter, messages, avis), puis statistiques sur 7 jours, 30 jours, 90 jours, 12 mois ou depuis le début (graphiques sans bibliothèque dans `src/admin/charts.jsx`). Données : `GET /api/admin/analytics`. Le bouton « Exporter en PDF » télécharge le rapport de la période choisie (`GET /api/admin/analytics/pdf`).

## Codes promo, carte cadeau, réalisations

- **Panier** : un champ « Code promo ou carte cadeau » (`api.codes.check`) affiche la remise calculée par le serveur ; elle est recalculée quand le panier change.
- **/carte-cadeau** (`/en/gift-card`) : choix du montant, destinataire et message facultatifs, paiement Stripe ; la même adresse sert de page de retour.
- **/realisations** (`/en/gallery`) : galerie filtrable avec visionneuse plein écran (flèches, miniatures, « avant / après »), bouton vers la demande de devis. Liens dans le menu et le pied de page.
- **Back-office** : « Codes promo & cartes cadeau » et « Réalisations » (envoi de photos, ordre, publication).
- Le plan du site (`npm run seo`) inclut les deux nouvelles pages.

## Frais de port, suivi, alertes, FAQ

- **Panier** : choix du pays de livraison (si les frais de port sont activés dans l'admin), ligne « Livraison » et total mis à jour par le serveur.
- **/suivi-commande** (`/en/order-tracking`) : numéro de commande + e-mail, étapes (payée, expédiée, livrée), lien du transporteur.
- **Produit épuisé** : formulaire « Prévenez-moi quand il revient » (`StockAlertForm`).
- **/faq** (`/en/faq`) : questions en accordéon, éditées dans l'admin ; balisage FAQPage pour Google.
- **Back-office** : « Frais de port » (zones, tranches de poids), « Alertes retour en stock », « FAQ ».

## Galet de l'accueil : animation ou photos

Dans l'admin, « Contenu du site » > « Accueil : le galet (3 étapes) » : **Animation** (le galet se peint au scroll, comme avant) ou **Photos** (une photo par étape, dans la même forme de galet, qui se fondent l'une dans l'autre ; le vernis garde son reflet). Une étape sans photo reprend la précédente ; sans aucune photo, l'animation reste affichée. Réglage `storyView` du contenu du site (`mode`, `images`), aucune modification de base de données.

## Page « Bientôt disponible »
Back-office, menu « Bientôt disponible » : un bouton active ou désactive la page d'attente (titre, texte, date d'ouverture facultative avec ouverture automatique). Activée, elle remplace tout le site pour les visiteurs (`Gate` dans `src/App.jsx`, page `src/pages/ComingSoon.jsx`, non indexée par Google) ; l'administrateur connecté voit le site avec un bandeau orange (`SoonBar`) et peut l'ouvrir en un clic. Les mentions légales, la confidentialité, les CGV et le retour de paiement restent accessibles. Réglage stocké dans le contenu du site (`comingSoon`, voir `SiteContent.php`), aucune table en plus.

## Bandeau de réassurance, avis à la une, page « À propos »
- `components/ui/Trust.jsx` : bandeau (accueil) et liste courte (fiche produit).
- `components/FeaturedReviews.jsx` : avis 4-5 étoiles approuvés (`GET /api/reviews/featured`) sur l'accueil.
- Page « À propos » (`/a-propos`, `/en/about`) : masquée (404) tant qu'elle n'est pas activée dans **Admin → Contenu du site → Page « À propos »**. Texte FR/EN, signature et photo modifiables ; le lien apparaît alors dans le pied de page. Non incluse dans le sitemap statique.
- Bandeau de réassurance modifiable : Admin → Contenu du site → « Bandeau de réassurance » (4 éléments : icône, titre, texte FR/EN ; titre vide = masqué ; case pour tout désactiver). Clé `trust` du contenu.

## Seconde photo au survol et mini-panier
- `ProductCard.jsx` : la 2e photo du produit apparaît en fondu au survol (souris uniquement, chargée au premier survol). Rien à régler : il suffit d'ajouter une 2e photo au produit.
- `ui/CartDrawer.jsx` : panneau latéral ouvert après « Ajouter au panier » (sauf sur la page panier) ; quantités, retrait, total, bouton « Voir le panier ». Échap / clic à côté / changement de page le ferment. État dans `CartContext` (`drawer`, `openDrawer`, `closeDrawer`).

## Recherche, tri et disponibilité (boutique)
Page `/produits` : champ de recherche (nom FR/EN et description, envoi 350 ms après la frappe), tri (sélection, nouveautés, prix croissant/décroissant) et case « Pièces disponibles seulement ». Utilise `GET /api/products?q=&sort=&available=`.

## Mode sombre
- Couleurs du site = variables CSS (`styles/_variables.scss` : mixins `theme-light` / `theme-dark`, appliqués dans `_base.scss`). Pour ajuster une teinte sombre, modifier `theme-dark`.
- Par défaut le site suit l'appareil (`prefers-color-scheme`). Le bouton lune/soleil du menu force clair ou sombre ; le choix est mémorisé dans `localStorage` (`dab-theme`), déclaré dans la politique de confidentialité.
- `services/theme.js` (`initTheme`, `useTheme`, `toggleTheme`) ; le back-office force le thème clair (`AdminRoutes.jsx`).
- Dans les SCSS, utiliser `$surface` (fond de carte), `$on-ink` (texte sur fond `$ink`) et `$accent` (bleu plein) plutôt que `#fff` ou `$blue-900` pour un fond.

## Option « Demander un devis »
Admin → Contenu du site → « Fonctionnalités du site » : case « Proposer Demander un devis ». Décochée : `/devis` affiche une page introuvable, le lien du pied de page et les boutons « devis » (accueil, réalisations, à propos) disparaissent. Les devis déjà envoyés restent consultables et payables. Clé de contenu `features.quotes` (par défaut `true`). Si vous désactivez cette option durablement, retirez aussi `/devis` du plan du site (`scripts/generate-seo-files.mjs`).

## Pré-rendu pour Google (`scripts/prerender.mjs`)
Après `npm run build`, le script (lancé automatiquement, hook `postbuild`) écrit dans `dist/` une page HTML par adresse importante, en français et en anglais : accueil, boutique, **chaque fiche produit**, FAQ, réalisations, carte cadeau, contact, pages légales, devis (si activé), À propos (si activée). Chaque page contient déjà `<title>`, description, canonique, hreflang, aperçus de partage, données structurées (Product, FAQPage, Organization…) et un texte de contenu avec les liens vers les fiches ; React le remplace dès que le site est chargé.
- Le catalogue est lu dans l'API **à la construction** : après avoir ajouté un produit, changé un prix ou un stock, refaire `npm run build` et remettre `dist/` en ligne. Si l'API est injoignable, le script avertit et ne génère que les pages sans catalogue (le build n'échoue pas).
- `public/.htaccess` (bloc 1) sert `/produits/3` avec `produits/3/index.html` sans redirection. Pensez à **mettre en ligne tout le dossier `dist/`**, sous-dossiers compris, et à remplacer l'ancien contenu (sauf `.htaccess` et vos fichiers propres).
- Relancer seul : `npm run prerender`. Vérifier : afficher le code source d'une fiche produit (Ctrl+U) : le nom, le prix et le JSON-LD doivent y figurer. Puis Google Search Console, « Inspection de l'URL ».

## PWA (site installable + page hors connexion)
- `public/site.webmanifest` : nom, couleurs, icônes (`icon-192/512.png`, `icon-maskable-192/512.png` : logo sur fond crème, zone de sécurité Android), raccourcis « Boutique » et « Panier ».
- `public/sw.js` : service worker prudent. Pages (HTML) toujours demandées au réseau (prix et stock jamais périmés) ; sans réseau, `public/offline.html`. Seuls les fichiers de `/assets/` sont gardés sur l'appareil. L'API, Stripe et les photos (autres domaines) ne passent jamais par le service worker. `__BUILD_ID__` est remplacé à chaque build (`scripts/stamp-sw.mjs`) : nouvelle version installée automatiquement, anciens caches supprimés.
- `src/services/pwa.js` : enregistrement du service worker (production uniquement) et bouton « Installer l'application » du pied de page (visible seulement quand Chrome/Edge/Android le permettent ; sur iPhone : Partager > Sur l'écran d'accueil).
- `public/.htaccess` : `sw.js` et le manifeste ne sont jamais mis en cache.
- Vérifier : Chrome, outils développeur > Application > Manifeste / Service Workers ; Lighthouse > « Installable ». Pour désactiver : supprimer l'appel `initPwa()` de `main.jsx` et mettre en ligne un `sw.js` vide qui se désinscrit (`self.registration.unregister()`).

## Rappel de commande non finalisée
Au panier, une case **facultative et non cochée par défaut** (« me rappeler une seule fois par e-mail… ») envoie `reminderConsent` à `POST /api/orders`. L'API n'envoie le rappel (un seul, dans les 48 h) qu'aux clients qui l'ont cochée ; voir le README de l'API. La politique de confidentialité mentionne ce traitement (ligne `pp.r9`).

## Newsletter
- **Pied de page** : `NewsletterForm` (e-mail + champ piège `website`) → `POST /api/newsletter`. L'API envoie un e-mail de confirmation (double confirmation) ; le texte de consentement et le lien vers la politique de confidentialité sont affichés sous le champ ; la ligne `pp.r10` de la politique de confidentialité décrit le traitement.
- **Back-office → Newsletter** (`/admin/newsletter`) : compteurs, rédaction FR/EN avec bouton facultatif, « M'envoyer un essai », envoi avec confirmation, suivi et annulation des envois, liste des abonnés (recherche, filtre, suppression). Les pages de confirmation / désinscription sont servies par l'API (liens des e-mails).

## Produits associés
Sous chaque fiche produit, « Vous aimerez aussi » (`RelatedProducts`) affiche jusqu'à 4 autres pièces **en stock** (même catégorie d'abord) via `GET /api/products/{id}/related`. Rien ne s'affiche s'il n'y en a pas ou si l'API ne répond pas. Aucune modification de la base.

## Emballage cadeau et personnalisation

- **Emballage cadeau** : activé et tarifé dans le back-office, « Contenu du site » → « Emballage cadeau ». Le panier propose alors une case + un message (300 caractères).
- **Personnalisation** : par produit (back-office → fiche produit → « Personnalisation ») : texte à peindre, couleurs au choix (une par ligne, `Bleu / Blue`), supplément en €. Le client personnalise sur la fiche produit ; chaque variante est une ligne distincte du panier (`services/custom.js`, `CartContext`).
- Pensez à mentionner dans les CGV l’exclusion du droit de rétractation pour les biens personnalisés (art. L221-28 3° du Code de la consommation).

## Favoris

Cœur sur chaque fiche produit (`components/FavoriteButton.jsx`) et page « Mes favoris » (`/favoris`, `/en/favorites`). Réservé aux comptes connectés : un visiteur qui touche le cœur est envoyé vers la connexion. La liste vit dans `context/FavoritesContext.jsx` (mise à jour immédiate, annulée si l'API échoue).

## Remise « lot »

Réglée dans le back-office (« Contenu du site » → « Remises par lot »), désactivée par défaut. Le panier affiche la remise et un message d'encouragement vers le palier suivant (`services/bundle.js`, même calcul que l'API ; le serveur recalcule toujours).

## Export comptable

Tableau de bord → « Export comptable » : choisir un mois puis « Télécharger le CSV » (`api.accountingCsv`).
