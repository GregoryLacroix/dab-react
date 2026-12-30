// Mode d'emploi du back-office.
// À mettre à jour en même temps que chaque nouvelle fonctionnalité.
//
// Chaque section indique les pages du back-office qu'elle explique (`pages`) : le bouton « ? »
// de ces pages ouvre directement la section. Mise en forme dans les textes : **gras** et `code`.
// Blocs : p (paragraphe), steps (étapes numérotées), list (puces), table, note (encadré).

export const HELP = [
  {
    id: 'prise-en-main',
    title: 'Prise en main',
    sections: [
      {
        id: 'se-reperer',
        title: 'Se repérer dans le back-office',
        pages: ['/admin'],
        blocks: [
          { p: 'Le menu est rangé en groupes repliables (Ventes, Boutique, Atelier, Communauté, Site) qui se souviennent de leur état dans votre navigateur. Sur téléphone, le bouton **Menu** le déroule.' },
          { p: 'Sur téléphone, une **barre en bas de l’écran** donne accès en un geste à l’accueil, aux commandes (pastille = commandes payées à expédier), aux avis et photos, aux messages et à la recherche. Les listes de commandes, d’avis et de messages s’affichent en **cartes** : touchez une carte pour voir le détail et agir (statut, publier, répondre…). « Voir le site » et « Se déconnecter » sont en bas du menu déroulé.' },
          { p: 'Une **pastille noire** à côté d’un lien indique le nombre d’éléments à traiter : messages non lus, devis, retours, rétractations, avis, photos à valider… Quand un groupe est replié, son titre affiche le total.' },
          { p: 'Sur chaque page, le bouton **?** à côté du titre ouvre l’aide correspondante.' },
          { h: 'Recherche rapide' },
          { p: 'Le bouton **Rechercher…** sous le logo, ou **Ctrl + K** (⌘ + K sur Mac) depuis n’importe quelle page, ouvre une recherche dans les commandes (CMD-1042, nom, e-mail), les clients, les produits, les devis (DEV-1003), les pages du back-office et le mode d’emploi. Flèches pour choisir, Entrée pour ouvrir : la commande, la fiche client ou le devis s’ouvre directement.' },
          { h: 'Ne pas perdre ses modifications' },
          { p: 'Dans **Contenu du site** et la **fiche produit**, « ● Modifications non enregistrées » s’affiche dès qu’un champ change. Si vous quittez la page sans enregistrer (lien, recherche, fermeture de l’onglet), le site vous demande confirmation. **Ctrl + S** (⌘ + S) enregistre sans chercher le bouton. Le bouton « précédent » du navigateur, lui, ne demande rien : enregistrez avant.' },
          { h: 'À faire aujourd’hui' },
          { p: 'En haut du tableau de bord, la liste de tout ce qui attend une action, avec un lien vers la bonne page : commandes à expédier (et cartes galet message à imprimer), devis, retours, rétractations, messages, avis et photos à valider, vote terminé, galet du mois à programmer, atelier de la semaine, mentions légales à compléter… **Urgent** signale une rétractation ou une commande qui attend depuis 3 jours ou plus ; **Pour info** un simple rappel.' },
          { h: 'Le tableau de bord' },
          { list: [
            'Chiffre d’affaires, commandes, panier moyen et clients sur la période choisie, avec les meilleures ventes.',
            '**Export comptable** : factures et avoirs du mois en CSV (ouvrable dans Excel), montants TTC.',
            '**Exporter en PDF** : les statistiques affichées.',
            'Un avertissement s’affiche si le site est en mode « Bientôt disponible ».',
          ] },
          { h: 'Déconnexion automatique' },
          { list: [
            'Back-office : après 12 minutes sans activité par défaut ; réglable pour chaque appareil dans Options du site → « 🔒 Déconnexion automatique » (de 12 minutes à 8 heures).',
            'Clients : après 30 minutes sans activité.',
            'Dans tous les cas, la connexion expire au bout de 7 jours.',
          ] },
        ],
      },
      {
        id: 'options',
        title: 'Les options activables',
        pages: ['/admin/options'],
        blocks: [
          { p: 'Site → **Options du site** rassemble toutes les cases d’activation, rangées comme le menu, avec un lien « Réglages » vers la page de chaque option. Cocher ou décocher enregistre tout de suite.' },
          { p: 'Chaque fonctionnalité optionnelle a une case **Activé** en haut de sa page. Désactiver une option la retire du site sans rien supprimer : les données restent, prêtes pour une réactivation.' },
          { table: {
            head: ['Option', 'Où l’activer', 'Ce qui apparaît sur le site'],
            rows: [
              ['Devis de fresques', 'Ventes → Devis', 'Page Devis, lien dans le menu'],
              ['Simulation de fresque', 'Ventes → Simulation de fresque', 'Outil « Essayer un motif sur mon mur » sur la page Devis'],
              ['Carnets de suivi', 'Ventes → Carnets de suivi', 'Carnet dans Mon compte, e-mail à chaque étape'],
              ['Certificats d’authenticité', 'Boutique → Certificats', 'Certificat créé à chaque vente, page avec QR code'],
              ['Trouveur de cadeau', 'Boutique → Trouveur de cadeau', 'Page « Trouver un cadeau », encart d’accueil, lien en pied de page'],
              ['Galet mystère', 'Boutique → Galet mystère', 'Produits « mystère » avec choix d’un thème'],
              ['Galet message', 'Boutique → Galets messages', 'Message écrit ou vocal à scanner, proposé après le paiement'],
              ['Galet du mois', 'Boutique → Galet du mois', 'Grande carte sur l’accueil, bandeau sur la fiche du galet'],
              ['Ateliers', 'Atelier → Ateliers', 'Page Ateliers, réservation en ligne'],
              ['Agenda des marchés', 'Atelier → Agenda des marchés', 'Page Agenda, encart « Prochain marché »'],
              ['Réalisations', 'Atelier → Réalisations', 'Galerie des réalisations'],
              ['Vos galets chez vous', 'Communauté → Photos clients', 'Galerie de photos de clients, envoi depuis Mon compte'],
              ['Galets voyageurs', 'Communauté → Galets voyageurs', 'Carte des voyages, page de chaque galet, encart d’accueil'],
              ['Vote du prochain motif', 'Communauté → Vote du prochain motif', 'Page « Votez pour le prochain galet », encadré d’accueil, lien en pied de page'],
              ['Ma collection', 'Communauté → Ma collection', 'Onglet « Ma collection » (vitrine et badges) dans Mon compte'],
              ['Parrainage', 'Communauté → Parrainage', 'Code de parrainage dans Mon compte'],
              ['Rappel des dates', 'Communauté → Rappel des dates', 'Onglet « Mes dates » dans Mon compte, e-mails de rappel'],
              ['Blog', 'Site → Blog', 'Page Blog et articles'],
              ['Bandeau d’annonce', 'Site → Contenu du site', 'Message en haut de l’accueil'],
            ],
          } },
          { note: 'La page de rétractation « Renoncer au contrat ici » n’a pas de case : elle est obligatoire et toujours en ligne.' },
        ],
      },
      {
        id: 'site-plaisir',
        title: 'Animations, couleurs, taille réelle, saisons et vitrine',
        blocks: [
          { p: 'Cinq options du site, chacune avec sa case dans **Options du site** :' },
          { list: [
            '**Animations douces** (activée) : en touchant un galet dans la boutique, sa photo s’agrandit jusqu’à la fiche produit, et les pages s’enchaînent en fondu. « Ajouter au panier » fait voler une miniature du galet jusqu’au panier, qui rebondit. Rien ne bouge chez les visiteurs qui ont demandé moins d’animations dans leur téléphone.',
            '**Filtre par couleur** (activé) : des pastilles (Bleu, Turquoise, Rouge…) sous les catégories de la boutique. Les couleurs sont lues automatiquement sur la **photo principale** à chaque enregistrement d’un produit. Si un galet est mal classé, choisissez une photo principale où le galet remplit bien l’image, puis enregistrez. Les pastilles n’apparaissent qu’à partir de deux couleurs différentes.',
            '**Barre d’achat sur téléphone** (activée) : sur une fiche produit, dès que le bouton « Ajouter au panier » sort de l’écran, une petite barre avec la photo, le prix et le bouton reste en bas. Pour un galet personnalisable, le bouton s’appelle « Personnaliser » et remonte jusqu’au choix du prénom et des couleurs.',
            '**Aperçu rapide** (activée) : sur ordinateur, en survolant une carte de la boutique, une pastille « Aperçu rapide » ouvre une fenêtre avec les photos, le prix, la description et le bouton d’ajout au panier. Échap ou un clic à côté la ferme.',
            '**Mon prénom en galets** (activée) : page « Mon prénom en galets » (lien en pied de page). Le visiteur écrit un prénom, un mot ou des initiales (une lettre, un chiffre ou un cœur = un galet, 14 au maximum) et le voit en galets peints ; il choisit les couleurs (pastel, arc-en-ciel, océan, terre, galets noirs ou naturels), le décor et le fond, télécharge l’image ou copie le lien. Pour qu’il **se commande en ligne**, cochez dans Boutique → **Galets prénom** un produit par taille dont le prix est celui d’**un seul galet** : « LÉA » coûte alors 3 × ce prix. La commande arrive avec l’**aperçu du modèle** (aussi dans le tableau de production). Sans produit coché, « Je veux ces galets » vous envoie un message avec le lien du modèle.',
            '**Coloriage mandala** (activée) : page gratuite « Coloriage mandala » (lien en pied de page). Le visiteur choisit un motif (Fleur, Soleil, Étoile en facile ; Lotus, Rosace, Dentelle en détaillé, ou un motif surprise), touche les zones pour les colorier (la **symétrie** colorie tout l’anneau d’un coup), puis télécharge son coloriage ou l’imprime en couleur, ou **vierge pour le colorier aux crayons** (pratique pour les ateliers ou les enfants). Ses couleurs restent gardées sur son appareil. En bas de page, liens vers « Mon mandala unique » et la boutique.',
            '**Mon mandala unique** (activée) : page « Mon mandala unique » (lien en pied de page et sur les galets personnalisables). Le visiteur tape un prénom, et s’il veut une date : un mandala de points unique apparaît sur un galet, toujours le même pour ces entrées. Il choisit les couleurs et la teinte du galet, télécharge l’image ou copie le lien. Pour qu’il **se commande et se paie en ligne**, cochez dans Boutique → **Galets mandala** un produit par taille (prix, largeur, stock élevé car peint à la commande) : la page propose alors « Commander ce galet », la commande arrive comme les autres avec l’**aperçu du mandala** (aussi dans le tableau de production), facture et e-mails compris. Sans produit coché, « Je veux ce galet » vous envoie un message avec le lien du mandala.',
            '**Assortir à mon intérieur** (activée) : page « Assortir à mon intérieur » (lien au-dessus des pastilles de couleur de la boutique). Le visiteur choisit une photo de sa pièce ; ses couleurs dominantes sont lues **dans son navigateur** (la photo n’est jamais envoyée) et les galets en stock s’affichent en deux groupes : « Dans vos tons » et « Pour une touche de couleur ». Il peut ignorer une couleur (le mur, le sol) et poser un galet sur sa photo avec « Le voir chez moi ». Elle s’appuie sur les couleurs détectées sur les photos des galets : pensez à lancer `php bin/console app:products:colors` une fois après la mise en ligne.',
            '**Vus récemment** (activée) : un ruban des derniers galets regardés par le visiteur, en bas de la boutique et des fiches. La liste reste dans son navigateur (rien n’est envoyé au serveur) et n’apparaît qu’à partir de 2 galets.',
            '**Mini-jeu de ricochets** (activée) : sur la page « introuvable » (404), on maintient appuyé puis on relâche au bon moment pour faire ricocher un galet. Le record reste dans le navigateur du visiteur.',
            '**Accueil interactif** (activée) : sur ordinateur, les points colorés autour du logo s’écartent au passage de la souris puis reviennent. Rien ne change sur téléphone, ni pour les visiteurs qui ont demandé moins d’animations.',
            '**Jauge « livraison offerte »** (pas de case) : dans le mini-panier, « Plus que 6 € pour la livraison offerte » avec une barre qui se remplit. Elle n’apparaît que si un montant « Livraison offerte dès » est réglé dans une zone de Livraison (la zone France en priorité).',
            '**Taille réelle** (activée) : sur la fiche, le galet est dessiné à l’échelle à côté d’une pièce de 2 €, d’après sa largeur et sa hauteur (à renseigner dans la fiche produit, sinon rien ne s’affiche).',
            '**Touche de saison** (désactivée par défaut) : du 1er décembre au 10 janvier, des cristaux de neige (bleu glacier sur fond clair, blancs sur fond sombre) avec quelques étoiles dorées, brins de houx et mini galets peints ; des pétales, fleurs de cerisier, pâquerettes et papillons du 20 mars au 31 mai ; des feuilles d’érable, de chêne et de ginkgo avec quelques glands du 1er octobre au 20 novembre. Quelques mini galets peints se glissent à chaque saison. Rien en été. Le mouvement de la souris (ou du doigt) souffle dessus. Sous la case, les boutons « Selon la date », « Hiver », « Printemps » et « Automne » permettent d’imposer une saison toute l’année (pour l’essayer, ou pour garder la neige un peu plus longtemps) ; « Selon la date » revient au calendrier ci-dessus.',
            '**Mode vitrine** (activé) : ouvrez **lesgaletsdambre.com/vitrine** sur une tablette posée sur votre stand, touchez « Plein écran ». Vos créations disponibles (et vos fresques) défilent toutes les 7 secondes avec leur prix, et un grand QR code mène au site. L’écran reste allumé tant que la page est ouverte (tablette branchée de préférence). Ajoutez **?prix=0** à l’adresse pour cacher les prix, **?fresques=0** pour ne montrer que les galets.',
          ] },
          { p: '**Avis qui défilent** (activé) : dès 4 avis de 4 étoiles et plus, l’accueil les présente dans un ruban (jusqu’à 12) qu’on fait glisser du doigt ou avec les flèches. Il avance tout seul toutes les 6 secondes et s’arrête dès qu’un visiteur le survole, le touche ou appuie sur Pause. Décochez l’option pour qu’il ne bouge qu’à la main. Avec 3 avis ou moins, ils restent affichés en grille.' },
          { note: 'Après la mise en ligne du filtre par couleur, lancez une fois sur le serveur : php bin/console app:products:colors --env=prod (il analyse les produits déjà existants).' },
        ],
      },
      {
        id: 'vacances',
        title: 'Mode vacances',
        pages: ['/admin/vacances'],
        blocks: [
          { p: 'Site → **Mode vacances** (ou la case du même nom dans Options du site) : indiquez le premier et le dernier jour de fermeture, cochez **Activer le mode vacances** et enregistrez. Rien d’autre à faire : le site change tout seul aux dates prévues, et tout redevient normal le lendemain de votre retour.' },
          { list: [
            '**Annonce** : un bandeau bleu apparaît sous le menu de toutes les pages quelques jours avant le départ (7 par défaut, réglable ; 0 = pas d’annonce).',
            '**Les clients peuvent commander** : pendant la fermeture, le bandeau et le panier annoncent que le colis partira à votre retour.',
            '**Le panier est en pause** : le site reste visible et le panier est gardé, mais « Commander » est désactivé jusqu’à la réouverture (le serveur refuse aussi les commandes). Les ateliers, les demandes de devis et les cartes cadeaux restent possibles.',
            'Le **petit mot** facultatif s’ajoute à la fin du bandeau (en français et en anglais).',
            'L’**aperçu** montre les deux bandeaux (annonce puis fermeture) et ce qui est affiché aujourd’hui.',
          ] },
          { note: 'Pensez aussi à vos ateliers et marchés pendant l’absence : ils ne sont pas annulés automatiquement.' },
        ],
      },
      {
        id: 'appli-notifications',
        title: 'L’appli Atelier et les notifications',
        pages: ['/admin/options'],
        blocks: [
          { p: 'Le back-office s’installe comme une appli (icône **Atelier** sur l’écran d’accueil, ouverture en plein écran) et peut vous prévenir par une **notification** : nouvelle commande payée, acompte ou solde de fresque, demande de devis, message, avis à modérer, retour ou rétractation, photo de client ou galet voyageur. Toucher la notification ouvre la bonne page (la commande s’ouvre directement).' },
          { p: 'Tout se règle dans Site → **Options du site**, encadré **📱 Appli et notifications**, **sur chaque appareil** (téléphone, ordinateur) : chacun a son interrupteur et ses sujets.' },
          { h: 'Sur iPhone ou iPad' },
          { steps: [
            'Dans **Safari**, ouvrez le back-office, touchez **Partager** puis **« Sur l’écran d’accueil »** → Ajouter.',
            'Ouvrez l’appli **Atelier** depuis l’écran d’accueil et connectez-vous.',
            'Options du site → cochez **Recevoir les notifications sur cet appareil**, puis **Autoriser**.',
            'Touchez **Essayer** : une notification arrive en quelques secondes.',
          ] },
          { note: 'Apple n’autorise les notifications que dans l’appli installée (iOS 16.4 ou plus récent), pas dans Safari.' },
          { h: 'Sur Android ou ordinateur' },
          { p: 'Touchez **Installer l’appli Atelier** (ou menu ⋮ du navigateur → Installer), puis cochez **Recevoir les notifications** et autorisez. Les notifications marchent aussi sans installer l’appli, tant que le navigateur est ouvert ou en arrière-plan.' },
          { h: 'Pastilles et appareils' },
          { list: [
            'L’icône de l’appli affiche le nombre d’éléments à traiter (comme le bouton Menu), quand le téléphone le permet.',
            'La liste **Autres appareils prévenus** permet de retirer un ancien téléphone.',
            'Notifications bloquées par erreur : réglages du téléphone → Notifications → Atelier (ou réglages du site dans le navigateur), puis recochez la case.',
          ] },
          { h: 'Mise en route sur le serveur (une seule fois)' },
          { p: 'Les notifications ont besoin de deux clés propres au site. Sur le serveur de l’API : `php bin/console app:push:keys --env=prod` puis `php bin/console cache:clear --env=prod`. Les clés sont écrites dans `.env.local` (jamais dans Git) ; la clé secrète n’est pas affichée. Les envois passent par la file d’attente des e-mails (tâche cron `messenger:consume`).' },
        ],
      },
    ],
  },
  {
    id: 'ventes',
    title: 'Ventes',
    sections: [
      {
        id: 'commandes',
        title: 'Suivre une commande',
        pages: ['/admin/commandes'],
        blocks: [
          { steps: [
            'Ventes → Commandes affiche les commandes avec leur statut.',
            'Ouvrez une commande pour voir le détail : articles, personnalisation (prénom, couleurs, thème du galet mystère), adresse et mode de livraison.',
            'Si un 💌 apparaît à côté du numéro, imprimez la carte du galet message et glissez-la dans le colis.',
            'Passez-la en **Expédiée** avec le numéro de suivi : le client reçoit un e-mail (avec les liens de ses certificats si l’option est activée).',
            'Les factures PDF se téléchargent depuis la commande ; le client les retrouve dans Mon compte.',
          ] },
          { p: 'Le bouton **Carnet de suivi** d’une commande payée ouvre son carnet (voir Carnets de suivi).' },
          { h: 'Préparer plusieurs commandes d’un coup' },
          { steps: [
            'Cochez les commandes (la case en haut du tableau coche toute la page ; les coches restent en changeant de page). Astuce : filtrez d’abord sur « payée ».',
            '**🖨️ Imprimer bons et cartes** : un bon de préparation par commande (adresse, articles et personnalisation à cocher, emballage cadeau et petit mot, rappel des cartes), puis une planche avec toutes les cartes à glisser (certificats, galets messages).',
            'Une fois les colis prêts : **📦 Marquer expédiées…**, un transporteur et un numéro de suivi (facultatif) par commande, puis Confirmer. Chaque client reçoit son e-mail d’expédition.',
          ] },
          { note: 'Seules les commandes au statut « payée » sont expédiées ; les autres de la sélection sont signalées et ignorées.' },
          { h: 'Notes privées' },
          { p: 'En haut du détail d’une commande, deux post-it que vous seule voyez : **Note sur cette commande** (« emballer dans du papier bleu », « livrer avant samedi ») et **Note sur le client** (« préfère le bleu », « a déjà commandé un prénom »). La note client est rattachée à son adresse e-mail : elle réapparaît sur toutes ses commandes, avec ou sans compte, et sur sa fiche client. Une commande qui a une note porte le signe 🗒️ dans la liste. Vider le texte supprime la note. Les notes n’apparaissent jamais sur les bons de livraison, factures ou e-mails.' },
        ],
      },
      {
        id: 'devis',
        title: 'Devis et fresques',
        pages: ['/admin/devis'],
        blocks: [
          { p: 'Une fresque suit toujours le même parcours : demande, devis, acompte, réalisation, solde.' },
          { steps: [
            '**La demande** : le client remplit la page Devis (projet, dimensions, lieu, budget, jusqu’à 4 photos du mur, simulation éventuelle). Vous recevez un e-mail ; la demande apparaît ici avec une pastille.',
            '**Le devis** : ouvrez la demande, indiquez le montant, l’acompte et un message, puis envoyez. Le client reçoit un lien vers son devis, visible aussi dans Mon compte.',
            '**L’acompte** : le client accepte et paie l’acompte en ligne. Une facture d’acompte est créée.',
            '**La réalisation** : tenez le client au courant avec le bouton **Carnet de suivi** du devis.',
            '**Le solde** : cliquez sur **Demander le solde**. Le client paie en ligne ; la facture de solde est créée et le devis passe à « soldée ».',
          ] },
          { note: 'Un devis payé ne peut plus être supprimé (obligations comptables).' },
        ],
      },
      {
        id: 'simulation',
        title: 'Simulation de fresque',
        pages: ['/admin/simulation-fresque'],
        blocks: [
          { p: 'Sur la page Devis, le client place un de vos motifs sur la photo de son mur (déplacer, taille, inclinaison, intensité), puis joint l’image à sa demande. Sa photo reste sur son appareil : seule l’image finale est envoyée.' },
          { steps: [
            'Cochez la case **Activé** et réglez le texte d’explication.',
            '**Ajouter des motifs** : de préférence des PNG à fond transparent (16 au maximum), à nommer et ordonner.',
            'Enregistrez. La simulation jointe s’affiche dans le détail du devis et dans l’e-mail de la demande.',
          ] },
          { note: 'Si le client voit « La simulation n’a pas pu être préparée », vérifiez que la variable `CORS_ALLOW_ORIGIN` du serveur couvre l’adresse du site.' },
        ],
      },
      {
        id: 'retours',
        title: 'Retours et articles abîmés',
        pages: ['/admin/retours'],
        blocks: [
          { p: 'Le client demande un retour depuis Mon compte, avec des photos s’il signale un article abîmé (délai conseillé : 30 jours).' },
          { steps: [
            'Ouvrez la demande et regardez les photos éventuelles.',
            'Acceptez ou refusez : le client est prévenu par e-mail (avec l’adresse de retour si vous acceptez).',
            'À réception du colis, remboursez.',
          ] },
          { p: 'Les galets personnalisés (prénom, couleurs) n’ouvrent pas droit à la rétractation, mais un article abîmé reste à votre charge.' },
        ],
      },
      {
        id: 'retractations',
        title: 'Rétractations',
        pages: ['/admin/retractations'],
        blocks: [
          { p: 'Le client se rétracte avec le lien **Renoncer au contrat ici** du pied de page, même sans compte. Il reçoit aussitôt un accusé de réception horodaté, vous une alerte.' },
          { steps: [
            'Envoyez-lui l’adresse de retour.',
            'Remboursez sous 14 jours, frais de livraison initiaux compris (vous pouvez attendre d’avoir reçu le colis).',
            'Cliquez sur **Marquer traitée**.',
          ] },
          { note: 'Cette page est obligatoire depuis le 19 juin 2026 : elle n’a pas de case pour la désactiver.' },
        ],
      },
      {
        id: 'clients',
        title: 'Clients',
        pages: ['/admin/clients'],
        blocks: [
          { p: 'La liste des comptes clients, avec une recherche et un tri. Touchez un nom pour ouvrir sa **fiche complète** : commandes payées, total dépensé, panier moyen et date de la première commande en haut ; puis son compte (inscription, connexion, newsletter), sa note privée, les badges de sa collection, et tout ce qu’il a fait sur le site — commandes, ateliers (et listes d’attente), devis de fresques, avis, photos partagées et messages. Chaque ligne mène à la bonne page. Les rubriques vides ne s’affichent pas.' },
          { note: 'Les galets voyageurs trouvés ne figurent pas sur la fiche : la personne qui signale un galet ne donne pas son adresse e-mail.' },
          { p: 'Sur la fiche, **Note sur ce client** garde ce qu’il faut retenir (goûts, demandes passées…). Visible de vous seule, elle s’affiche aussi dans le détail de ses commandes ; le badge 🗒️ Note le signale dans la liste.' },
          { p: 'Les comptes jamais confirmés sont supprimés automatiquement au bout de 30 jours (tâche planifiée de purge).' },
        ],
      },
      {
        id: 'messages',
        title: 'Messages',
        pages: ['/admin/messages'],
        blocks: [
          { p: 'Les messages envoyés avec le formulaire de contact. **Répondre par e-mail** ouvre votre messagerie avec l’adresse du client. Les messages de plus de 12 mois sont supprimés automatiquement.' },
          { h: 'Supprimer… puis Annuler' },
          { p: 'Supprimer un message, un avis ou une photo de client, refuser un avis ou retirer une photo du site ne demande plus de confirmation : c’est fait tout de suite, et un bandeau noir en bas de l’écran propose **Annuler** pendant 6 secondes. Pour une suppression, rien n’est effacé avant la fin du délai : Annuler la fait simplement réapparaître. Si vous quittez le back-office pendant ces 6 secondes, la suppression est envoyée aussitôt (ou, en fermant l’onglet, peut ne pas avoir lieu : l’élément sera toujours là).' },
        ],
      },
      {
        id: 'production',
        title: 'Tableau de production',
        pages: ['/admin/production'],
        blocks: [
          { p: 'Ventes → **Production** montre les commandes payées pas encore expédiées (hors ateliers), en quatre colonnes : 🎨 **À peindre** → ⏳ **Séchage** → ✨ **Vernis** → 📦 **Prêt à emballer**. Les plus anciennes sont en haut ; la pastille indique depuis combien de jours la commande est payée (orange à 4 jours, rouge à 7).' },
          { list: [
            'Une nouvelle commande avec une personnalisation (prénom, couleur, thème) arrive dans « À peindre » ; une commande de galets déjà peints arrive directement dans « Prêt à emballer ».',
            'Le gros bouton noir fait passer à l’étape suivante, ← revient en arrière. Sur ordinateur, vous pouvez aussi glisser une carte d’une colonne à l’autre ; sur téléphone, les onglets en haut affichent une colonne à la fois.',
            'Chaque carte rappelle les articles et leur personnalisation (en violet), l’emballage cadeau 🎁, le mot à glisser 💌, le mode de livraison et votre note privée 🗒️.',
            'Dans « Prêt à emballer », **📦 Expédier** ouvre la commande pour saisir le transporteur et le suivi : une fois « expédiée », elle quitte le tableau.',
            'Si le **carnet de suivi** est activé, faire avancer une commande propose d’ajouter l’étape à son carnet (message pré-rempli, photo prise sur le moment, e-mail au client) — ou « Pas cette fois ».',
          ] },
          { note: 'Le tableau sert à vous organiser : le client ne le voit pas.' },
        ],
      },
      {
        id: 'comptabilite',
        title: 'Comptabilité et déclaration URSSAF',
        pages: ['/admin/comptabilite'],
        blocks: [
          { p: 'Ventes → **Comptabilité** additionne ce que vous avez **encaissé**, mois par mois et trimestre par trimestre, en séparant les deux lignes de la déclaration URSSAF : **ventes de marchandises** (galets, port, emballage cadeau, cartes cadeaux) et **prestations de services** (fresques : acompte et solde ; ateliers).' },
          { steps: [
            'Choisissez en haut de l’encadré **🧾 À déclarer** si vous déclarez chaque trimestre ou chaque mois (le choix est retenu).',
            'L’encadré affiche la dernière période terminée avec les deux montants : **Copier** les met au bon format pour les coller sur autoentrepreneur.urssaf.fr.',
            'Gardez le **livre des recettes** de la période (bouton ⬇️) : obligatoire en micro-entreprise, il liste chaque encaissement avec sa date, son n° de facture, le client, le montant, le mode de paiement et la catégorie, avec les totaux en bas.',
          ] },
          { list: [
            'Date retenue : celle du paiement, en heure de Paris (une commande payée le 31 mars à 23 h 30 compte en mars).',
            'Un remboursement est déduit à **sa** date : rembourser en avril une commande de mars diminue avril, pas mars.',
            'Carte cadeau : comptée quand elle est vendue ; la commande payée ensuite avec la carte ne compte que ce que le client a payé en plus (pas de double comptage).',
            'Les frais Stripe ne sont pas déduits : on déclare le montant payé par le client.',
            'Touchez un mois pour télécharger son livre des recettes, ou ⬇️ CSV pour un trimestre ; le bouton du bas donne l’année entière.',
          ] },
          { note: 'Ce récapitulatif prépare la déclaration ; en cas de doute sur un cas particulier, demandez à votre comptable ou à l’URSSAF.' },
        ],
      },
      {
        id: 'reponses',
        title: 'Réponses toutes faites',
        pages: ['/admin/reponses'],
        blocks: [
          { p: 'Ventes → **Réponses toutes faites** : vos textes habituels (« Merci pour votre message », « Commande expédiée », « Merci pour votre avis »…), à insérer en un clic depuis le menu **💬 Réponse toute faite…** des pages **Messages**, **Avis** et **Photos de clients**. Quelques modèles sont proposés au départ : modifiez-les, supprimez-les ou ajoutez les vôtres.' },
          { list: [
            '`{prenom}` est remplacé par le prénom du client, `{produit}` par le nom du galet (avis et photos), `{boutique}` par « Les galets d’Ambre ». Les boutons « Insérer » les placent à l’endroit du curseur ; l’aperçu montre le résultat.',
            '« Proposer dans » choisit les pages où la réponse apparaît. Les flèches ↑ ↓ règlent l’ordre du menu.',
            'Messages : la réponse choisie se retouche dans le cadre, puis **Envoyer par ma messagerie** ouvre votre application d’e-mail avec le texte déjà écrit (ou **Copier la réponse** pour la coller ailleurs).',
            'Avis et photos : le texte s’ajoute dans le champ de réponse ; relisez puis enregistrez ou publiez comme d’habitude.',
            'Ces textes ne sont jamais visibles du public. Pensez à **Enregistrer** (ou Ctrl + S) après vos modifications.',
          ] },
        ],
      },
      {
        id: 'carnets',
        title: 'Carnets de suivi',
        pages: ['/admin/carnets'],
        blocks: [
          { steps: [
            'Depuis une commande payée ou un devis accepté, cliquez sur **Carnet de suivi** (ou tapez son numéro ici).',
            'Choisissez l’étape (esquisse, peinture, Posca, vernis, prêt à partir, petit mot), ajoutez une photo et un message.',
            'Laissez cochée la case **Prévenir le client par e-mail**, puis publiez.',
          ] },
          { p: 'Le client retrouve son carnet dans **Mon compte**, par le lien de l’e-mail, et — même sans compte — sur la page **Suivre ma commande** : un encadré « Sur l’établi » y montre la dernière photo et le lien vers le carnet.' },
          { p: 'Les photos du carnet apparaissent aussi, sans les messages, dans la section « La naissance de la pièce » du certificat.' },
        ],
      },
    ],
  },
  {
    id: 'boutique',
    title: 'Boutique',
    sections: [
      {
        id: 'produits',
        title: 'Ajouter un produit',
        pages: ['/admin/produits'],
        blocks: [
          { steps: [
            'Boutique → Produits → **Nouveau**.',
            'Remplissez le nom, la description, le prix, la catégorie, le stock et les photos. Les photos sont réduites avant l’envoi, puis converties automatiquement (voir plus bas).',
            'Rubrique Personnalisation, au choix : « Prénom » et/ou couleurs au choix (avec un supplément éventuel), ou « Galet mystère ».',
            'Publiez. Un produit en brouillon reste invisible pour les clients.',
          ] },
          { p: 'Remettre du stock sur un produit épuisé prévient automatiquement les personnes inscrites à l’alerte « retour en stock ».' },
          { h: 'Mettre en forme la description' },
          { list: [
            '**Entrée** passe à la ligne ; une **ligne vide** commence un nouveau paragraphe.',
            'Sélectionnez un mot puis cliquez sur **Gras** ou **Italique** (le texte s’entoure de `**…**` ou `*…*`).',
            '**Liste** : une ligne par point, chacune commençant par « - ». **Sous-titre** : une ligne commençant par « ### ».',
            '**Lien** : `[texte](https://…)` ou une page du site, ex. `[créer mon mandala](/mon-mandala)`.',
            'L’onglet **Aperçu** montre le rendu exact de la fiche produit. Le slider d’accueil et l’aperçu rapide affichent le texte sans mise en forme.',
          ] },
          { h: 'Dupliquer un produit' },
          { p: 'Le bouton **Dupliquer** (dans la liste des produits ou en bas de la fiche) ouvre un nouveau produit déjà rempli : même catégorie, prix, description, caractéristiques, personnalisation, traduction et photos, avec « (copie) » à la fin du nom. Changez ce qui diffère (prénom, photo, prix) puis **Créer le produit**. La copie est en brouillon : elle n’apparaît sur le site qu’une fois « Publié » coché. Les avis du produit d’origine ne sont pas copiés.' },
          { h: 'Les photos' },
          { list: [
            '**📷 Prendre une photo** ouvre directement l’appareil photo du téléphone ; **🖼️ Choisir des photos** en ajoute plusieurs d’un coup depuis la galerie. Sur ordinateur, vous pouvez aussi glisser des fichiers sur l’encadré Photos.',
            'Chaque photo est réduite dans le téléphone avant l’envoi (1600 px, la taille que garde le site) : une photo de 5 à 8 Mo part en 300 à 500 Ko, rapide même en 4G. Le message vert indique le gain.',
            'Pour changer l’ordre, faites glisser une photo par sa poignée **⠿** (au doigt ou à la souris) sur la case voulue, ou utilisez les flèches ← →. La première case est la photo principale (cartes produit, slider).',
            'Pensez à **Enregistrer** : l’ordre et les nouvelles photos ne sont pris en compte qu’à l’enregistrement.',
            'Photo refusée au format HEIC : dans les réglages de l’appareil photo, choisissez « Le plus compatible » (iPhone) ou le format JPEG, ou utilisez le bouton 📷.',
          ] },
        ],
      },
      {
        id: 'categories',
        title: 'Catégories',
        pages: ['/admin/categories'],
        blocks: [
          { p: 'Tapez le nom de la nouvelle catégorie (et son nom anglais, facultatif), puis ajoutez-la. Une catégorie qui contient encore des produits ne peut pas être supprimée : déplacez d’abord ses produits.' },
        ],
      },
      {
        id: 'promos',
        title: 'Codes promo et cartes cadeau',
        pages: ['/admin/promos'],
        blocks: [
          { h: 'Créer un code promo' },
          { steps: [
            '**Nouveau code** : choisissez le code (ex. NOEL10) et le type de remise, en pourcentage ou en montant fixe.',
            'Facultatif : achat minimum, dates de validité, nombre d’utilisations maximum.',
            'Enregistrez. Le tableau montre combien de fois chaque code a servi.',
          ] },
          { h: 'Cartes cadeau' },
          { p: 'Les cartes cadeau vendues apparaissent avec leur destinataire et leur solde. **Annuler** bloque une carte ; **Réactiver** la rend de nouveau utilisable.' },
        ],
      },
      {
        id: 'livraison',
        title: 'Frais de port',
        pages: ['/admin/livraison'],
        blocks: [
          { list: [
            'Les modes proposés (Colissimo à domicile, point relais Mondial Relay, lettre suivie La Poste), leurs zones et leurs tarifs se règlent ici.',
            'Le client choisit son mode au panier ; pour un point relais, il le sélectionne sur une carte.',
          ] },
          { note: 'Le code Mondial Relay de test (`BDTEST`) est à remplacer par le vôtre avant le lancement.' },
        ],
      },
      {
        id: 'alertes-stock',
        title: 'Alertes retour en stock',
        pages: ['/admin/alertes-stock'],
        blocks: [
          { p: 'Sur un produit épuisé, les visiteurs peuvent demander à être prévenus. Quand vous remettez du stock (fiche produit, champ « Stock »), chacun reçoit un seul e-mail, puis son adresse est supprimée.' },
          { p: 'Cette liste montre la demande par produit : pratique pour décider quoi repeindre en priorité.' },
        ],
      },
      {
        id: 'bientot',
        title: 'Bientôt disponible',
        pages: ['/admin/bientot'],
        blocks: [
          { p: 'Le mode « Bientôt disponible » remplace le site par une page d’attente pour les visiteurs. Connecté en administrateur, vous voyez toujours le site, avec un bandeau d’information.' },
          { steps: [
            'Cliquez sur **Activer « Bientôt disponible »** et rédigez le titre et le texte de la page d’attente.',
            'Facultatif : une date d’ouverture, affichée avec le nombre de jours restants. Cochez **Ouvrir le site automatiquement à cette date** pour que le site s’ouvre à minuit le jour J.',
          ] },
          { p: 'Pour voir la page comme un visiteur, ouvrez le site dans une fenêtre de navigation privée.' },
        ],
      },
      {
        id: 'certificats',
        title: 'Certificats d’authenticité',
        pages: ['/admin/certificats'],
        blocks: [
          { p: 'Chaque pièce vendue reçoit automatiquement un certificat (numéro, code, photo, propriétaire) au paiement. Ici, vous pouvez :' },
          { list: [
            'régler la technique par défaut et la signature (écrite en police manuscrite) ;',
            'ajouter l’histoire d’une pièce ou annuler un certificat (bouton **Modifier**) ;',
            'imprimer la carte à glisser dans le colis (bouton **Carte**, format carte de visite avec QR code) ;',
            'créer les certificats d’une ancienne commande avec son numéro (CMD-…).',
          ] },
        ],
      },
      {
        id: 'galet-message',
        title: 'Galet message',
        pages: ['/admin/galets-messages'],
        blocks: [
          { p: 'L’acheteur laisse un message écrit et/ou vocal pour la personne qui recevra le galet. Vous glissez dans le colis une petite carte avec un QR code : en la scannant, le destinataire ouvre une enveloppe et découvre le message.' },
          { h: 'Côté client' },
          { list: [
            'Après le paiement, un lien **Écrire mon message** apparaît sur la page de confirmation, dans l’e-mail de confirmation et dans Mon compte (même sans compte, le lien de l’e-mail suffit).',
            'Il écrit jusqu’à 1000 caractères et peut enregistrer un vocal au micro de son téléphone ou de son ordinateur (ou choisir un fichier audio). Un aperçu montre ce que verra le destinataire.',
            'Il peut modifier ou supprimer son message jusqu’à l’expédition du colis.',
            'Le destinataire peut **dire merci** : l’acheteur reçoit ses mots par e-mail (3 fois au plus, rien n’est conservé sur le site).',
          ] },
          { h: 'Préparer le colis' },
          { steps: [
            'Dans Ventes → Commandes, un 💌 à côté du numéro signale une commande avec un message.',
            'Ouvrez la commande et cliquez sur **Imprimer la carte** (ou ici, **Imprimer les cartes à préparer** pour toutes d’un coup). Format carte de visite : papier épais, puis découpez.',
            'Glissez la carte dans le colis, puis passez la commande en « Expédiée » : le message ne peut plus être modifié.',
          ] },
          { p: 'Si le client modifie son message après l’impression, la carte reste valable : le QR code mène toujours à la dernière version.' },
          { h: 'Réglages' },
          { list: [
            'Proposer ou non les messages vocaux, et leur durée maximale (30 à 120 secondes).',
            'Le texte d’invitation affiché en haut de la page de rédaction.',
          ] },
          { note: 'Le contenu des messages est privé : le back-office montre seulement s’il y a un texte ou un vocal, et si le message a été ouvert. Vous pouvez scanner une carte pour l’essayer avant l’envoi : les ouvertures ne sont comptées qu’après l’expédition. Les messages sont supprimés automatiquement 2 ans après leur rédaction (tâche planifiée de purge).' },
          { p: 'Si vous désactivez l’option, plus personne ne peut écrire de nouveau message, mais les cartes déjà envoyées fonctionnent toujours.' },
        ],
      },
      {
        id: 'trouveur',
        title: 'Trouveur de cadeau',
        pages: ['/admin/trouveur-cadeau'],
        blocks: [
          { p: 'Le visiteur répond à quelques questions et le site lui propose les galets les plus adaptés.' },
          { steps: [
            'Rédigez jusqu’à 5 questions de 2 à 8 réponses (le budget et la personnalisation sont toujours demandés en plus).',
            'Reliez chaque réponse à des catégories et à des mots-clés présents dans le nom ou la description des produits.',
            'Enregistrez, puis testez la page « Trouver un cadeau » sur le site.',
          ] },
          { p: 'Pour les emojis : sous Ubuntu, application **Caractères** (copier-coller).' },
        ],
      },
      {
        id: 'mystere',
        title: 'Galet mystère',
        pages: ['/admin/galet-mystere'],
        blocks: [
          { steps: [
            'Ici, réglez la liste des thèmes proposés, avec leurs emojis.',
            'Créez un produit normal (par exemple « Galet mystère », avec une photo surprise et un stock suffisant) et cochez **Galet mystère** dans sa rubrique Personnalisation.',
            'Le client choisit un thème, sans supplément. Le thème et sa précision apparaissent dans le détail de la commande.',
          ] },
          { note: 'Évitez les photos du motif dans le carnet de suivi, pour garder la surprise.' },
        ],
      },
      {
        id: 'galet-du-mois',
        title: 'Galet du mois',
        pages: ['/admin/galet-du-mois'],
        blocks: [
          { steps: [
            'Cliquez sur **Programmer un mois**.',
            'Choisissez le mois, le galet, un titre facultatif et son histoire.',
            'Enregistrez. Programmez plusieurs mois d’avance : le site change de galet tout seul le 1er du mois.',
          ] },
          { p: 'Astuce : un petit stock (3 exemplaires) en fait une vraie édition limitée.' },
        ],
      },
    ],
  },
  {
    id: 'atelier',
    title: 'Atelier',
    sections: [
      {
        id: 'ateliers',
        title: 'Ateliers',
        pages: ['/admin/ateliers'],
        blocks: [
          { p: 'Créez les sessions (date, nombre de places, prix). Les clients réservent et paient en ligne, et peuvent annuler jusqu’à 48 heures avant.' },
        ],
      },
      {
        id: 'agenda',
        title: 'Agenda des marchés',
        pages: ['/admin/agenda'],
        blocks: [
          { p: 'Ajoutez la date, le lieu et les horaires de chaque marché. Le prochain marché à moins de 30 jours s’affiche sur l’accueil.' },
        ],
      },
      {
        id: 'realisations',
        title: 'Réalisations',
        pages: ['/admin/realisations'],
        blocks: [
          { steps: [
            '**Nouvelle réalisation** : titre, description, lieu, date et catégorie (qui sert de filtre, ex. « Chambre d’enfant »).',
            'Ajoutez les photos (12 au maximum) et, si vous l’avez, une photo « avant ».',
            'Réglez l’ordre d’affichage (0 = en premier).',
          ] },
        ],
      },
    ],
  },
  {
    id: 'communaute',
    title: 'Communauté',
    sections: [
      {
        id: 'avis',
        title: 'Avis clients',
        pages: ['/admin/avis'],
        blocks: [
          { p: 'Les avis arrivent dans l’onglet **À modérer**. **Publier** les met en ligne ; vous pouvez ajouter une réponse publique de la boutique, avant ou après publication. **Remettre à modérer** retire un avis du site.' },
          { p: 'Après une expédition, la tâche planifiée des demandes d’avis invite le client à en laisser un (une seule fois).' },
        ],
      },
      {
        id: 'photos-clients',
        title: 'Vos galets chez vous (photos de clients)',
        pages: ['/admin/photos-clients'],
        blocks: [
          { steps: [
            'Le client envoie une photo de son galet depuis Mon compte ou la fiche produit.',
            'Validez-la pour la mettre en ligne (le client est prévenu par e-mail).',
            '**Répondre** : votre réponse s’affiche sous la photo, et le client reçoit un e-mail à la première réponse.',
          ] },
        ],
      },
      {
        id: 'voyageurs',
        title: 'Galets voyageurs',
        pages: ['/admin/galets-voyageurs'],
        blocks: [
          { steps: [
            '**Nouveau galet** : nom, photo, histoire, lieu de départ.',
            'Imprimez l’étiquette avec son QR code, collez-la sous le galet, puis déposez-le.',
            'Qui le trouve scanne le QR code, déclare sa découverte (prénom, ville, photo facultative) et peut annoncer où il va le redéposer.',
            'Validez les photos reçues. La carte, les kilomètres et l’encart de l’accueil se mettent à jour tout seuls.',
          ] },
          { p: 'Si la personne ne partage pas sa position, le galet est placé d’après la ville indiquée (arrondi à environ 1 km).' },
        ],
      },
      {
        id: 'collection',
        title: 'Ma collection et les badges',
        pages: ['/admin/collection'],
        blocks: [
          { p: 'Dans Mon compte, l’onglet **Ma collection** présente tous les galets achetés par le client comme une vitrine (photo, date, certificat, carnet de suivi), avec des **badges** qui se débloquent tout seuls.' },
          { list: [
            'Galets : Premier galet (1), Collectionneur (5), Grand collectionneur (10) ; Fidèle (3 commandes).',
            'Participation : Cœur généreux (galet message, emballage ou carte cadeau), Critique (avis publié), Ambassadeur (photo publiée), Parrain (filleul).',
            'Options : Audacieux (galet mystère), Galet du mois, Apprenti peintre (atelier), Mur peint (fresque). Masqués si l’option est désactivée.',
          ] },
          { p: 'Les badges pas encore obtenus apparaissent en gris avec la progression (« Plus que 2 galets »). Un nouveau badge est marqué **Nouveau !** jusqu’à ce que le client ouvre sa collection.' },
          { h: 'Récompenser les collectionneurs' },
          { steps: [
            'Indiquez un montant pour Collectionneur (5 galets) et/ou Grand collectionneur (10 galets). 0 = pas de bon.',
            'Enregistrez. Le client voit « Un bon d’achat de 5 € à la clé » sous le badge.',
            'Au paiement de la commande qui fait atteindre le palier, un bon d’achat (carte cadeau valable un an) est créé et envoyé par e-mail.',
          ] },
          { note: 'Un client qui avait déjà atteint le palier avant que vous régliez le bon ne le reçoit pas : seule la commande qui fait franchir le palier compte. Les bons offerts apparaissent en bas de la page et dans Codes promo et cartes cadeau.' },
          { p: 'Pour remplir tout de suite les compteurs avec les clients existants, lancez une fois `php bin/console app:collection:sync --env=prod` (aucun bon ni e-mail).' },
        ],
      },
      {
        id: 'vote',
        title: 'Vote du prochain motif',
        pages: ['/admin/vote'],
        blocks: [
          { p: 'Vous proposez 2 à 4 esquisses et vos visiteurs choisissent le prochain galet. Les résultats s’affichent après le vote (pour ne pas influencer), et le gagnant est annoncé à la date de fin.' },
          { h: 'Lancer un vote' },
          { steps: [
            '**Nouveau vote** : la question (« Quel sera le galet de février ? »), un petit texte facultatif, et les dates de début et de fin.',
            'Ajoutez 2 à 4 esquisses : une photo et un nom chacune (photo carrée de préférence).',
            '**Lancer le vote**. Il apparaît sur la page « Votez pour le prochain galet » (lien en pied de page) et dans l’encadré de l’accueil (Site → Page d’accueil pour le placer).',
          ] },
          { p: 'Pendant le vote, vous pouvez corriger un nom ou une photo, ou ajouter une esquisse. Une esquisse qui a déjà des voix ne peut plus être retirée.' },
          { h: 'Après le vote' },
          { steps: [
            'Le gagnant est annoncé automatiquement (🏆) à la date de fin, sur la page et sur l’accueil pendant 45 jours.',
            'Peignez-le et mettez-le en vente comme un produit normal.',
            'Sur la carte du vote, choisissez ce produit et cliquez sur **Relier et prévenir les votants** : le lien apparaît sur la page, et les votants qui l’ont demandé reçoivent un e-mail (une seule fois).',
          ] },
          { note: 'Un vote par navigateur, et 5 au plus depuis une même connexion internet (une famille, un bureau) : c’est un vote amical, pas une élection. L’adresse IP n’est pas conservée (seulement une empreinte chiffrée, effacée 6 mois après la fin), et les e-mails des votants sont effacés juste après l’envoi.' },
          { p: 'Les clients connectés qui votent gagnent le badge 🗳️ Juré dans Ma collection.' },
        ],
      },
      {
        id: 'detourage',
        title: 'Retouche de photo (netteté, détourage)',
        pages: ['/admin/detourage'],
        blocks: [
          { p: 'Retirez le fond d’une photo pour ne garder que le galet, sur fond transparent : il ressort mieux dans la boutique et se pose joliment sur la photo des clients dans « Le voir chez moi ». Tout se fait dans votre navigateur.' },
          { h: 'Sur une fiche produit' },
          { steps: [
            'Sous la photo, cliquez sur **✂️ Retoucher**.',
            'Le fond est retiré automatiquement à partir des bords de la photo. Réglez la **Tolérance** si nécessaire : plus haut, elle efface davantage autour du galet.',
            '**Rogner le bord** enlève le liseré de couleur du fond ; **Adoucir le contour** évite un bord en escalier.',
            'Retouchez au **pinceau** : « Effacer » pour le fond oublié, « Garder » pour rendre une partie du galet effacée par erreur. **↶ Annuler** revient en arrière.',
            'Vérifiez sur l’aperçu **Damier**, **Clair** et **Sombre**, puis **Enregistrer dans la fiche** : la photo détourée remplace l’ancienne. Pensez à enregistrer le produit.',
          ] },
          { p: '**Recadrer en carré autour du galet** (coché) centre le galet avec une petite marge : idéal pour les cartes de la boutique.' },
          { h: 'N’importe quelle photo' },
          { p: 'Boutique → **Retouche de photo** : choisissez ou déposez une photo, détourez-la puis **Télécharger en PNG** (ou WebP, plus léger) : pour vos réseaux sociaux, un flyer, une étiquette…' },
          { h: 'Netteté' },
          { p: '**✨ Netteté IA** reconstruit les détails d’une photo un peu floue, petite ou prise en faible lumière (bruit). La première fois, l’IA se télécharge (environ 5 Mo), puis le calcul prend de quelques secondes (avec carte graphique) à une minute environ (sans). Réglez l’**Intensité de l’IA** si le résultat paraît trop « lisse » ou artificiel, et comparez avec le curseur **Avant / Après**. La **Netteté classique** accentue légèrement les contours, instantanément.' },
          { p: 'Pour seulement rendre une photo plus nette, sans retirer le fond : choisissez **Sans détourage**.' },
          { note: 'L’IA améliore une photo un peu douce ; elle ne peut pas sauver une photo vraiment floue (bougé fort, mise au point sur le fond) : elle inventerait une texture artificielle. Dans ce cas, mieux vaut reprendre la photo.' },
          { h: 'Détourage IA' },
          { p: 'Pour un fond chargé (herbe, sable, bois, tissu à motifs) ou un galet de la même couleur que le fond, choisissez **✨ Détourage IA** : une intelligence artificielle repère le galet comme sujet principal de la photo. La première fois, elle se télécharge (environ 5 Mo, quelques secondes), puis elle reste en mémoire. Réglez le **Seuil de l’IA** (plus haut : contour plus serré) ; le pinceau, le contour et les aperçus fonctionnent de la même façon. Tout se passe dans votre navigateur : aucune photo n’est envoyée à un service extérieur.' },
          { note: 'Le mode **Fond uni** reste le plus précis pour un galet photographié sur papier, drap ou plan de travail clair. L’IA travaille sur une image réduite : sur les contours très fins, un passage de pinceau peut être utile.' },
        ],
      },
      {
        id: 'mises-en-scene',
        title: 'Mises en scène',
        pages: ['/admin/decors'],
        blocks: [
          { p: 'Posez automatiquement un galet détouré sur vos propres décors (étagère, rebord de fenêtre, jardin, bureau…), à la bonne taille et avec son ombre : de belles photos d’ambiance sans nouvelle séance photo.' },
          { h: 'Préparer les décors (une fois)' },
          { steps: [
            'Photographiez chaque décor **vide**, à la lumière du jour, à hauteur de la surface où le galet sera posé.',
            'Boutique → **Décors (mises en scène)** → **+ Ajouter des décors**.',
            'Sur chaque photo, **cliquez ou glissez** pour placer le galet d’exemple là où les galets seront posés.',
            'Réglez **Taille d’un galet de 8 cm** pour que le galet d’exemple ait une taille réaliste, et indiquez **d’où vient la lumière** (l’ombre part du côté opposé).',
            '**Enregistrer**.',
          ] },
          { h: 'Dans une fiche produit' },
          { steps: [
            'Détourez la photo du galet (**✂️ Retoucher**) et enregistrez.',
            'Dans **Mises en scène**, choisissez la photo détourée puis **🪴 Créer les mises en scène**.',
            'Ajustez la **Taille du galet** si besoin, décochez les images que vous ne voulez pas, puis **Ajouter les images cochées aux photos**. Pensez à enregistrer le produit.',
          ] },
          { note: 'L’échelle suit la **largeur (cm)** du produit (galet de 8 cm par défaut) : renseignez-la pour des proportions justes. L’outil se masque dans Options du site (case « Mises en scène »).' },
        ],
      },
      {
        id: 'galet-cache',
        title: 'Galet caché',
        pages: ['/admin/galet-cache'],
        blocks: [
          { p: 'Un petit jeu pour faire visiter le site : chaque semaine, du lundi au dimanche soir, un mini galet peint se cache sur une page. Les premiers clients **connectés** qui cliquent dessus gagnent un bon d’achat à usage unique, affiché à l’écran (confettis !) et envoyé par e-mail.' },
          { h: 'Mettre en route' },
          { steps: [
            'Cochez **Activer le jeu du galet caché**.',
            'Réglez le nombre de **gagnants par semaine** (5 par défaut), le **montant du bon** (5 €), le **minimum d’articles** pour l’utiliser (25 €) et sa **validité** (30 jours).',
            '**Cachette** : laissez « Tirée au sort chaque semaine » (conseillé). Vous pouvez aussi imposer une page, par exemple pour mettre en avant les cartes cadeaux.',
            '**Enregistrer**. La page « Le galet caché » (lien en pied de page) explique le jeu, donne l’indice de la semaine et le règlement. Sur l’accueil, un encart « Jeu de la semaine » annonce le jeu et les bons restants (Site → Page d’accueil pour le déplacer ou le masquer).',
          ] },
          { p: 'L’indice est automatique : le nom de la page (« Il se cache dans la boutique… ») ou, pour une fiche produit, l’initiale du galet. Le jeu consiste à repérer le mini galet sur la page : il frémit de temps en temps.' },
          { p: 'Le tirage est fait par le serveur : la réponse n’est pas dans le code du site. La carte « Cette semaine » vous montre où il est, avec un lien pour aller le voir.' },
          { h: 'Les gagnants' },
          { p: 'La liste montre qui a trouvé le galet, quand, le code remis et s’il a déjà servi. Les bons sont de vrais codes promo (montant fixe, une seule utilisation) : vous les retrouvez aussi dans Codes promo & cartes cadeau.' },
          { p: '**Renvoyer l’e-mail** : envoie tout de suite l’e-mail du bon au gagnant (sans file d’attente) et affiche le résultat. Si le serveur d’e-mail le refuse, la raison s’affiche en rouge. S’il est « envoyé » mais n’arrive pas, il est sûrement dans l’onglet Promotions ou dans les spams (Gmail classe souvent les codes de réduction en Promotions).' },
          { note: 'Un gain par personne et par semaine, et jamais plus de gagnants que prévu, même si deux personnes cliquent en même temps. Au-delà, le galet reste visible et annonce que tous les bons sont partis. Budget maximal : gagnants × montant par semaine, seulement si tous les bons sont utilisés.' },
        ],
      },
      {
        id: 'defi-ricochets',
        title: 'Défi ricochets du mois',
        pages: ['/admin/ricochets'],
        blocks: [
          { p: 'Un concours mensuel : sur la page « Défi ricochets », les clients connectés font ricocher un galet. Leur meilleur lancer du mois compte au classement ; le 1er du mois suivant, les meilleurs reçoivent automatiquement un bon d’achat par e-mail.' },
          { h: 'Mettre en route' },
          { steps: [
            'Cochez **Activer le défi ricochets du mois**.',
            'Réglez le nombre de **gagnants par mois** (1 par défaut), le **bon d’achat** (10 €), le **minimum d’articles** (25 €), sa **validité** (30 jours) et les **lancers comptés par jour** (10).',
            '**Enregistrer**. La page « Défi ricochets » (lien en pied de page), un encart sur l’accueil (Site → Page d’accueil pour le déplacer ou le masquer) et un lien sous le jeu de la page 404 apparaissent.',
          ] },
          { h: 'Pourquoi on ne peut pas tricher facilement' },
          { list: [
            'Le navigateur envoie seulement la force du lancer ; c’est le serveur qui calcule le nombre de ricochets, avec une part de hasard. Impossible d’envoyer « 50 ricochets ». Maximum : 20, pour un lâcher pile sur le trait (à quelques millisecondes près) avec un peu de chance ; la précision départage les meilleurs.',
            'Seuls les lancers des comptes connectés comptent, dans la limite du nombre par jour, avec au moins 2 secondes entre deux lancers.',
            'Le classement public montre seulement le prénom et l’initiale du nom.',
          ] },
          { h: 'Les gagnants' },
          { p: 'Le 1er du mois, au premier passage sur le site, les bons du mois écoulé sont créés (vrais codes promo à usage unique, visibles aussi dans Codes promo & cartes cadeau) et envoyés par e-mail. À égalité, le premier à avoir atteint le score gagne. **Renvoyer l’e-mail** renvoie tout de suite le bon et affiche le résultat.' },
          { note: 'Les visiteurs non connectés peuvent jouer en mode entraînement : leurs lancers ne comptent pas. Budget maximal : gagnants × montant par mois.' },
        ],
      },
      {
        id: 'parrainage',
        title: 'Parrainage',
        pages: ['/admin/parrainage'],
        blocks: [
          { p: 'Chaque client a un code dans Mon compte. Le filleul a une remise sur sa première commande (10 % par défaut, dès 30 € d’articles) ; le parrain reçoit un bon d’achat (5 € par défaut, valable un an) quand la commande est payée. Les montants se règlent ici.' },
        ],
      },
      {
        id: 'rappels',
        title: 'Rappel des dates importantes',
        pages: ['/admin/rappels'],
        blocks: [
          { p: 'Dans Mon compte → Mes dates, le client note jusqu’à 20 dates (anniversaires, fêtes) et choisit quand être prévenu (3 à 30 jours avant). Il reçoit un e-mail une fois par an et par date, avec un lien vers le trouveur de cadeau.' },
          { list: [
            'Ici : chiffres, petit mot de l’e-mail et bouton **M’envoyer un e-mail de test**.',
            'Les rappels ne partent que si la tâche planifiée quotidienne est active (voir Tâches planifiées).',
          ] },
        ],
      },
      {
        id: 'newsletter',
        title: 'Newsletter',
        pages: ['/admin/newsletter'],
        blocks: [
          { steps: [
            '**Écrire un message** : objet, texte et, si vous voulez, un bouton avec son adresse. Une ligne vide fait un nouveau paragraphe.',
            'Facultatif : la version anglaise (sinon les abonnés anglophones reçoivent le français).',
            '**M’envoyer un essai** pour vérifier le rendu, puis envoyez.',
          ] },
          { p: 'Les 20 premiers messages partent tout de suite, le reste par lots toutes les 10 minutes (tâche planifiée). Un seul envoi à la fois. Seuls les abonnés qui ont confirmé leur adresse reçoivent la newsletter.' },
        ],
      },
    ],
  },
  {
    id: 'site',
    title: 'Site',
    sections: [
      {
        id: 'accueil',
        title: 'Ordre des blocs de l’accueil',
        pages: ['/admin/accueil'],
        blocks: [
          { p: 'Les flèches ↑ ↓ déplacent un bloc, la case l’affiche ou le masque, puis **Enregistrer**. Le haut (annonce, slider, grand titre, mots qui défilent) reste fixe.' },
          { p: 'Ordre conseillé : galet du mois, nouveautés, trouveur de cadeau, « comment je peins un galet », photos des clients, avis, galets voyageurs, réassurance, prochain marché, bande du bas.' },
          { note: 'Un bloc coché mais vide (option désactivée, rien à montrer) ne s’affiche pas.' },
        ],
      },
      {
        id: 'contenu',
        title: 'Contenu du site',
        pages: ['/admin/contenu'],
        blocks: [
          { p: 'Les textes du site : grand titre de l’accueil et ses boutons, présentation « À propos », nouveautés, contact, lots de galets, mentions légales…' },
          { h: 'Bandeau d’annonce' },
          { steps: [
            'Cochez l’annonce, écrivez le titre et le texte (ex. « Commandez avant le 18 décembre »).',
            'Choisissez un thème (couleurs et petit décor) et, si besoin, un bouton vers une catégorie ou une page.',
            'Facultatif : les dates d’affichage. L’annonce apparaît et disparaît toute seule.',
          ] },
          { h: 'Mentions légales' },
          { p: 'Nom ou raison sociale, forme juridique, SIRET, adresse, hébergeur et **médiateur de la consommation** (obligatoire pour vendre à des particuliers).' },
          { p: '**Rétablir les textes d’origine** remet les textes par défaut.' },
        ],
      },
      {
        id: 'slider',
        title: 'Slider d’accueil',
        pages: ['/admin/slider'],
        blocks: [
          { p: 'Mode **Automatique** : les premiers produits publiés de la boutique, avec le nombre de produits choisi. Sinon, choisissez les produits et leur ordre (seuls les produits publiés peuvent être choisis). Réglez aussi la durée entre deux produits.' },
          { p: 'Sans produit à afficher, le slider est masqué.' },
        ],
      },
      {
        id: 'blog',
        title: 'Blog',
        pages: ['/admin/blog'],
        blocks: [
          { steps: [
            '**Nouvel article** : titre, image, texte (gras, titres, listes, liens).',
            'Publiez.',
            'Refaites un build du site pour que l’article entre dans le plan du site.',
          ] },
        ],
      },
      {
        id: 'faq',
        title: 'FAQ',
        pages: ['/admin/faq'],
        blocks: [
          { p: '**Nouvelle question** : question et réponse, en français et en anglais, et position (0 = en premier).' },
        ],
      },
      {
        id: 'journal',
        title: 'Journal d’activité',
        pages: ['/admin/journal'],
        blocks: [
          { p: 'La trace des actions faites dans le back-office (qui, quoi, quand) et des connexions. Utile pour retrouver qui a modifié une commande ou un produit.' },
        ],
      },
    ],
  },
  {
    id: 'technique',
    title: 'Technique',
    sections: [
      {
        id: 'cron',
        title: 'Tâches planifiées',
        blocks: [
          { p: 'Ces tâches font tourner le site en arrière-plan ; elles se gèrent dans N0C → Tâches Cron. Sans la première, plus aucun e-mail ne part. Remplacez `~/dab.api` par le dossier de votre API.' },
          { table: {
            head: ['Fréquence', 'Rôle', 'Commande'],
            rows: [
              ['Chaque minute', 'Envoi des e-mails (indispensable)', '`cd ~/dab.api && php bin/console messenger:consume async --time-limit=55 --memory-limit=128M --env=prod`'],
              ['Toutes les 15 min', 'Rattrapage des paiements Stripe', '`cd ~/dab.api && php bin/console app:sync-payments --env=prod`'],
              ['Toutes les 10 min', 'Newsletter par lots', '`cd ~/dab.api && php bin/console app:newsletter-send --env=prod`'],
              ['Toutes les heures', 'Rappel des paniers non finalisés', '`cd ~/dab.api && php bin/console app:remind-abandoned --env=prod`'],
              ['Chaque jour, 9 h 15', 'Rappel des dates importantes', '`cd ~/dab.api && php bin/console app:send-date-reminders --env=prod`'],
              ['Chaque jour, 9 h 30', 'Demandes d’avis', '`cd ~/dab.api && php bin/console app:request-reviews --env=prod`'],
              ['Chaque nuit, 3 h', 'Suppression des données périmées (RGPD), dont les galets messages de plus de 2 ans et les empreintes des votes terminés depuis 6 mois', '`cd ~/dab.api && php bin/console app:purge-data --env=prod`'],
            ],
          } },
          { p: 'Pour tester sans rien envoyer, ajoutez `--dry-run` (rappels, avis, paniers, purge).' },
          { h: 'Commandes utiles à la main' },
          { list: [
            '`app:create-admin` : créer ou mettre à jour un compte administrateur.',
            '`app:disable-2fa` : désactiver la double authentification d’un compte (téléphone perdu).',
            '`app:travelers:locate` : placer sur la carte les galets voyageurs enregistrés sans position.',
            '`app:optimize-images` : optimiser les anciennes photos de produits.',
            '`app:collection:sync` : enregistrer les badges déjà mérités par les clients (une fois, après l’activation de Ma collection).',
          ] },
        ],
      },
      {
        id: 'mise-a-jour',
        title: 'Déployer une mise à jour',
        blocks: [
          { steps: [
            '**API** : sauvegarde de la base (`mysqldump`), récupération des fichiers (`git pull`), puis `php bin/console doctrine:migrations:migrate --dry-run` et la même commande sans `--dry-run`.',
            'Toujours côté API : `php bin/console cache:clear --env=prod`, puis `php bin/console doctrine:schema:validate`.',
            '**Site** : `npm run build` sur votre ordinateur, puis envoi du dossier `dist` sur le serveur.',
          ] },
          { p: 'Après un nouvel article de blog ou l’activation d’une option, refaites un build pour mettre à jour le plan du site.' },
        ],
      },
      {
        id: 'securite',
        title: 'Règles de sécurité',
        blocks: [
          { list: [
            'Les mots de passe et clés (Stripe, e-mail, base de données) ne vont que dans le fichier `.env.local` du serveur (droits 600), jamais dans Git.',
            'Ne jamais modifier `APP_SECRET`.',
            'Ne jamais utiliser `doctrine:schema:update --force` en production : toujours les migrations.',
            'Ne jamais faire de commit sur le serveur : il ne fait que récupérer les mises à jour.',
            '`npm audit fix` se lance sur votre ordinateur, pas sur le serveur.',
          ] },
        ],
      },
      {
        id: 'lancement',
        title: 'Check-list avant le lancement',
        blocks: [
          { list: [
            'Mentions légales complètes (Site → Contenu du site), dont le médiateur de la consommation.',
            'CGV et politique de confidentialité relues par un professionnel.',
            'Vrai code Mondial Relay et vrais tarifs de livraison.',
            'Stripe en mode réel (clés de production dans `.env.local`) et webhook vérifié.',
            'Conservation des données Google Analytics réglée sur 14 mois.',
            'Tâches planifiées actives (un e-mail de test part, un rappel de date de test arrive).',
            'Options choisies et ordre des blocs de l’accueil réglé.',
            'Une commande test complète : paiement, expédition, certificat, rétractation.',
            'Un build du site pour mettre à jour le plan du site.',
          ] },
        ],
      },
    ],
  },
];

// Section qui explique une page du back-office (« /admin/produits/12 » → « Ajouter un produit »)
export function helpFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/admin';
  let best = null;
  HELP.forEach((chapter) => chapter.sections.forEach((s) => (s.pages ?? []).forEach((p) => {
    const match = p === '/admin' ? path === '/admin' : path === p || path.startsWith(`${p}/`);
    if (match && (!best || p.length > best.len)) best = { id: s.id, len: p.length };
  })));
  return best?.id ?? null;
}

// Texte brut d'une section, pour la recherche
export function sectionText(s) {
  const parts = [s.title];
  s.blocks.forEach((b) => {
    if (b.p || b.h || b.note) parts.push(b.p || b.h || b.note);
    if (b.steps || b.list) parts.push(...(b.steps || b.list));
    if (b.table) parts.push(...b.table.head, ...b.table.rows.flat());
  });
  return parts.join(' ').replace(/\*\*|`/g, '');
}
