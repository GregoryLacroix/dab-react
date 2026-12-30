import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import useQuery from '../../services/useQuery.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, euro } from '../ui.jsx';

// « Mon prénom en galets » : produits (une taille chacun, prix d'un galet) vendus à la lettre depuis sa page
export default function LettersAdmin() {
  const content = useContent();
  const q = useQuery(() => api.products.list({ perPage: 100 }), []); // GET /api/products (avec les brouillons pour l'admin)
  const saved = () => (content.letterProducts ?? []).map(Number);
  const [ids, setIds] = useState(saved);
  const [baseline, setBaseline] = useState(() => JSON.stringify(saved()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const dirty = JSON.stringify(ids) !== baseline;
  useEffect(() => { if (!dirty) { setIds(saved()); setBaseline(JSON.stringify(saved())); } }, [JSON.stringify(content.letterProducts ?? [])]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 4 ? l : [...l, id]));
  const save = async () => {
    setSaving(true); setError(null); setDone('');
    try {
      setContentCache(await api.content.save({ letterProducts: ids })); // PUT /api/content
      setBaseline(JSON.stringify(ids)); setDone('Enregistré.');
    } catch (e) { setError(e); }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });
  const products = q.data?.data ?? [];

  return (
    <>
      <PageHeader title="Galets prénom">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <div className="mb-4 max-w-3xl space-y-2 text-sm text-black/80">
        <p>Sur la page « Mon prénom en galets », le visiteur écrit un prénom (une lettre = un galet), choisit les couleurs puis <strong>commande et paie en ligne</strong>. Cochez ici le ou les produits qui servent à cette commande : <strong>un produit par taille</strong> (par exemple « Galet lettre — petit », « — grand »), avec comme prix <strong>le prix d’un seul galet</strong> : « LÉA » fait 3 galets, donc 3 × ce prix.</p>
        <p>Ces galets étant peints à la commande, donnez-leur un <strong>stock élevé</strong> (par exemple 99 : une commande compte pour 1, quel que soit le nombre de lettres). Sur la boutique, leur fiche propose « Composer mon prénom » au lieu d’« Ajouter au panier ». Sans produit coché, la page envoie simplement un message avec le modèle.</p>
      </div>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {content.features?.nameStones === false && <p className="mb-4 text-sm text-amber-800">La page « Mon prénom en galets » est désactivée dans Options du site.</p>}
      <Card className="max-w-3xl p-4 sm:p-5">
        {q.loading && !q.data && <Loading />}
        {q.error && <ErrorBox error={q.error} />}
        {q.data && products.length === 0 && <p className="text-sm text-black/70">Aucun produit. <Link to="/admin/produits/nouveau" className="underline">Créez d’abord un produit</Link>.</p>}
        <ul className="divide-y divide-sand-200 text-sm">
          {products.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 py-2.5">
                <input type="checkbox" className="h-5 w-5" checked={ids.includes(p.id)} onChange={() => toggle(p.id)} disabled={!ids.includes(p.id) && ids.length >= 4} />
                {p.images?.[0]?.src ? <img src={p.images[0].src} alt="" className="h-10 w-10 rounded object-cover" /> : <span className="h-10 w-10 rounded bg-sand-200" />}
                <span className="min-w-0 flex-1"><span className="font-medium">{p.name}</span>
                  <span className="block text-xs text-black/60">{euro(p.price)}{p.widthCm ? ` · ${p.widthCm} cm` : ''} · stock {p.stock}{p.published === false ? ' · brouillon (non visible)' : ''}</span></span>
                {ids.includes(p.id) && p.stock < 5 && <span className="text-xs text-amber-800">stock bas</span>}
              </label>
            </li>
          ))}
        </ul>
        {ids.length >= 4 && <p className="mt-2 text-xs text-black/60">4 produits au maximum.</p>}
      </Card>
    </>
  );
}
