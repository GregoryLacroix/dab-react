import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import { notifyReturnsChanged } from '../../store/store.js';
import useQuery from '../../services/useQuery.js';
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, euro, formatDate, inputCls } from '../ui.jsx';

const STATUS_CLS = {
  'demandée': 'bg-amber-100 text-amber-900', 'acceptée': 'bg-sky-100 text-sky-900',
  'refusée': 'bg-red-100 text-red-800', 'remboursée': 'bg-emerald-100 text-emerald-900',
};

// Retours (droit de rétractation) : demandes faites par les clients depuis « Mon compte ».
// Demandée -> accepter (le client reçoit l'adresse de retour) ou refuser -> à la réception du colis : rembourser.
export default function Returns() {
  const [open, setOpen] = useState(true);
  const [acting, setActing] = useState(null); // { kind: 'accept' | 'refuse' | 'refund', r }
  const query = useQuery(() => api.returns.list(open), [open]); // GET /api/admin/returns?open=1|0
  const list = query.data?.data ?? [];

  return (
    <>
      {acting && <ActionDialog acting={acting} onClose={() => setActing(null)} onDone={() => { setActing(null); query.reload(); notifyReturnsChanged(); }} />}
      <PageHeader title="Retours" />
      <div className="mb-4 flex flex-wrap gap-2">
        {[[true, `En cours${query.data ? ` (${query.data.openCount})` : ''}`], [false, 'Traités']].map(([v, label]) => (
          <button key={String(v)} type="button" aria-pressed={open === v} onClick={() => setOpen(v)}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${open === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
        ))}
      </div>
      {query.error && <div className="mb-4"><ErrorBox error={query.error} onRetry={query.reload} /></div>}

      <div className="grid gap-3">
        {list.map((r) => (
          <Card key={r.id} className="grid gap-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <Link className="font-semibold underline" to={`/admin/commandes?q=${encodeURIComponent(r.order.id)}`}>{r.order.id}</Link>
                {' · '}{r.order.customer.name} · <a className="underline" href={`mailto:${r.order.customer.email}`}>{r.order.customer.email}</a>
              </p>
              <span className="flex flex-wrap gap-1">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.kind === 'damage' ? 'bg-orange-100 text-orange-900' : 'bg-sand-200'}`}>{r.kind === 'damage' ? 'Article abîmé' : 'Rétractation'}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLS[r.status] ?? ''}`}>{r.status}</span>
              </span>
            </div>
            <p>Demandée le {formatDate(r.createdAt)}{r.order.deadline && ` · délai de rétractation jusqu’au ${formatDate(r.order.deadline)}`}</p>
            <ul className="list-disc pl-5">
              {r.items.map((i) => <li key={i.index}>{i.qty} × {i.name}</li>)}
            </ul>
            {r.reason && <p><strong>{r.kind === 'damage' ? 'Description du client :' : 'Motif du client :'}</strong> {r.reason}</p>}
            {r.photos?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {r.photos.map((url, k) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" title={`Photo ${k + 1} (ouvrir en grand)`}>
                    <img src={url} alt={`Photo ${k + 1} du dommage`} className="h-24 w-24 rounded-lg border border-sand-200 object-cover" loading="lazy" />
                  </a>
                ))}
              </div>
            )}
            {r.note && <p><strong>Votre message :</strong> {r.note}</p>}
            <div className="flex flex-wrap gap-2">
              {r.status === 'demandée' && (
                <>
                  {r.kind === 'damage' && <Btn variant="danger" onClick={() => setActing({ kind: 'direct', r })}>Rembourser sans retour…</Btn>}
                  <Btn onClick={() => setActing({ kind: 'accept', r })}>{r.kind === 'damage' ? 'Demander le retour…' : 'Accepter…'}</Btn>
                  <Btn variant="ghost" onClick={() => setActing({ kind: 'refuse', r })}>Refuser…</Btn>
                </>
              )}
              {r.status === 'acceptée' && <Btn variant="danger" onClick={() => setActing({ kind: 'refund', r })}>Colis reçu : rembourser…</Btn>}
            </div>
          </Card>
        ))}
        {!query.loading && list.length === 0 && (
          <Card className="p-8 text-center text-sm">{open ? 'Aucune demande de retour en cours.' : 'Aucune demande traitée pour le moment.'}</Card>
        )}
        {query.loading && <Loading />}
      </div>
      <p className="mt-3 text-xs text-black/70">
        Rétractation : 14 jours après la livraison (statut « livrée » ; à défaut, 21 jours après l’envoi), sans les articles personnalisés ni les ateliers.
        Article abîmé : signalement en ligne avec photos pendant 30 jours, tous les articles. L’adresse de retour envoyée au client est celle des mentions légales (Contenu du site).
      </p>
    </>
  );
}

function ActionDialog({ acting, onClose, onDone }) {
  const { kind, r } = acting;
  const lines = r.order.lines;
  const itemsTotal = r.items.reduce((sum, i) => sum + (lines[i.index]?.price ?? 0) * i.qty, 0);
  // Toute la commande revient (toutes les lignes, toutes les quantités) : les frais de livraison payés sont dus aussi
  const everything = r.items.reduce((n, i) => n + i.qty, 0) === lines.reduce((n, l) => n + l.qty, 0);
  const [note, setNote] = useState('');
  const [restock, setRestock] = useState(true);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const otherValue = Math.max(0, parseFloat(String(other).replace(',', '.')) || 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (kind === 'accept') await api.returns.accept(r.id, note.trim());      // POST /api/admin/returns/{id}/accept
      else if (kind === 'refuse') await api.returns.refuse(r.id, note.trim()); // POST /api/admin/returns/{id}/refuse
      else if (kind === 'direct') await api.returns.refundWithoutReturn(r.id, { note: note.trim(), other: otherValue }); // POST …/refund-without-return
      else await api.returns.refund(r.id, { restock, other: otherValue });     // POST /api/admin/returns/{id}/refund
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const errors = error ? fieldErrors(error) : {};
  const title = kind === 'accept' ? (r.kind === 'damage' ? 'Demander le retour de l’article' : 'Accepter le retour')
    : kind === 'refuse' ? 'Refuser' : kind === 'direct' ? 'Rembourser sans retour' : 'Rembourser le retour';

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-modal="true" aria-labelledby="ret-title" onSubmit={submit} noValidate
        className="grid max-h-[90vh] w-full max-w-lg gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="ret-title" className="text-lg font-semibold text-black">{title} — {r.order.id}</h2>
        <ul className="list-disc pl-5 text-sm">{r.items.map((i) => <li key={i.index}>{i.qty} × {i.name}</li>)}</ul>

        {kind === 'accept' && (
          <>
            <p className="text-sm">Le client reçoit un e-mail avec l’adresse de retour (mentions légales) et les consignes d’emballage.</p>
            <Field label="Message au client (facultatif)" error={errors.note}>
              <textarea className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : merci de joindre le petit sachet en tissu." />
            </Field>
          </>
        )}
        {kind === 'refuse' && (
          <Field label="Motif du refus (envoyé au client)" error={errors.note}>
            <textarea className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : le délai de 14 jours est dépassé." />
          </Field>
        )}
        {kind === 'direct' && (
          <>
            <p className="text-sm">Le client est remboursé tout de suite de <strong>{euro(itemsTotal)}</strong>, sans renvoyer le colis. Un avoir lui est envoyé par e-mail. Les pièces ne sont pas remises en vente.</p>
            <Field label="Message au client (facultatif)" error={errors.note}>
              <textarea className={inputCls} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : désolée pour ce galet cassé pendant le transport !" />
            </Field>
            <Field label="Montant en plus (€, facultatif)" hint="Frais de port, geste commercial…" error={errors.other}>
              <input className={inputCls} inputMode="decimal" value={other} onChange={(e) => setOther(e.target.value)} placeholder="0,00" />
            </Field>
            <p className="text-base">Montant remboursé : <strong>{euro(itemsTotal + otherValue)}</strong></p>
          </>
        )}
        {kind === 'refund' && (
          <>
            <p className="text-sm">Articles retournés : <strong>{euro(itemsTotal)}</strong>. Un avoir est envoyé au client avec l’e-mail de remboursement.</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Remettre ces articles en vente (stock)
            </label>
            <Field label="Frais de port aller à rembourser en plus (€)" hint={everything ? 'Le client retourne toute la commande : la loi impose de rembourser aussi les frais de livraison standard payés.' : 'Facultatif : seulement si toute la commande est retournée.'} error={errors.other}>
              <input className={inputCls} inputMode="decimal" value={other} onChange={(e) => setOther(e.target.value)} placeholder="0,00" />
            </Field>
            <p className="text-base">Montant remboursé : <strong>{euro(itemsTotal + otherValue)}</strong></p>
          </>
        )}
        {error && !Object.keys(errors).length && <ErrorBox error={error} />}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <Btn type="submit" variant={kind === 'refund' || kind === 'direct' ? 'danger' : 'primary'} loading={busy} disabled={kind === 'refuse' && !note.trim()}>
            {kind === 'accept' ? 'Accepter et envoyer l’adresse' : kind === 'refuse' ? 'Refuser' : `Rembourser ${euro(itemsTotal + otherValue)}`}
          </Btn>
        </div>
      </form>
    </div>
  );
}
