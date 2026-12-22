import { useState } from 'react';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import ReplyPicker from '../ReplyPicker.jsx';
import { firstName } from '../replyTemplates.js';
import { scheduleUndo } from '../undo.jsx';
import { Btn, Card, ErrorBox, Loading, PageHeader, Pagination, inputCls } from '../ui.jsx';

const TABS = [['pending', 'À valider'], ['approved', 'En ligne'], ['rejected', 'Refusées']];
const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));
const notifyBadges = () => window.dispatchEvent(new Event('dab:reviews')); // rafraîchit les pastilles du menu

// « Vos galets chez vous » : activation (case à cocher) et modération des photos envoyées par les clients
export default function CustomerPhotosAdmin() {
  const content = useContent();
  const [tab, setTab] = useState('pending');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const [hidden, setHidden] = useState(() => new Set()); // supprimées à l'écran, en attente du délai « Annuler »
  const [toggling, setToggling] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(() => api.customerPhotos.adminList({ status: tab, page, perPage: 24 }), [tab, page]); // GET /api/admin/customer-photos
  const list = (query.data?.data ?? []).filter((p) => !hidden.has(p.id));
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

  // Suppression annulable : la photo disparaît tout de suite, le serveur n'est appelé qu'après 6 secondes sans « Annuler »
  const remove = (p) => {
    const show = (on) => setHidden((h) => { const n = new Set(h); if (on) n.delete(p.id); else n.add(p.id); return n; });
    show(false);
    setMessage(null);
    scheduleUndo({
      message: `Photo de ${p.name} supprimée`,
      commit: async () => { await api.customerPhotos.remove(p.id); query.reload(); notifyBadges(); }, // DELETE /api/admin/customer-photos/{id}
      onUndo: () => show(true),
    });
  };
  // Refuser / retirer du site : fait tout de suite ; « Annuler » remet la photo dans son état précédent (sans nouvel e-mail)
  const reject = async (p) => {
    await moderate(p, 'rejected');
    setMessage(null); // le bandeau « Annuler » suffit
    scheduleUndo({ message: `Photo de ${p.name} ${p.status === 'approved' ? 'retirée du site' : 'refusée'}`, onUndo: () => moderate(p, p.status) });
  };

  return (
    <>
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
              <ReplyField photo={p} onSaved={(msg) => { setMessage(msg); query.reload(); }} onError={setError} />
              <p className="text-xs text-black/70">Envoyée le {when(p.createdAt)}</p>
              <div className="flex flex-wrap gap-2">
                {p.status !== 'approved' && <Btn onClick={() => moderate(p, 'approved')} loading={busy === p.id}>Valider</Btn>}
                {p.status !== 'rejected' && <Btn variant="ghost" onClick={() => reject(p)} disabled={busy === p.id}>{p.status === 'approved' ? 'Retirer du site' : 'Refuser'}</Btn>}
                <Btn variant="danger" onClick={() => remove(p)} disabled={busy === p.id}>Supprimer</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {meta && meta.pageCount > 1 && <div className="mt-4"><Pagination page={meta.page} pageCount={meta.pageCount} size={meta.perPage} total={meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>}
    </>
  );
}

// Réponse de l'artiste, affichée sous la photo dans la galerie ; le client est prévenu par e-mail à la première réponse (photo en ligne)
function ReplyField({ photo, onSaved, onError }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(photo.reply ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (value) => {
    setBusy(true);
    try {
      await api.customerPhotos.reply(photo.id, value); // PUT /api/admin/customer-photos/{id}/reply
      setOpen(false);
      onSaved(value.trim() === '' ? 'Réponse supprimée.' : photo.reply ? 'Réponse modifiée.' : photo.status === 'approved'
        ? 'Réponse publiée : le client a été prévenu par e-mail.' : 'Réponse enregistrée : elle s’affichera quand la photo sera en ligne.');
    } catch (e) { onError(e); }
    setBusy(false);
  };
  if (!open) {
    return photo.reply ? (
      <div className="rounded-lg bg-sand-100 p-2">
        <p className="text-xs font-semibold">💬 Votre réponse</p>
        <p className="whitespace-pre-line">{photo.reply}</p>
        <button type="button" className="mt-1 text-xs underline" onClick={() => setOpen(true)}>Modifier</button>
      </div>
    ) : (
      <div><button type="button" className="text-sm underline" onClick={() => setOpen(true)}>💬 Répondre</button></div>
    );
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold" htmlFor={`reply-${photo.id}`}>Votre réponse (visible sous la photo)</label>
        <ReplyPicker kind="photos" vars={{ prenom: firstName(photo.name), produit: photo.product?.name }}
          onPick={(t) => setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${t}` : t).slice(0, 500))} />
      </div>
      <textarea id={`reply-${photo.id}`} className={inputCls} rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Merci Marie ! Il a trouvé un joli coin, ce petit renard 🦊" />
      <div className="flex flex-wrap gap-2">
        <Btn loading={busy} onClick={() => save(text)} disabled={!text.trim() && !photo.reply}>Enregistrer</Btn>
        {photo.reply && <Btn variant="ghost" disabled={busy} onClick={() => { setText(''); save(''); }}>Supprimer la réponse</Btn>}
        <Btn variant="ghost" disabled={busy} onClick={() => { setText(photo.reply ?? ''); setOpen(false); }}>Annuler</Btn>
      </div>
    </div>
  );
}
