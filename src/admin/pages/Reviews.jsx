import { Fragment, useState } from 'react';
import { api } from '../../services/api.js';
import usePaged, { useDebounced } from '../usePaged.js';
import ReplyPicker from '../ReplyPicker.jsx';
import { firstName } from '../replyTemplates.js';
import { scheduleUndo } from '../undo.jsx';
import { Btn, Card, ErrorBox, Loading, PageHeader, Pagination, formatDate, inputCls } from '../ui.jsx';

const td = 'px-4 py-3';
const FILTERS = [['pending', 'À modérer'], ['approved', 'Publiés'], ['rejected', 'Refusés'], ['all', 'Tous']];
const STATUS = {
  pending: ['À modérer', 'bg-black text-white'],
  approved: ['Publié', 'bg-green-100 text-green-800'],
  rejected: ['Refusé', 'bg-sand-200 text-black'],
};
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const notify = () => window.dispatchEvent(new Event('dab:reviews'));

export default function Reviews() {
  const [filter, setFilter] = useState('pending');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [hidden, setHidden] = useState(() => new Set()); // supprimés à l'écran, en attente du délai « Annuler »
  const [actionError, setActionError] = useState(null);
  const search = useDebounced(q);

  // GET /api/admin/reviews?status=…&q=…&page=…
  const paged = usePaged((params) => api.reviews.adminList(params), { status: filter === 'all' ? undefined : filter, q: search || undefined });

  const refresh = () => { paged.reload(); notify(); };
  const update = async (r, body) => {
    try {
      await api.reviews.adminUpdate(r.id, body); // PATCH /api/admin/reviews/{id}
      setActionError(null);
      refresh();
    } catch (err) { setActionError(err); }
  };
  // Suppression annulable : l'avis disparaît tout de suite, le serveur n'est appelé qu'après 6 secondes sans « Annuler »
  const remove = (r) => {
    const show = (on) => setHidden((h) => { const n = new Set(h); if (on) n.delete(r.id); else n.add(r.id); return n; });
    show(false);
    setOpen(null);
    scheduleUndo({
      message: `Avis de ${r.author} supprimé`,
      commit: async () => { await api.reviews.adminRemove(r.id); refresh(); }, // DELETE /api/admin/reviews/{id}
      onUndo: () => show(true),
    });
  };
  // Refuser / publier : fait tout de suite ; « Annuler » remet le statut précédent
  const setStatus = async (r, status) => {
    await update(r, { status });
    scheduleUndo({ message: status === 'rejected' ? `Avis de ${r.author} refusé` : `Avis de ${r.author} publié`, onUndo: () => update(r, { status: r.status }) });
  };
  const toggle = (r) => { setOpen(open === r.id ? null : r.id); setReply(r.reply ?? ''); };

  // Contenu détaillé (texte, réponse, boutons) : sous la ligne du tableau, ou dans la carte sur téléphone
  const details = (r) => (
    <>
      {r.title && <p className="font-semibold">{r.title}</p>}
      <p className="whitespace-pre-line">{r.body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <label className="block text-sm font-medium" htmlFor={`reply-${r.id}`}>Réponse publique de la boutique (facultatif)</label>
        <ReplyPicker kind="reviews" vars={{ prenom: firstName(r.author), produit: r.productName }} onPick={(text) => setReply((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${text}` : text).slice(0, 1000))} />
      </div>
      <textarea id={`reply-${r.id}`} className={`${inputCls} mt-1`} rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="mt-4 flex flex-wrap gap-2">
        {r.status !== 'approved' && <Btn onClick={() => update(r, { status: 'approved', reply })}>Publier</Btn>}
        {r.status === 'approved' && <Btn variant="secondary" onClick={() => update(r, { reply })}>Enregistrer la réponse</Btn>}
        {r.status !== 'rejected' && <Btn variant="secondary" onClick={() => setStatus(r, 'rejected')}>Refuser</Btn>}
        {r.status !== 'pending' && <Btn variant="ghost" onClick={() => update(r, { status: 'pending' })}>Remettre à modérer</Btn>}
        <Btn variant="ghost" className="text-red-700" onClick={() => remove(r)}>Supprimer</Btn>
      </div>
    </>
  );

  const items = paged.items.filter((r) => !hidden.has(r.id));

  return (
    <>
      <PageHeader title="Avis clients" />
      <p className="mb-4 text-sm text-black/80">Un avis n'apparaît sur le site qu'une fois publié. Seuls les clients ayant acheté le produit peuvent en déposer un.</p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); paged.resetPage(); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === key ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>
            {label}
          </button>
        ))}
        <input className={`${inputCls} w-full sm:ml-auto sm:max-w-xs`} placeholder="Rechercher (produit, auteur, texte)" aria-label="Rechercher un avis"
          value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
      </div>
      {actionError && <div className="mb-4"><ErrorBox error={actionError} /></div>}
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}

      <Card className={paged.loading && paged.items.length > 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={paged.loading}>
        {/* Téléphone : une carte par avis, texte visible, modération en un geste */}
        <ul className="divide-y divide-sand-200 md:hidden">
          {items.map((r) => (
            <li key={r.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 font-semibold">{r.productName}<span className="block text-xs font-normal text-black/60">{r.author} · {formatDate(r.createdAt)}</span></p>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span>
              </div>
              <p className="mt-1" aria-label={`${r.rating} sur 5`}>{stars(r.rating)}</p>
              {open !== r.id && (
                <>
                  {r.title && <p className="mt-1 font-medium">{r.title}</p>}
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm">{r.body}</p>
                  <button type="button" className="mt-2 min-h-[2.5rem] text-sm font-semibold underline" aria-expanded="false" onClick={() => toggle(r)}>Modérer / répondre</button>
                </>
              )}
              {open === r.id && <div className="mt-2 text-sm">{details(r)}</div>}
            </li>
          ))}
          {!paged.loading && items.length === 0 && <li className="px-4 py-8 text-center">Aucun avis.</li>}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Produit</th>
                <th className="px-4 py-3 font-medium">Auteur</th>
                <th className="px-4 py-3 font-medium">Note</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <Fragment key={r.id}>
                  <tr className="border-t border-sand-200">
                    <td className={td}>
                      <button type="button" aria-expanded={open === r.id} onClick={() => toggle(r)} className="text-left font-medium hover:underline">{r.productName}</button>
                    </td>
                    <td className={td}>{r.author}<span className="block text-xs text-black/70">{r.email}</span></td>
                    <td className={td}><span aria-label={`${r.rating} sur 5`}>{stars(r.rating)}</span></td>
                    <td className={td}>{formatDate(r.createdAt)}</td>
                    <td className={td}><span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span></td>
                  </tr>
                  {open === r.id && (
                    <tr className="bg-sand-50">
                      <td colSpan={5} className="px-4 py-4">
                        {details(r)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!paged.loading && items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center">Aucun avis.</td></tr>}
            </tbody>
          </table>
        </div>
        {paged.loading && items.length === 0 && <Loading />}
        <Pagination {...paged.pager} />
      </Card>

    </>
  );
}
