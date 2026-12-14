import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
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
      {acting && <ActionDialog acting={acting} onClose={() => setActing(null)} onDone={() => { setActing(null); query.reload(); }} />}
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
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLS[r.status] ?? ''}`}>{r.status}</span>
            </div>
            <p>Demandée le {formatDate(r.createdAt)}{r.order.deadline && ` · délai de rétractation jusqu’au ${formatDate(r.order.deadline)}`}</p>
            <ul className="list-disc pl-5">
              {r.items.map((i) => <li key={i.index}>{i.qty} × {i.name}</li>)}
            </ul>
            {r.reason && <p><strong>Motif du client :</strong> {r.reason}</p>}
            {r.note && <p><strong>Votre message :</strong> {r.note}</p>}
            <div className="flex flex-wrap gap-2">
              {r.status === 'demandée' && (
                <>
                  <Btn onClick={() => setActing({ kind: 'accept', r })}>Accepter…</Btn>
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
        Les clients peuvent demander un retour pendant 14 jours après la livraison (statut « livrée » d’une commande ; à défaut, 21 jours après l’envoi).
        Les articles personnalisés et les ateliers sont exclus. L’adresse de retour envoyée au client est celle des mentions légales (Contenu du site).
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
      else await api.returns.refund(r.id, { restock, other: otherValue });     // POST /api/admin/returns/{id}/refund
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const errors = error ? fieldErrors(error) : {};
  const title = kind === 'accept' ? 'Accepter le retour' : kind === 'refuse' ? 'Refuser le retour' : 'Rembourser le retour';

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
          <Btn type="submit" variant={kind === 'refund' ? 'danger' : 'primary'} loading={busy} disabled={kind === 'refuse' && !note.trim()}>
            {kind === 'accept' ? 'Accepter et envoyer l’adresse' : kind === 'refuse' ? 'Refuser' : `Rembourser ${euro(itemsTotal + otherValue)}`}
          </Btn>
        </div>
      </form>
    </div>
  );
}
