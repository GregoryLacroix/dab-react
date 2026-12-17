import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, StatusBadge, euro, inputCls } from '../ui.jsx';

const td = 'px-4 py-3';
const EMPTY = {
  title: 'Atelier peinture sur galets', description: '', startsAt: '', durationMinutes: 120, placeName: '', address: '',
  capacity: 8, price: '', childPrice: '', childNote: '', published: true,
};
const when = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

// Ateliers : sessions (date, lieu, places, tarifs), participants, liste d'attente, annulation avec remboursement
export default function WorkshopsAdmin() {
  const [past, setPast] = useState(false);
  const [editing, setEditing] = useState(null); // { id?, form } : fenêtre de création / modification
  const [open, setOpen] = useState(null);       // session dont on affiche les participants
  const [confirm, setConfirm] = useState(null); // { kind: 'cancel' | 'delete', w }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [actionError, setActionError] = useState(null);
  const query = useQuery(() => api.workshops.adminList(past), [past]); // GET /api/admin/workshops[?past=1]
  const list = query.data?.data ?? [];

  const toForm = (w, copy = false) => ({
    title: w.title, description: w.description, startsAt: copy ? '' : w.startsAt.slice(0, 16), durationMinutes: w.durationMinutes,
    placeName: w.place.name, address: w.place.address, capacity: w.capacity, price: String(w.price),
    childPrice: w.childPrice === null ? '' : String(w.childPrice), childNote: w.childNote ?? '', published: copy ? true : w.published,
  });

  const runConfirm = async () => {
    setBusy(true);
    try {
      if (confirm.kind === 'cancel') {
        const res = await api.workshops.cancelSession(confirm.w.id); // POST /api/admin/workshops/{id}/cancel
        setMessage(`Session annulée : ${res.refunded} réservation(s) remboursée(s).${res.failed.length ? ` Remboursement impossible pour ${res.failed.join(', ')} : à faire depuis la page Commandes.` : ''}`);
      } else {
        await api.workshops.remove(confirm.w.id); // DELETE /api/admin/workshops/{id}
        setMessage('Session supprimée.');
      }
      setActionError(null);
      query.reload();
    } catch (err) { setActionError(err); }
    setBusy(false);
    setConfirm(null);
  };

  return (
    <>
      {editing && <WorkshopForm editing={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); query.reload(); }} />}
      {confirm && (
        <ConfirmDialog
          title={confirm.kind === 'cancel' ? `Annuler la session du ${when(confirm.w.startsAt)} ?` : 'Supprimer cette session ?'}
          confirmLabel={busy ? 'Un instant…' : confirm.kind === 'cancel' ? 'Annuler la session et rembourser' : 'Supprimer'}
          message={confirm.kind === 'cancel'
            ? `La session ne sera plus réservable. Les ${confirm.w.booked} place(s) réservée(s) sont remboursées par Stripe, chaque participant reçoit un e-mail avec son avoir. Cette action est définitive.`
            : 'La session n’a aucune réservation : elle sera simplement supprimée.'}
          onConfirm={runConfirm} onCancel={() => !busy && setConfirm(null)} />
      )}
      <PageHeader title="Ateliers">
        <Btn onClick={() => setEditing({ form: { ...EMPTY } })}>Nouvelle session</Btn>
      </PageHeader>
      <FeatureToggle feature="workshops" label="Proposer les ateliers sur le site" defaultOn onChanged={() => query.reload()}>
        Activé : page « Ateliers » (lien dans le pied de page) et réservation en ligne. Désactivé : la page et les réservations sont fermées,
        mais vous pouvez préparer vos sessions ; les clients qui ont déjà réservé gardent leur place et peuvent toujours annuler.
      </FeatureToggle>
      <div className="mb-4 flex flex-wrap gap-2">
        {[[false, 'À venir'], [true, 'Passées']].map(([v, label]) => (
          <button key={label} type="button" aria-pressed={past === v} onClick={() => { setPast(v); setOpen(null); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${past === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
        ))}
      </div>
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {actionError && <div className="mb-4"><ErrorBox error={actionError} /></div>}
      {query.error && <div className="mb-4"><ErrorBox error={query.error} onRetry={query.reload} /></div>}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Session</th>
                <th className="px-4 py-3 font-medium">Lieu</th>
                <th className="px-4 py-3 font-medium">Places</th>
                <th className="px-4 py-3 font-medium">Tarifs</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <Fragment key={w.id}>
                  <tr className="border-t border-sand-200 align-top">
                    <td className={td}>
                      <button type="button" className="text-left font-semibold text-black hover:underline" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>{when(w.startsAt)}</button>
                      <span className="block">{w.title}</span>
                      <span className="mt-1 flex flex-wrap gap-1 text-xs">
                        {w.cancelled && <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-800">Annulée</span>}
                        {!w.cancelled && !w.published && <span className="rounded-full bg-sand-200 px-2 py-0.5 font-semibold">Non publiée</span>}
                      </span>
                    </td>
                    <td className={td}>{w.place.name}<span className="block text-xs text-black/70">{w.place.address}</span></td>
                    <td className={td}>{w.booked} / {w.capacity}{w.waiting > 0 && <span className="block text-xs text-black/70">{w.waiting} en liste d’attente</span>}</td>
                    <td className={td}>{euro(w.price)}{w.childPrice !== null && <span className="block text-xs text-black/70">enfant : {euro(w.childPrice)}</span>}</td>
                    <td className={td}>
                      <div className="flex flex-wrap gap-2">
                        {!w.cancelled && <Btn variant="ghost" onClick={() => setEditing({ id: w.id, booked: w.booked, form: toForm(w) })}>Modifier</Btn>}
                        <Btn variant="ghost" onClick={() => setEditing({ form: toForm(w, true) })}>Dupliquer</Btn>
                        {!w.cancelled && !past && (w.booked > 0
                          ? <Btn variant="danger" onClick={() => setConfirm({ kind: 'cancel', w })}>Annuler</Btn>
                          : <Btn variant="danger" onClick={() => setConfirm({ kind: 'delete', w })}>Supprimer</Btn>)}
                      </div>
                    </td>
                  </tr>
                  {open === w.id && <tr className="bg-sand-50"><td colSpan={5} className="px-4 py-4"><Participants id={w.id} /></td></tr>}
                </Fragment>
              ))}
              {!query.loading && list.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center">{past ? 'Aucune session passée.' : 'Aucune session à venir : créez-en une avec « Nouvelle session ».'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {query.loading && <Loading />}
      </Card>
      <p className="mt-3 text-xs text-black/70">
        Chaque réservation est une commande (paiement Stripe, facture, remboursement) : elle apparaît aussi dans la page Commandes.
        Les clients peuvent annuler eux-mêmes jusqu’à 48 h avant ; une place libérée prévient la liste d’attente par e-mail.
      </p>
    </>
  );
}

// Participants d'une session (chargés à l'ouverture) et liste d'attente
function Participants({ id }) {
  const query = useQuery(() => api.workshops.participants(id), [id]); // GET /api/admin/workshops/{id}/participants
  if (query.error) return <ErrorBox error={query.error} onRetry={query.reload} />;
  if (!query.data) return <Loading label="Chargement des participants…" />;
  const { bookings, waitlist } = query.data;
  const active = bookings.filter((b) => b.status !== 'annulée');
  const emails = active.map((b) => b.email).join(',');

  return (
    <div className="grid gap-4 text-sm">
      <div>
        <p className="mb-2 font-semibold">Réservations ({active.length})</p>
        {bookings.length === 0 ? <p>Aucune réservation.</p> : (
          <ul className="grid gap-2">
            {bookings.map((b) => (
              <li key={b.order} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-sand-200 bg-white px-3 py-2">
                <Link className="font-semibold underline" to={`/admin/commandes?q=${encodeURIComponent(b.order)}`}>{b.order}</Link>
                <span>{b.name} · <a className="underline" href={`mailto:${b.email}`}>{b.email}</a>{b.phone && ` · ${b.phone}`}</span>
                <span>{b.adults} adulte(s){b.children > 0 && `, ${b.children} enfant(s)`}</span>
                <span className="font-semibold">{euro(b.total)}</span>
                <StatusBadge status={b.status} />
                {b.refunded && <span className="text-xs text-black/70">remboursée</span>}
              </li>
            ))}
          </ul>
        )}
        {emails && <p className="mt-2"><a className="underline" href={`mailto:?bcc=${encodeURIComponent(emails)}`}>Écrire à tous les participants</a></p>}
      </div>
      <div>
        <p className="mb-2 font-semibold">Liste d’attente ({waitlist.length})</p>
        {waitlist.length === 0 ? <p>Personne.</p> : (
          <ul className="grid gap-1">
            {waitlist.map((l) => (
              <li key={l.id}>{l.name} · <a className="underline" href={`mailto:${l.email}`}>{l.email}</a> · {l.seats} place(s)
                {l.notifiedAt && <span className="text-xs text-black/70"> · prévenu(e) le {new Date(l.notifiedAt).toLocaleDateString('fr-FR')}</span>}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function WorkshopForm({ editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.form);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = {
      ...form,
      durationMinutes: Number(form.durationMinutes), capacity: Number(form.capacity),
      price: String(form.price).replace(',', '.'), childPrice: form.childPrice === '' ? null : String(form.childPrice).replace(',', '.'),
    };
    try {
      if (editing.id) await api.workshops.update(editing.id, body); // PUT /api/admin/workshops/{id}
      else await api.workshops.create(body);                      // POST /api/admin/workshops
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
      <form role="dialog" aria-modal="true" aria-labelledby="ws-title" onSubmit={submit} noValidate
        className="grid max-h-[90vh] w-full max-w-2xl gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="ws-title" className="text-lg font-semibold text-black">{editing.id ? 'Modifier la session' : 'Nouvelle session'}</h2>
        <Field label="Titre" error={errors.title}><input className={inputCls} value={form.title} onChange={set('title')} maxLength={120} /></Field>
        <Field label="Description" hint="Déroulé, ce qui est fourni, ce que l’on repart avec… Une ligne vide sépare les paragraphes." error={errors.description}>
          <textarea className={inputCls} rows={5} value={form.description} onChange={set('description')} maxLength={5000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date et heure (heure de Paris)" error={errors.startsAt}><input className={inputCls} type="datetime-local" value={form.startsAt} onChange={set('startsAt')} /></Field>
          <Field label="Durée (minutes)" error={errors.durationMinutes}><input className={inputCls} type="number" min={15} max={600} step={15} value={form.durationMinutes} onChange={set('durationMinutes')} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom du lieu" error={errors.placeName}><input className={inputCls} value={form.placeName} onChange={set('placeName')} maxLength={120} placeholder="Ex. : Café des Arts" /></Field>
          <Field label="Adresse" error={errors.address}><input className={inputCls} value={form.address} onChange={set('address')} maxLength={255} placeholder="12 rue des Galets, 69001 Lyon" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Places" hint={editing.booked ? `${editing.booked} déjà réservée(s)` : undefined} error={errors.capacity}>
            <input className={inputCls} type="number" min={1} max={200} value={form.capacity} onChange={set('capacity')} />
          </Field>
          <Field label="Prix adulte (€)" error={errors.price}><input className={inputCls} inputMode="decimal" value={form.price} onChange={set('price')} placeholder="35" /></Field>
          <Field label="Prix enfant (€)" hint="Vide = pas de tarif enfant" error={errors.childPrice}><input className={inputCls} inputMode="decimal" value={form.childPrice} onChange={set('childPrice')} placeholder="20" /></Field>
        </div>
        {form.childPrice !== '' && (
          <Field label="Précision sur le tarif enfant (facultatif)" error={errors.childNote}>
            <input className={inputCls} value={form.childNote} onChange={set('childNote')} maxLength={160} placeholder="De 6 à 12 ans, accompagné d’un adulte" />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={set('published')} /> Visible sur le site (réservable)</label>
        {error && <ErrorBox error={error} />}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <Btn type="submit" loading={busy}>{editing.id ? 'Enregistrer' : 'Créer la session'}</Btn>
        </div>
      </form>
    </div>
  );
}
