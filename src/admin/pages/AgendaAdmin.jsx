import { useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import { shrinkImage } from '../../services/imageResize.js';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const td = 'px-4 py-3';
const EMPTY = { name: '', nameEn: '', startsOn: '', endsOn: '', hours: '', placeName: '', address: '', description: '', descriptionEn: '', image: '', url: '', published: true };
const day = (ymd) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' });
const dates = (e) => (e.endsOn ? `${day(e.startsOn)} → ${day(e.endsOn)}` : day(e.startsOn));

// Agenda des marchés et salons : activation (case à cocher), événements à venir / passés, ajout, modification, duplication
export default function AgendaAdmin() {
  const content = useContent();
  const [past, setPast] = useState(false);
  const [editing, setEditing] = useState(null);   // { id?, form }
  const [removing, setRemoving] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(() => api.agenda.adminList(past), [past]); // GET /api/admin/agenda[?past=1]
  const list = query.data?.data ?? [];
  const enabled = query.data?.enabled ?? !!content.features?.agenda;

  // Case « Afficher l'agenda sur le site » : enregistrée dans le contenu du site (PUT /api/content, options)
  const toggle = async (on) => {
    setToggling(true);
    setError(null);
    try {
      const saved = await api.content.save({ features: { ...content.features, agenda: on } });
      setContentCache(saved);
      setMessage(on ? 'Agenda activé : la page « Agenda des marchés » et l’encart de l’accueil sont visibles.' : 'Agenda désactivé : il n’est plus visible sur le site.');
      query.reload();
    } catch (err) { setError(err); }
    setToggling(false);
  };

  const toForm = (e, copy = false) => ({
    ...EMPTY, ...Object.fromEntries(Object.entries(e).filter(([k]) => k in EMPTY).map(([k, v]) => [k, v ?? ''])),
    published: copy ? true : e.published, ...(copy ? { startsOn: '', endsOn: '' } : {}),
  });

  const remove = async () => {
    try {
      await api.agenda.remove(removing.id); // DELETE /api/admin/agenda/{id}
      setMessage('Événement supprimé.');
      query.reload();
    } catch (err) { setError(err); }
    setRemoving(null);
  };

  return (
    <>
      {editing && <EventForm editing={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setMessage('Événement enregistré.'); query.reload(); }} />}
      {removing && (
        <ConfirmDialog title={`Supprimer « ${removing.name} » ?`} message="L’événement disparaîtra de l’agenda." confirmLabel="Supprimer"
          onConfirm={remove} onCancel={() => setRemoving(null)} />
      )}
      <PageHeader title="Agenda des marchés">
        <Btn onClick={() => setEditing({ form: { ...EMPTY } })}>Ajouter un événement</Btn>
      </PageHeader>

      <Card className="mb-6 p-5">
        <label className="flex items-center gap-3 text-base font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={enabled} disabled={toggling} onChange={(e) => toggle(e.target.checked)} />
          Afficher l’agenda sur le site
        </label>
        <p className="mt-2 text-sm text-black/80">
          Activé : page « Agenda des marchés » (lien dans le pied de page) et encart « Retrouvez-moi au prochain marché » sur l’accueil
          quand un événement a lieu dans moins d’un mois. Désactivé : rien n’est visible, mais vous pouvez préparer vos dates à l’avance.
        </p>
      </Card>

      <div className="mb-4 flex flex-wrap gap-2">
        {[[false, 'À venir'], [true, 'Passés']].map(([v, label]) => (
          <button key={label} type="button" aria-pressed={past === v} onClick={() => setPast(v)}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${past === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
        ))}
      </div>
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {query.error && <div className="mb-4"><ErrorBox error={query.error} onRetry={query.reload} /></div>}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Événement</th>
                <th className="px-4 py-3 font-medium">Lieu</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="border-t border-sand-200 align-top">
                  <td className={`${td} whitespace-nowrap font-semibold`}>{dates(e)}{e.hours && <span className="block text-xs font-normal text-black/70">{e.hours}</span>}</td>
                  <td className={td}>
                    {e.name}
                    {!e.published && <span className="ml-2 rounded-full bg-sand-200 px-2 py-0.5 text-xs font-semibold">Non publié</span>}
                  </td>
                  <td className={td}>{e.placeName}<span className="block text-xs text-black/70">{e.address}</span></td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-2">
                      <Btn variant="ghost" onClick={() => setEditing({ id: e.id, form: toForm(e) })}>Modifier</Btn>
                      <Btn variant="ghost" onClick={() => setEditing({ form: toForm(e, true) })}>Dupliquer</Btn>
                      <Btn variant="danger" onClick={() => setRemoving(e)}>Supprimer</Btn>
                    </div>
                  </td>
                </tr>
              ))}
              {!query.loading && list.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center">{past ? 'Aucun événement passé.' : 'Aucun événement à venir : ajoutez votre prochain marché avec « Ajouter un événement ».'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {query.loading && <Loading />}
      </Card>
      <p className="mt-3 text-xs text-black/70">Astuce : « Dupliquer » reprend un marché qui revient chaque année ou chaque mois, il ne reste qu’à choisir la date.</p>
    </>
  );
}

function EventForm({ editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.form);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const pickPhoto = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { src } = await api.upload(await shrinkImage(file)); // POST /api/uploads
      setForm((f) => ({ ...f, image: src }));
      setErrors((e) => ({ ...e, image: undefined }));
    } catch (err) {
      setErrors((e) => ({ ...e, image: err.violations?.file ?? err.message }));
    }
    setUploading(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      if (editing.id) await api.agenda.update(editing.id, form); // PUT /api/admin/agenda/{id}
      else await api.agenda.create(form);                        // POST /api/admin/agenda
      onSaved();
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(v);
      if (!Object.keys(v).length) setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-modal="true" aria-labelledby="ev-title" onSubmit={submit} noValidate
        className="grid max-h-[90vh] w-full max-w-2xl gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="ev-title" className="text-lg font-semibold text-black">{editing.id ? 'Modifier l’événement' : 'Nouvel événement'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" error={errors.name}><input className={inputCls} value={form.name} onChange={set('name')} maxLength={120} placeholder="Marché de Noël de Lyon" /></Field>
          <Field label="Nom (anglais, facultatif)" error={errors.nameEn}><input className={inputCls} value={form.nameEn} onChange={set('nameEn')} maxLength={120} placeholder="Lyon Christmas market" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Premier jour" error={errors.startsOn}><input className={inputCls} type="date" value={form.startsOn} onChange={set('startsOn')} /></Field>
          <Field label="Dernier jour" hint="Vide = un seul jour" error={errors.endsOn}><input className={inputCls} type="date" value={form.endsOn} min={form.startsOn || undefined} onChange={set('endsOn')} /></Field>
          <Field label="Horaires (facultatif)" error={errors.hours}><input className={inputCls} value={form.hours} onChange={set('hours')} maxLength={120} placeholder="9 h – 18 h" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Lieu" error={errors.placeName}><input className={inputCls} value={form.placeName} onChange={set('placeName')} maxLength={120} placeholder="Place Bellecour" /></Field>
          <Field label="Adresse ou ville" hint="Sert au lien « Voir sur la carte »" error={errors.address}><input className={inputCls} value={form.address} onChange={set('address')} maxLength={255} placeholder="69002 Lyon" /></Field>
        </div>
        <Field label="Petit texte (facultatif)" hint="Numéro de stand, nouveautés que vous apportez…" error={errors.description}>
          <textarea className={inputCls} rows={3} value={form.description} onChange={set('description')} maxLength={3000} />
        </Field>
        <Field label="Petit texte (anglais, facultatif)" error={errors.descriptionEn}>
          <textarea className={inputCls} rows={2} value={form.descriptionEn} onChange={set('descriptionEn')} maxLength={3000} />
        </Field>
        <Field label="Site ou page de l’événement (facultatif)" error={errors.url}><input className={inputCls} value={form.url} onChange={set('url')} maxLength={500} placeholder="https://…" /></Field>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Photo (facultatif)</span>
          <div className="flex flex-wrap items-center gap-3">
            {form.image ? <img src={form.image} alt="" className="h-24 w-32 rounded-lg object-cover" /> : <div className="grid h-24 w-32 place-items-center rounded-lg bg-sand-200 text-xs">Pas de photo</div>}
            <label className="cursor-pointer text-sm underline">
              {uploading ? 'Envoi…' : form.image ? 'Changer la photo' : 'Choisir une photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => pickPhoto(e.target.files?.[0])} />
            </label>
            {form.image && <button type="button" className="text-xs text-red-700 underline" onClick={() => setForm((f) => ({ ...f, image: '' }))}>Retirer</button>}
          </div>
          {errors.image && <span role="alert" className="text-xs text-red-700">{errors.image}</span>}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={set('published')} /> Visible dans l’agenda</label>
        {error && <ErrorBox error={error} />}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <Btn type="submit" loading={busy} disabled={uploading}>Enregistrer</Btn>
        </div>
      </form>
    </div>
  );
}
