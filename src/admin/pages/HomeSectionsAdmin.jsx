import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { HOME_SECTION_IDS, homeSections } from '../../services/defaultContent.js';
import { setContentCache, useContent } from '../../store/store.js';
import { Btn, Card, ErrorBox, PageHeader } from '../ui.jsx';

// Description de chaque bloc (et de quoi dépend son affichage)
const INFO = {
  pebbleOfMonth: ['🌟 Galet du mois', 'Si l’option est activée et qu’un galet est programmé pour le mois.'],
  latest: ['🆕 Nouveautés', 'Les dernières créations (titre et nombre dans Contenu du site).'],
  poll: ['🗳️ Vote du prochain motif', 'Si l’option est activée : le vote en cours, ou le résultat du dernier vote pendant 45 jours.'],
  hiddenPebble: ['🔎 Galet caché', 'Si le jeu est activé : annonce le jeu, les bons restants de la semaine et mène à l’indice.'],
  ricochet: ['🪨 Défi ricochets', 'Si le défi est activé : le défi du mois, le record en cours et un lien pour jouer.'],
  giftFinder: ['🎁 Trouveur de cadeau', 'Si l’option est activée.'],
  paintStory: ['🎨 Comment je peins un galet', 'Les étapes de création (Contenu du site).'],
  photos: ['📸 Vos galets chez vous', 'Si l’option est activée et qu’il y a au moins 3 photos en ligne.'],
  reviews: ['⭐ Avis clients', 'Les avis mis en avant.'],
  travelers: ['🌍 Galets voyageurs', 'Si l’option est activée et qu’au moins un passage a été déclaré : chiffres du voyage et dernière découverte.'],
  trust: ['✅ Réassurance', 'Livraison, paiement sécurisé, fait main…'],
  nextMarket: ['📍 Prochain marché', 'Si l’agenda est activé et qu’un marché a lieu dans les 30 jours.'],
  band: ['🌊 Vagues et bande du bas', 'Les deux blocs de texte avec bouton, sur fond sable.'],
};
const move = (list, i, d) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; };
const DEFAULT_ORDER = HOME_SECTION_IDS.map((id) => ({ id, visible: true }));

// Page d'accueil : ordre et affichage des blocs situés sous le grand titre
export default function HomeSectionsAdmin() {
  const content = useContent();
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  useEffect(() => { if (content && !list) setList(homeSections(content.homeSections)); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return <PageHeader title="Page d’accueil" />;

  const change = (l) => { setList(l); setMessage(null); };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      setContentCache(await api.content.save({ homeSections: list })); // PUT /api/content
      setMessage('Page d’accueil enregistrée : rechargez le site pour voir le nouvel ordre.');
    } catch (e) { setError(e); }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Page d’accueil">
        <a className="text-sm underline" href="/" target="_blank" rel="noreferrer">Voir l’accueil</a>
      </PageHeader>
      <Card className="mb-4 p-5 text-sm">
        <p>Choisissez l’ordre des blocs et ceux à afficher. Le bandeau d’annonce, le slider, le grand titre et les mots qui défilent restent toujours en haut.
          Un bloc coché mais vide (option désactivée, rien à montrer) ne s’affiche pas.</p>
      </Card>

      <Card className="mb-4 divide-y divide-sand-200">
        <div className="flex items-center gap-3 bg-sand-100 px-4 py-2 text-xs font-semibold text-black/60">
          <span className="w-6 text-center">#</span><span>En haut : annonce · slider · grand titre · mots qui défilent</span>
        </div>
        {list.map((s, i) => (
          <div key={s.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${s.visible ? '' : 'opacity-50'}`}>
            <span className="w-6 text-center text-sm font-semibold text-black/60">{i + 1}</span>
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-black" checked={s.visible}
                onChange={(e) => change(list.map((x, j) => (j === i ? { ...x, visible: e.target.checked } : x)))} />
              <span className="min-w-0 text-sm">
                <strong>{INFO[s.id][0]}</strong>
                <span className="block text-black/70">{INFO[s.id][1]}</span>
              </span>
            </label>
            <div className="flex gap-1">
              <Btn variant="ghost" disabled={i === 0} onClick={() => change(move(list, i, -1))} aria-label={`Monter « ${INFO[s.id][0]} »`}>↑</Btn>
              <Btn variant="ghost" disabled={i === list.length - 1} onClick={() => change(move(list, i, 1))} aria-label={`Descendre « ${INFO[s.id][0]} »`}>↓</Btn>
            </div>
          </div>
        ))}
        <div className="flex items-center gap-3 bg-sand-100 px-4 py-2 text-xs font-semibold text-black/60">
          <span className="w-6 text-center">↓</span><span>Pied de page</span>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={save} loading={busy}>Enregistrer</Btn>
        <Btn variant="ghost" onClick={() => change(DEFAULT_ORDER)} disabled={busy}>Revenir à l’ordre conseillé</Btn>
        {message && <span className="text-sm text-emerald-800" role="status">{message}</span>}
      </div>
      {error && <div className="mt-4"><ErrorBox error={error} /></div>}
    </>
  );
}
