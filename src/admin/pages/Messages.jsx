import { Fragment, useState } from 'react';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { SUBJECTS, notifyMessagesChanged } from '../../store/store.js';
import usePaged, { useDebounced } from '../usePaged.js';
import ReplyPicker from '../ReplyPicker.jsx';
import { firstName } from '../replyTemplates.js';
import { scheduleUndo } from '../undo.jsx';
import { Btn, Card, ErrorBox, Loading, PageHeader, Pagination, formatDate, inputCls } from '../ui.jsx';

const td = 'px-4 py-3';

export default function Messages() {
  const [filter, setFilter] = useState('tous'); // tous | non-lus
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [draft, setDraft] = useState('');     // réponse préparée pour le message ouvert
  const [copied, setCopied] = useState(false);
  const [hidden, setHidden] = useState(() => new Set()); // supprimés à l'écran, en attente du délai « Annuler »
  const [actionError, setActionError] = useState(null);
  const search = useDebounced(q);

  // GET /api/messages?read=0&q=…&page=…&perPage=…
  const paged = usePaged((params) => api.messages.list(params), { read: filter === 'non-lus' ? 0 : undefined, q: search || undefined });
  const unreadQ = useQuery(() => api.messages.list({ read: 0, perPage: 1 }), []);
  const unread = unreadQ.data?.meta.total ?? 0;

  const refresh = () => { paged.reload(); unreadQ.reload(); notifyMessagesChanged(); };
  const setRead = async (m, read) => {
    try {
      await api.messages.setRead(m.id, read); // PATCH /api/messages/{id}
      setActionError(null);
      refresh();
    } catch (err) { setActionError(err); }
  };
  // Ouvrir un message le marque comme lu
  const toggle = (m) => {
    const opening = open !== m.id;
    setOpen(opening ? m.id : null);
    setDraft('');
    setCopied(false);
    if (opening && !m.read) setRead(m, true);
  };
  // Suppression annulable : le message disparaît tout de suite, le serveur n'est appelé qu'après 6 secondes sans « Annuler »
  const remove = (m) => {
    const show = (on) => setHidden((h) => { const n = new Set(h); if (on) n.delete(m.id); else n.add(m.id); return n; });
    show(false);
    setOpen(null);
    scheduleUndo({
      message: `Message de ${m.name} supprimé`,
      commit: async () => { await api.messages.remove(m.id); refresh(); }, // DELETE /api/messages/{id}
      onUndo: () => show(true),
    });
  };

  // Contenu détaillé (texte, réponse, boutons) : sous la ligne du tableau, ou dans la carte sur téléphone
  const mailto = (m) => `mailto:${m.email}?subject=${encodeURIComponent('Re : ' + (SUBJECTS[m.subject] ?? 'votre message'))}${draft.trim() ? `&body=${encodeURIComponent(draft)}` : ''}`;
  const copy = async () => { try { await navigator.clipboard.writeText(draft); setCopied(true); } catch { setCopied(false); } };
  const details = (m) => (
    <>
      <p className="whitespace-pre-line">{m.message}</p>
      <div className="mt-4 grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-medium" htmlFor={`draft-${m.id}`}>Votre réponse (facultatif : préparée ici, envoyée par votre messagerie)</label>
          <ReplyPicker kind="messages" vars={{ prenom: firstName(m.name) }} onPick={(text) => { setDraft(text); setCopied(false); }} />
        </div>
        <textarea id={`draft-${m.id}`} className={inputCls} rows={draft ? 7 : 2} value={draft} onChange={(e) => { setDraft(e.target.value); setCopied(false); }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a className="inline-flex items-center rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700" href={mailto(m)}>
          {draft.trim() ? 'Envoyer par ma messagerie' : 'Répondre par e-mail'}</a>
        {draft.trim() && <Btn variant="secondary" onClick={copy}>{copied ? '✓ Copiée' : 'Copier la réponse'}</Btn>}
        <Btn variant="secondary" onClick={() => setRead(m, !m.read)}>{m.read ? 'Marquer comme non lu' : 'Marquer comme lu'}</Btn>
        <Btn variant="ghost" className="text-red-700" onClick={() => remove(m)}>Supprimer</Btn>
      </div>
    </>
  );

  const items = paged.items.filter((m) => !hidden.has(m.id));

  return (
    <>
      <PageHeader title="Messages" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[['tous', 'Tous'], ['non-lus', `Non lus (${unread})`]].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); paged.resetPage(); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === key ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>
            {label}
          </button>
        ))}
        <input className={`${inputCls} w-full sm:ml-auto sm:max-w-xs`} placeholder="Rechercher (nom, e-mail, texte)" aria-label="Rechercher un message"
          value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
      </div>
      {actionError && <div className="mb-4"><ErrorBox error={actionError} /></div>}
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}

      <Card className={paged.loading && paged.items.length > 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={paged.loading}>
        {/* Téléphone : une carte par message */}
        <ul className="divide-y divide-sand-200 md:hidden">
          {items.map((m) => (
            <li key={m.id} className="p-4">
              <button type="button" className="w-full text-left" aria-expanded={open === m.id} onClick={() => toggle(m)}>
                <span className="flex items-start justify-between gap-2">
                  <span className={`min-w-0 ${m.read ? 'font-medium' : 'font-bold'}`}>{m.name}<span className="block truncate text-xs font-normal text-black/60">{SUBJECTS[m.subject] ?? m.subject} · {formatDate(m.date)}</span></span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${m.read ? 'bg-sand-200 text-black' : 'bg-black text-white'}`}>{m.read ? 'Lu' : 'Nouveau'}</span>
                </span>
                {open !== m.id && <span className="mt-1 line-clamp-2 block text-sm text-black/80">{m.message}</span>}
              </button>
              {open === m.id && <div className="mt-2 text-sm">{details(m)}</div>}
            </li>
          ))}
          {!paged.loading && items.length === 0 && <li className="px-4 py-8 text-center">Aucun message.</li>}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Expéditeur</th>
                <th className="px-4 py-3 font-medium">Sujet</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <Fragment key={m.id}>
                  <tr className="border-t border-sand-200">
                    <td className={td}>
                      <button type="button" aria-expanded={open === m.id} onClick={() => toggle(m)}
                        className={`text-left hover:underline ${m.read ? 'font-medium' : 'font-bold'}`}>{m.name}</button>
                      <span className="block text-xs text-black/70">{m.email}</span>
                    </td>
                    <td className={td}>{SUBJECTS[m.subject] ?? m.subject}</td>
                    <td className={td}>{formatDate(m.date)}</td>
                    <td className={td}>
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${m.read ? 'bg-sand-200 text-black' : 'bg-black text-white'}`}>
                        {m.read ? 'Lu' : 'Nouveau'}
                      </span>
                    </td>
                  </tr>
                  {open === m.id && (
                    <tr className="bg-sand-50">
                      <td colSpan={4} className="px-4 py-4">
                        {details(m)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!paged.loading && items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center">Aucun message.</td></tr>}
            </tbody>
          </table>
        </div>
        {paged.loading && items.length === 0 && <Loading />}
        <Pagination {...paged.pager} />
      </Card>

    </>
  );
}
