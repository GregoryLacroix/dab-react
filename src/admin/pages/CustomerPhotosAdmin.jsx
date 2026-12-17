import { useState } from 'react';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import { Btn, Card, ConfirmDialog, ErrorBox, Loading, PageHeader, Pagination } from '../ui.jsx';

const TABS = [['pending', 'À valider'], ['approved', 'En ligne'], ['rejected', 'Refusées']];
const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));
const notifyBadges = () => window.dispatchEvent(new Event('dab:reviews')); // rafraîchit les pastilles du menu

// « Vos galets chez vous » : activation (case à cocher) et modération des photos envoyées par les clients
export default function CustomerPhotosAdmin() {
  const content = useContent();
  const [tab, setTab] = useState('pending');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(() => api.customerPhotos.adminList({ status: tab, page, perPage: 24 }), [tab, page]); // GET /api/admin/customer-photos
  const list = query.data?.data ?? [];
  const meta = query.data?.meta;
  const enabled = query.data?.enabled ?? !!content.features?.customerPhotos;

  const toggle = async (on) => {
    setToggling(true);
    setError(null);
    try {
      const saved = await api.content.save({ features: { ...content.features, customerPhotos: on } }); // PUT /api/content
      setContentCache(saved);
      setMessage(on ? 'Rubrique activée : la galerie, le formulaire de partage et les photos sur les fiches produit sont visibles.' : 'Rubrique désactivée : plus rien n’est visible sur le site.');
      query.reload();
    } catch (err) { setError(err); }
    setToggling(false);
  };

  const moderate = async (p, status) => {
    setBusy(p.id);
    setError(null);
    try {
      await api.customerPhotos.moderate(p.id, status); // PATCH /api/admin/customer-photos/{id}
      setMessage(status === 'approved' ? `Photo de ${p.name} mise en ligne${p.email ? ' : un e-mail de remerciement lui est envoyé' : ''}.` : status === 'rejected' ? `Photo de ${p.name} refusée.` : 'Photo remise en attente.');
      query.reload();
      notifyBadges();
    } catch (err) { setError(err); }
    setBusy(null);
  };

  const remove = async () => {
    try {
      await api.customerPhotos.remove(removing.id); // DELETE /api/admin/customer-photos/{id}
      setMessage('Photo supprimée.');
      query.reload();
      notifyBadges();
    } catch (err) { setError(err); }
    setRemoving(null);
  };

  return (
    <>
      {removing && (
        <ConfirmDialog title="Supprimer cette photo ?" message="La photo et son fichier seront supprimés définitivement." confirmLabel="Supprimer"
          onConfirm={remove} onCancel={() => setRemoving(null)} />
      )}
      <PageHeader title="Photos clients : « Vos galets chez vous »" />

      <Card className="mb-6 p-5">
        <label className="flex items-center gap-3 text-base font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={enabled} disabled={toggling} onChange={(e) => toggle(e.target.checked)} />
          Afficher les photos de clients sur le site
        </label>
        <p className="mt-2 text-sm text-black/80">
          Activé : page « Vos galets chez vous » (lien dans le pied de page) où les clients ayant commandé peuvent partager une photo,
          encart sur l’accueil (à partir de 3 photos) et photos sur les fiches produit. Seules les photos que vous validez sont affichées.
        </p>
      </Card>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={tab === v} onClick={() => { setTab(v); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${tab === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>
            {label}{v === 'pending' && query.data?.pending > 0 ? ` (${query.data.pending})` : ''}
          </button>
        ))}
      </div>
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {query.error && <div className="mb-4"><ErrorBox error={query.error} onRetry={query.reload} /></div>}
      {query.loading && list.length === 0 && <Loading />}
      {!query.loading && list.length === 0 && (
        <Card className="p-8 text-center text-sm">{tab === 'pending' ? 'Aucune photo à valider.' : tab === 'approved' ? 'Aucune photo en ligne pour l’instant.' : 'Aucune photo refusée.'}</Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <Card key={p.id} className="overflow-hidden">
            <a href={p.image} target="_blank" rel="noreferrer" title="Ouvrir en grand"><img src={p.image} alt="" className="aspect-square w-full object-cover" loading="lazy" /></a>
            <div className="grid gap-2 p-4 text-sm">
              <p><strong>{p.name}</strong>{p.email && <span className="block text-xs text-black/70">{p.email}</span>}</p>
              {p.product && <p>Galet : <strong>{p.product.name}</strong></p>}
              {p.caption && <p className="italic">« {p.caption} »</p>}
              <p className="text-xs text-black/70">Envoyée le {when(p.createdAt)}</p>
              <div className="flex flex-wrap gap-2">
                {p.status !== 'approved' && <Btn onClick={() => moderate(p, 'approved')} loading={busy === p.id}>Valider</Btn>}
                {p.status !== 'rejected' && <Btn variant="ghost" onClick={() => moderate(p, 'rejected')} disabled={busy === p.id}>{p.status === 'approved' ? 'Retirer du site' : 'Refuser'}</Btn>}
                <Btn variant="danger" onClick={() => setRemoving(p)} disabled={busy === p.id}>Supprimer</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {meta && meta.pageCount > 1 && <div className="mt-4"><Pagination page={meta.page} pageCount={meta.pageCount} size={meta.perPage} total={meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>}
    </>
  );
}
