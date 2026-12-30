import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import { Card, ErrorBox, PageHeader } from '../ui.jsx';
import AppNotifications from '../AppNotifications.jsx';
import IdleSetting from '../IdleSetting.jsx';

// Choix de la Touche de saison : [valeur, nom, icône]
const SEASONS = [['auto', 'Selon la date', '📅'], ['winter', 'Hiver', '❄️'], ['spring', 'Printemps', '🌸'], ['autumn', 'Automne', '🍂']];

// Toutes les options activables du site, rangées comme le menu. [clé features, nom, ce qui apparaît sur le site, page de réglages]
const GROUPS = [
  ['Ventes', [
    ['quotes', 'Devis de fresques', 'Page « Demander un devis », boutons « devis » de l’accueil, des réalisations et de la page À propos.', '/admin/devis'],
    ['muralSimulator', 'Simulation de fresque', 'Outil « Essayer un motif sur mon mur » sur la page Devis.', '/admin/simulation-fresque'],
    ['progress', 'Carnets de suivi', 'Étapes en photos dans Mon compte, e-mail au client à chaque étape.', '/admin/carnets'],
  ]],
  ['Boutique', [
    ['certificates', 'Certificats d’authenticité', 'Un certificat avec QR code pour chaque pièce vendue.', '/admin/certificats'],
    ['giftMessages', 'Galet message', 'Message écrit ou vocal à scanner, proposé après le paiement.', '/admin/galets-messages'],
    ['giftFinder', 'Trouveur de cadeau', 'Page « Trouver un cadeau », encadré d’accueil et lien en pied de page.', '/admin/trouveur-cadeau'],
    ['mystery', 'Galet mystère', 'Produits « mystère » avec choix d’un thème.', '/admin/galet-mystere'],
    ['monthlyPebble', 'Galet du mois', 'Grande carte sur l’accueil et bandeau sur la fiche du galet.', '/admin/galet-du-mois'],
    ['colorFilter', 'Filtre par couleur', 'Pastilles de couleur dans la boutique (couleurs lues sur la photo principale).', null],
    ['stickyBuy', 'Barre d’achat sur téléphone', 'Sur la fiche produit, prix et bouton « Ajouter au panier » restent en bas de l’écran quand on fait défiler.', null],
    ['quickView', 'Aperçu rapide', 'Dans la boutique, au survol d’une carte (ordinateur), une pastille ouvre photos, prix et description sans quitter la liste.', null],
    ['recentlyViewed', 'Vus récemment', 'Ruban des derniers galets consultés, en bas de la boutique et des fiches (gardé dans le navigateur du visiteur).', null],
    ['staging', 'Mises en scène (back-office)', 'Dans les fiches produits, « 🪴 Créer les mises en scène » pose le galet détouré sur vos décors, avec son ombre. Décochez pour masquer cet outil ; les photos déjà ajoutées restent.', '/admin/decors'],
    ['mandala', 'Mon mandala unique', 'Page où le visiteur tape un prénom (et une date) : un mandala de points unique s’affiche sur un galet ; il se commande et se paie en ligne avec les produits « galets mandala » choisis (sinon, un message vous est envoyé). Lien en pied de page et sur les galets personnalisables.', '/admin/mandala'],
    ['nameStones', 'Mon prénom en galets', 'Page où le visiteur écrit un prénom et le voit en galets peints (une lettre par galet, couleurs, décor, fond), télécharge l’image et commande au prix d’un galet × nombre de lettres (produits à cocher dans Boutique → Galets prénom). Lien en pied de page.', null],
    ['coloring', 'Coloriage mandala', 'Page gratuite où le visiteur colorie un mandala au doigt ou à la souris (6 motifs + motifs surprise, symétrie, gomme), puis le télécharge ou l’imprime, en couleur ou vierge. Lien en pied de page.', null],
    ['colorMatch', 'Assortir à mon intérieur', 'Page où le visiteur prend sa pièce en photo : ses couleurs sont lues dans son navigateur et les galets assortis s’affichent, avec « Le voir chez moi ». Lien au-dessus des pastilles de couleur de la boutique.', null],
    ['realSize', 'Taille réelle', 'Dessin à l’échelle sur la fiche produit : le galet à côté d’une pièce de 2 €.', null],
  ]],
  ['Atelier', [
    ['workshops', 'Ateliers de peinture', 'Page Ateliers et réservation en ligne.', '/admin/ateliers'],
    ['agenda', 'Agenda des marchés', 'Page Agenda et encadré « Prochain marché » sur l’accueil.', '/admin/agenda'],
    ['realisations', 'Réalisations', 'Galerie des fresques réalisées (menu du haut, pied de page).', '/admin/realisations'],
  ]],
  ['Communauté', [
    ['customerPhotos', 'Vos galets chez vous', 'Galerie de photos de clients, envoi depuis Mon compte.', '/admin/photos-clients'],
    ['travelers', 'Galets voyageurs', 'Carte des voyages, page de chaque galet, encadré d’accueil.', '/admin/galets-voyageurs'],
    ['collection', 'Ma collection', 'Onglet vitrine et badges dans Mon compte.', '/admin/collection'],
    ['polls', 'Vote du prochain motif', 'Page de vote, encadré d’accueil et lien en pied de page.', '/admin/vote'],
    ['hiddenPebble', 'Galet caché', 'Chaque semaine, un mini galet se cache sur une page : les premiers qui le trouvent gagnent un bon d’achat. Page « Le galet caché » et lien en pied de page.', '/admin/galet-cache'],
    ['ricochetChallenge', 'Défi ricochets du mois', 'Classement mensuel des ricochets (lancers calculés par le serveur) : les meilleurs gagnent un bon d’achat le 1er du mois suivant. Page, encart d’accueil et lien en pied de page.', '/admin/ricochets'],
    ['referral', 'Parrainage', 'Code de parrainage dans Mon compte, bon d’achat au parrain.', '/admin/parrainage'],
    ['reminders', 'Rappel des dates', 'Onglet « Mes dates » dans Mon compte, e-mails de rappel.', '/admin/rappels'],
  ]],
  ['Site', [
    ['blog', 'Blog', 'Page Blog et articles.', '/admin/blog'],
    ['vacation', 'Mode vacances', 'Bandeau « atelier fermé » et délai ou pause des commandes, aux dates choisies.', '/admin/vacances'],
    ['animations', 'Animations douces', 'Photo qui s’agrandit de la boutique à la fiche, galet qui « vole » jusqu’au panier.', null],
    ['reviewsAutoplay', 'Avis qui défilent', 'Sur l’accueil, le carrousel des avis (dès 4 avis) avance tout seul, doucement ; décochez pour qu’il ne bouge qu’à la main.', '/admin/accueil'],
    ['heroInteractive', 'Accueil interactif', 'Les points colorés autour du logo de l’accueil s’écartent au passage de la souris.', null],
    ['ricochet', 'Mini-jeu de ricochets', 'Sur la page « introuvable » (404), un petit jeu de ricochets pour faire sourire au lieu de frustrer (avec un lien vers le défi du mois s’il est activé).', null],
    ['seasonal', 'Touche de saison', 'Flocons et touches de Noël en hiver, pétales au printemps, feuilles en automne : discrets. Selon la date, ou la saison de votre choix.', null],
    ['showcase', 'Mode vitrine', 'Page /vitrine en plein écran pour une tablette sur votre stand : diaporama et QR code.', '/vitrine'],
  ]],
];
const DEFAULT_ON = ['quotes', 'workshops', 'realisations', 'animations', 'realSize', 'colorFilter', 'showcase', 'reviewsAutoplay', 'stickyBuy', 'recentlyViewed', 'heroInteractive', 'quickView', 'ricochet', 'colorMatch', 'staging', 'mandala', 'coloring', 'nameStones'];

// « Options du site » : toutes les cases d'activation au même endroit (même réglage que la case en haut de chaque page)
export default function OptionsAdmin() {
  const content = useContent();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const isOn = (key) => { const v = content.features?.[key]; return v === undefined ? DEFAULT_ON.includes(key) : v !== false; };
  const total = GROUPS.reduce((n, [, items]) => n + items.length, 0);
  const active = GROUPS.reduce((n, [, items]) => n + items.filter(([k]) => isOn(k)).length, 0);

  const toggle = async (key, label, next) => {
    setBusy(key);
    setError(null);
    setDone(null);
    try {
      setContentCache(await api.content.save({ features: { ...content.features, [key]: next } })); // PUT /api/content (options seulement)
      setDone(`${label} : ${next ? 'activé' : 'désactivé'}.`);
    } catch (e) { setError(e); }
    setBusy(null);
  };

  // Saison de la « Touche de saison » : selon la date, ou imposée
  const chooseSeason = async (mode) => {
    setBusy('seasonal');
    setError(null);
    setDone(null);
    try {
      setContentCache(await api.content.save({ seasonMode: mode }));
      setDone(`Touche de saison : ${SEASONS.find(([k]) => k === mode)[1].toLowerCase()}.`);
    } catch (e) { setError(e); }
    setBusy(null);
  };

  return (
    <>
      <PageHeader title="Options du site" />
      <p className="mb-2 max-w-3xl text-sm text-black/80">
        {active} option{active > 1 ? 's' : ''} activée{active > 1 ? 's' : ''} sur {total}. Désactiver une option la retire du site sans rien supprimer :
        les données restent, prêtes pour une réactivation. Chaque case est la même que celle en haut de la page de l’option.
      </p>
      <p className="mb-6 min-h-[1.25rem] text-sm font-medium text-emerald-800" role="status">{done}</p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
        <AppNotifications />
        <IdleSetting />
        {GROUPS.map(([group, items]) => (
          <Card key={group} className="p-5">
            <h2 className="mb-3 text-lg font-semibold">{group}</h2>
            <ul className="divide-y divide-sand-200">
              {items.map(([key, label, desc, to]) => {
                const on = isOn(key);
                return (
                  <li key={key} className="grid gap-1 py-3 sm:flex sm:items-center sm:gap-4">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={on} disabled={busy !== null} onChange={(e) => toggle(key, label, e.target.checked)} />
                      <span className="min-w-0">
                        <span className="font-semibold">{label}</span>
                        <span className={`ml-2 inline-block whitespace-nowrap rounded-full px-2 py-0.5 align-middle text-xs font-semibold ${on ? 'bg-emerald-100 text-emerald-900' : 'bg-sand-200 text-black/70'}`}>
                          {busy === key ? 'Enregistrement…' : on ? 'En ligne' : 'Désactivé'}
                        </span>
                        <span className="block text-sm text-black/70">{desc}</span>
                      </span>
                    </label>
                    {to?.startsWith('/admin') ? <Link to={to} className="ml-8 justify-self-start whitespace-nowrap text-sm font-medium underline sm:ml-0">Réglages →</Link>
                      : to ? <a href={to} target="_blank" rel="noopener" className="ml-8 justify-self-start whitespace-nowrap text-sm font-medium underline sm:ml-0">Ouvrir ↗</a> : null}
                    {key === 'seasonal' && (
                      <fieldset className="ml-8 min-w-0 sm:ml-0 sm:shrink-0" disabled={busy !== null || !on}>
                        <legend className="sr-only">Saison affichée</legend>
                        <div className="flex flex-wrap gap-1.5">
                          {SEASONS.map(([k, name, icon]) => {
                            const current = (content.seasonMode ?? 'auto') === k;
                            return (
                              <button key={k} type="button" onClick={() => !current && chooseSeason(k)} aria-pressed={current}
                                className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm font-medium disabled:opacity-50 ${current ? 'border-black bg-black text-white' : 'border-sand-300 bg-white hover:border-black'}`}>
                                <span aria-hidden="true">{icon}</span> {name}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>

      <p className="mt-6 text-sm text-black/70">
        À voir aussi : le <Link to="/admin/contenu#content-accueil-message-temporaire-noel-saint-valentin" className="underline">message temporaire de l’accueil</Link>,
        le mode <Link to="/admin/bientot" className="underline">Bientôt disponible</Link> et l’<Link to="/admin/accueil" className="underline">ordre des blocs de l’accueil</Link>.
      </p>
    </>
  );
}
