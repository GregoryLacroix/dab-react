import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { PROGRESS_STEPS, stepOf } from '../../services/progressSteps.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, Pagination, formatDate, inputCls } from '../ui.jsx';

// Carnets de suivi : ouvrir le carnet d'une commande (CMD-…) ou d'un devis (DEV-…), ajouter des étapes photo, prévenir le client
export default function ProgressAdmin() {
  const [params, setParams] = useSearchParams();
  const ref = (params.get('ref') ?? '').toUpperCase();
  const [input, setInput] = useState(ref);
  const [page, setPage] = useState(1);
  const list = useQuery(() => api.progress.adminList({ page, perPage: 20 }), [page]); // GET /api/admin/progress
  const open = (r) => { setParams(r ? { ref: r.trim().toUpperCase() } : {}); };
  useEffect(() => { setInput(ref); }, [ref]);

  return (
    <>
      <PageHeader title="Carnets de suivi" />
      <FeatureToggle feature="progress" label="Proposer des carnets de suivi" onChanged={() => list.reload()}>
        Activé : vous publiez les étapes de fabrication d’une commande ou d’une fresque (photo + petit mot). Le client les suit dans « Mon compte » ou par le lien reçu par e-mail,
        et il est prévenu à chaque nouvelle étape si vous le souhaitez. Si les certificats d’authenticité sont activés, les photos (sans les petits mots) apparaissent aussi en « making-of » sur la page du certificat. Désactivé : les carnets ne sont plus visibles par les clients (rien n’est supprimé).
      </FeatureToggle>

      <Card className="mb-6 p-5">
        <form className="flex flex-wrap items-start gap-3" onSubmit={(e) => { e.preventDefault(); open(input); }}>
          <Field label="Ouvrir le carnet d’une commande ou d’un devis" hint="Ou cliquez sur « Carnet de suivi » dans le détail d’une commande payée ou d’un devis accepté.">
            <input className={`${inputCls} w-52`} value={input} onChange={(e) => setInput(e.target.value)} placeholder="CMD-1042 ou DEV-1007" />
          </Field>
          {/* pt-6 : hauteur du libellé, pour que les boutons soient à hauteur du champ (le texte d'aide est en dessous) */}
          <div className="flex gap-3 sm:pt-6">
            <Btn type="submit" disabled={!input.trim()}>Ouvrir</Btn>
            {ref && <Btn variant="ghost" onClick={() => open('')}>Fermer</Btn>}
          </div>
        </form>
      </Card>

      {ref && <BookEditor key={ref} reference={ref} onChanged={() => list.reload()} />}

      <h2 className="mb-3 mt-8 text-lg font-semibold">Carnets récents</h2>
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data && list.data.data.length === 0 && <p className="text-sm text-black/70">Aucun carnet pour le moment : ouvrez celui d’une commande et ajoutez une première étape.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.data?.data.map((b) => {
          const last = b.entries[b.entries.length - 1];
          const photo = [...b.entries].reverse().find((e) => e.image);
          return (
            <button key={b.token} type="button" onClick={() => open(b.reference)}
              className={`flex gap-3 rounded-xl border bg-white p-3 text-left transition hover:shadow ${b.reference === ref ? 'border-black' : 'border-sand-200'}`}>
              {photo ? <img src={photo.image} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-sand-100 text-2xl">📖</span>}
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">{b.title}</span>
                <span className="block text-black/70">{b.reference} · {b.customer.name}</span>
                {last && <span className="block text-black/70">{stepOf(last.step).emoji} {stepOf(last.step).fr} · {formatDate(last.createdAt)}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {list.data?.meta.pageCount > 1 && (
        <div className="mt-4"><Pagination page={list.data.meta.page} pageCount={list.data.meta.pageCount} size={list.data.meta.perPage} total={list.data.meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>
      )}
    </>
  );
}

function BookEditor({ reference, onChanged }) {
  const query = useQuery(() => api.progress.lookup(reference), [reference]); // GET /api/admin/progress/lookup
  const [book, setBook] = useState(null);
  const [form, setForm] = useState({ step: 'sketch', message: '', notify: true, photo: null });
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const fileRef = useRef(null);
  const info = query.data;

  useEffect(() => {
    if (!info) return;
    setBook(info.book);
    setTitle(info.book?.customTitle ?? '');
    // Étape proposée : la suivante dans l'ordre de fabrication
    const doneSteps = (info.book?.entries ?? []).map((e) => e.step);
    const next = PROGRESS_STEPS.find((s) => s.key !== 'note' && !doneSteps.includes(s.key));
    setForm((f) => ({ ...f, step: next?.key ?? 'note' }));
  }, [info]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (query.error) return <div className="mb-6"><ErrorBox error={query.error} /></div>;
  if (!info) return <Loading />;

  const pickPhoto = (file) => {
    setForm((f) => ({ ...f, photo: file ?? null }));
    setPreview(file ? URL.createObjectURL(file) : null);
  };
  const run = async (key, fn, ok) => {
    setBusy(key);
    setError(null);
    setErrors({});
    try { await fn(); if (ok) setMessage(ok); onChanged(); } catch (e) { const v = fieldErrors(e); if (Object.keys(v).length) setErrors(v); else setError(e); }
    setBusy(null);
  };
  const add = (e) => {
    e.preventDefault();
    run('add', async () => {
      const res = await api.progress.add({ ref: reference, step: form.step, message: form.message.trim(), notify: form.notify ? '1' : '0', photo: form.photo }); // POST /api/admin/progress/entries
      setBook(res);
      const usedStep = form.step;
      pickPhoto(null);
      if (fileRef.current) fileRef.current.value = '';
      const nextIdx = PROGRESS_STEPS.findIndex((s) => s.key === usedStep) + 1;
      setForm((f) => ({ ...f, message: '', step: usedStep === 'note' ? 'note' : PROGRESS_STEPS[Math.min(nextIdx, PROGRESS_STEPS.length - 1)].key }));
      if (res.mailError) { onChanged(); throw new Error(`Étape publiée, mais l’e-mail n’est pas parti : ${res.mailError} — utilisez « Renvoyer l’e-mail » plus tard.`); }
    }, form.notify ? 'Étape publiée : le client a été prévenu par e-mail.' : 'Étape publiée (sans e-mail).');
  };
  const entries = [...(book?.entries ?? [])].reverse();
  const publicUrl = book ? `${window.location.origin}/carnet/${book.token}` : null;

  return (
    <Card className="mb-6 p-5">
      {deleting && (
        <ConfirmDialog title="Supprimer cette étape ?" confirmLabel="Supprimer"
          message="La photo et le message disparaîtront du carnet du client. Si c’est la dernière étape, le carnet disparaît aussi."
          onCancel={() => setDeleting(null)}
          onConfirm={() => run('delete', async () => {
            await api.progress.remove(deleting.id); // DELETE /api/admin/progress/entries/{id}
            const fresh = await api.progress.lookup(reference);
            setBook(fresh.book);
            setDeleting(null);
          }, 'Étape supprimée.')} />
      )}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">📖 {info.title} <span className="font-normal text-black/60">· {info.reference}</span></h2>
          <p className="text-sm text-black/70">{info.customer.name} · {info.customer.email}</p>
        </div>
        {publicUrl && <a className="text-sm underline" href={publicUrl} target="_blank" rel="noreferrer">Voir le carnet comme le client</a>}
      </div>

      {book && (
        <form className="mb-5 flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); run('title', async () => setBook(await api.progress.rename(book.id, title)), 'Titre enregistré.'); }}>
          <Field label="Titre du carnet (facultatif)" hint={`Par défaut : ${info.kind === 'order' ? 'les pièces de la commande' : '« Votre fresque »'}`} error={errors.title}>
            <input className={`${inputCls} w-72`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Fresque de la chambre de Léo" />
          </Field>
          <div className="sm:pt-6"><Btn type="submit" variant="ghost" loading={busy === 'title'}>Enregistrer le titre</Btn></div>
        </form>
      )}

      <form onSubmit={add} noValidate className="mb-6 grid gap-4 rounded-xl border border-dashed border-sand-400 bg-sand-50 p-4">
        <h3 className="font-semibold">{book ? 'Ajouter une étape' : 'Première étape : le carnet sera créé'}</h3>
        <div role="radiogroup" aria-labelledby="progress-step-label">
          <p id="progress-step-label" className="mb-2 text-sm font-medium">Étape</p>
          <div className="flex flex-wrap gap-2">
            {PROGRESS_STEPS.map((s) => (
              <label key={s.key} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${form.step === s.key ? 'border-black bg-black text-white' : 'border-sand-200 bg-white hover:bg-sand-100'}`}>
                <input type="radio" name="step" value={s.key} className="sr-only" checked={form.step === s.key} onChange={() => setForm((f) => ({ ...f, step: s.key }))} />
                {s.emoji} {s.fr}
              </label>
            ))}
          </div>
          {errors.step && <p role="alert" className="mt-1 text-sm text-red-700">{errors.step}</p>}
        </div>

        {/* Photo : un vrai bouton (le champ fichier du navigateur est caché), puis l'aperçu */}
        <div>
          <p className="mb-2 text-sm font-medium">Photo <span className="font-normal text-black/60">— depuis votre téléphone : appareil photo ou galerie</span></p>
          <input ref={fileRef} id="progress-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          {preview ? (
            <div className="flex flex-wrap items-center gap-3">
              <img src={preview} alt="Aperçu de la photo" className="h-28 w-40 rounded-lg object-cover" />
              <div className="flex flex-wrap gap-2">
                <label htmlFor="progress-photo" className="cursor-pointer rounded-lg border border-sand-200 bg-white px-3 py-2 text-sm font-medium hover:bg-sand-100">Changer</label>
                <Btn variant="ghost" onClick={() => { pickPhoto(null); if (fileRef.current) fileRef.current.value = ''; }}>Retirer</Btn>
              </div>
            </div>
          ) : (
            <label htmlFor="progress-photo" className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-sand-400 bg-white px-4 py-3 text-sm font-medium hover:bg-sand-100">
              📷 Ajouter une photo
            </label>
          )}
          {errors.photo && <p role="alert" className="mt-1 text-sm text-red-700">{errors.photo}</p>}
        </div>

        <Field label="Petit mot pour le client" hint="Facultatif si vous ajoutez une photo" error={errors.message}>
          <textarea className={inputCls} rows={3} maxLength={1000} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
            placeholder="Les couleurs de fond sont posées, j’attaque le renard demain !" />
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.notify} onChange={(e) => setForm((f) => ({ ...f, notify: e.target.checked }))} /> Prévenir le client par e-mail</label>
        <div><Btn type="submit" loading={busy === 'add'}>Publier l’étape</Btn></div>
      </form>

      {message && <p className="mb-3 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-3"><ErrorBox error={error} /></div>}

      {entries.length > 0 && <h3 className="mb-2 font-semibold">Étapes publiées ({entries.length})</h3>}
      <ol className="grid gap-3">
        {entries.map((e) => (
          <li key={e.id} className="flex flex-wrap gap-3 rounded-xl border border-sand-200 bg-white p-3">
            {e.image && <a href={e.image} target="_blank" rel="noreferrer"><img src={e.image} alt="" className="h-24 w-24 rounded-lg object-cover" /></a>}
            <div className="min-w-0 flex-1 text-sm">
              {editing?.id === e.id ? (
                <div className="grid gap-2">
                  <select className={inputCls} value={editing.step} onChange={(ev) => setEditing({ ...editing, step: ev.target.value })} aria-label="Étape">
                    {PROGRESS_STEPS.map((s) => <option key={s.key} value={s.key}>{s.emoji} {s.fr}</option>)}
                  </select>
                  <textarea className={inputCls} rows={3} maxLength={1000} value={editing.message} onChange={(ev) => setEditing({ ...editing, message: ev.target.value })} aria-label="Petit mot" />
                  <div className="flex gap-2">
                    <Btn loading={busy === 'edit'} onClick={() => run('edit', async () => { setBook(await api.progress.update(e.id, { step: editing.step, message: editing.message })); setEditing(null); }, 'Étape modifiée.')}>Enregistrer</Btn>
                    <Btn variant="ghost" onClick={() => setEditing(null)}>Annuler</Btn>
                  </div>
                </div>
              ) : (
                <>
                  <p className="font-semibold">{stepOf(e.step).emoji} {stepOf(e.step).fr} <span className="font-normal text-black/60">· {formatDate(e.createdAt)}{e.notified ? ' · client prévenu' : ''}</span></p>
                  {e.message && <p className="mt-1 whitespace-pre-line">{e.message}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Btn variant="ghost" onClick={() => setEditing({ id: e.id, step: e.step, message: e.message ?? '' })}>Modifier</Btn>
                    <Btn variant="ghost" loading={busy === `notify-${e.id}`}
                      onClick={() => run(`notify-${e.id}`, async () => { const r = await api.progress.notify(e.id); setBook(r.book); if (!r.sent) throw new Error(`L’e-mail n’a pas pu partir${r.error ? ` : ${r.error}` : '.'} Réessayez plus tard.`); }, 'E-mail envoyé au client.')}>
                      {e.notified ? 'Renvoyer l’e-mail' : 'Prévenir le client'}
                    </Btn>
                    <Btn variant="danger" onClick={() => setDeleting(e)}>Supprimer</Btn>
                  </div>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
