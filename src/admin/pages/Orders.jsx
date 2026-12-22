import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { printGiftMessageCards } from '../../services/giftMessageCard.js';
import { api, fieldErrors } from '../../services/api.js';
import { ORDER_STATUSES } from '../../store/store.js';
import usePaged, { useDebounced } from '../usePaged.js';
import { saveBlob } from '../../services/download.js';
import { Btn, Card, Field, ErrorBox, Loading, PageHeader, Pagination, euro, formatDate, inputCls, statusStyle } from '../ui.jsx';

const td = 'px-4 py-3';
const CARRIERS = ['Colissimo', 'Lettre suivie', 'Chronopost', 'Mondial Relay', 'DHL', 'UPS', 'Autre'];
// Mode choisi par le client -> transporteur proposé d'office dans la fenêtre « Expédier »
const METHOD_CARRIER = { colissimo: 'Colissimo', relay: 'Mondial Relay', letter: 'Lettre suivie' };
const METHOD_LABEL = { colissimo: 'Colissimo à domicile', relay: 'Point relais Mondial Relay', letter: 'Lettre suivie La Poste' };

export default function Orders() {
  const [status, setStatus] = useState('toutes');
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') ?? ''); // ?q=CMD-1001 : lien depuis la fiche d'un client
  const [open, setOpen] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [refunding, setRefunding] = useState(null); // commande dont on prépare le remboursement (total ou partiel)
  const [ship, setShip] = useState(null); // fenêtre « expédition » : { order, carrier, other, number, url, notify, busy, errors }
  const search = useDebounced(q);
  // GET /api/orders?status=…&q=…&page=…&perPage=…
  const paged = usePaged((params) => api.orders.list(params), { status: status === 'toutes' ? undefined : status, q: search || undefined });
  // Lien depuis la recherche rapide (?q=…&open=…) : l'élément demandé s'ouvre dès qu'il apparaît dans la liste
  const openParam = params.get('open');
  useEffect(() => {
    const hit = openParam && paged.items.find((x) => String(x.id) === openParam);
    if (hit) setOpen(hit.id);
  }, [openParam, paged.items]);

  // Ouvre la fenêtre de saisie du suivi (numéro, transporteur) ; vide = expédition sans numéro de suivi
  const openShip = (order) => {
    const known = CARRIERS.includes(order.tracking?.carrier);
    setShip({
      order, carrier: known ? order.tracking.carrier : (order.tracking?.carrier ? 'Autre' : (METHOD_CARRIER[order.shippingCost?.method] ?? 'Colissimo')),
      other: known ? '' : (order.tracking?.carrier ?? ''), number: order.tracking?.number ?? '', url: order.tracking?.url ?? '',
      notify: true, busy: false, errors: {}, message: '',
    });
  };
  const submitShip = async (e) => {
    e.preventDefault();
    const number = ship.number.trim();
    setShip((s) => ({ ...s, busy: true, errors: {}, message: '' }));
    try {
      // PATCH /api/orders/{CMD-1001}/status : statut « expédiée », suivi enregistré, e-mail au client si la case est cochée
      await api.orders.setStatus(ship.order.id, 'expédiée', {
        tracking: number ? { carrier: ship.carrier === 'Autre' ? ship.other.trim() : ship.carrier, number, url: ship.url.trim() } : undefined,
        notify: ship.notify,
      });
      setActionError(null);
      setShip(null);
      paged.reload();
    } catch (err) {
      setShip((s) => ({ ...s, busy: false, errors: fieldErrors(err), message: err.message }));
    }
  };

  const changeStatus = async (order, value) => {
    if (value === 'expédiée' && order.status !== 'expédiée') return openShip(order); // on demande d'abord le suivi du colis
    try {
      await api.orders.setStatus(order.id, value); // PATCH /api/orders/{CMD-1001}/status
      setActionError(null);
      paged.reload();
    } catch (err) { setActionError(err); }
  };

  // Facture ou avoir (commande remboursée) en PDF ; refund = remboursement partiel dont on veut l'avoir
  const downloadDoc = async (order, kind, refund = null) => {
    const doc = kind === 'creditNote' ? order.creditNote : order.invoice;
    const number = refund ? refund.creditNote : doc.number;
    try {
      // GET /api/orders/{CMD-1001}/invoice | /credit-note | /credit-note?refund=2
      saveBlob(await (kind === 'creditNote' ? api.orders.creditNote(order.id, refund?.id) : api.orders.invoice(order.id)), `${number ?? order.id}.pdf`);
      paged.reload(); // le numéro est attribué à la première demande pour les anciennes commandes
    } catch (err) { setActionError(err); }
  };

  return (
    <>
      {ship && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !ship.busy && setShip(null)}>
          <form role="dialog" aria-modal="true" aria-labelledby="ship-title" onSubmit={submitShip} noValidate
            className="grid w-full max-w-md gap-4 rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 id="ship-title" className="text-lg font-semibold text-black">Expédition de {ship.order.id}</h2>
            <Field label="Transporteur">
              <select className={inputCls} value={ship.carrier} onChange={(e) => setShip((s) => ({ ...s, carrier: e.target.value }))}>
                {CARRIERS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            {ship.carrier === 'Autre' && (
              <Field label="Nom du transporteur" error={ship.errors['tracking.carrier']}>
                <input className={inputCls} value={ship.other} maxLength={40} onChange={(e) => setShip((s) => ({ ...s, other: e.target.value }))} />
              </Field>
            )}
            <Field label="Numéro de suivi" hint="Facultatif : sans numéro, le client est prévenu de l'expédition sans lien de suivi." error={ship.errors['tracking.number']}>
              <input className={inputCls} value={ship.number} maxLength={60} onChange={(e) => setShip((s) => ({ ...s, number: e.target.value }))} />
            </Field>
            <Field label="Lien de suivi (facultatif)" hint="Laissez vide pour utiliser le lien habituel du transporteur ; vérifiez-le avec un vrai numéro la première fois." error={ship.errors['tracking.url']}>
              <input className={inputCls} type="url" placeholder="https://…" value={ship.url} onChange={(e) => setShip((s) => ({ ...s, url: e.target.value }))} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={ship.notify} onChange={(e) => setShip((s) => ({ ...s, notify: e.target.checked }))} />
              Prévenir le client par e-mail
            </label>
            {ship.message && !Object.keys(ship.errors).length && <p className="text-sm text-red-700" role="alert">{ship.message}</p>}
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setShip(null)} disabled={ship.busy}>Annuler</Btn>
              <Btn type="submit" loading={ship.busy}>Confirmer l'expédition</Btn>
            </div>
          </form>
        </div>
      )}
      {refunding && (
        <RefundDialog order={refunding} onCancel={() => setRefunding(null)}
          onDone={() => { setRefunding(null); setActionError(null); paged.reload(); }} />
      )}
      <PageHeader title="Commandes" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['toutes', ...ORDER_STATUSES].map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => { setStatus(s); paged.resetPage(); }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${status === s ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
        <input className={`${inputCls} ml-auto max-w-xs`} placeholder="Rechercher (n°, nom, e-mail)" aria-label="Rechercher une commande"
          value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
      </div>
      {actionError && <div className="mb-4"><ErrorBox error={actionError} /></div>}
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}

      <Card className={paged.loading && paged.items.length > 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={paged.loading}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Commande</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {paged.items.map((o) => (
                <Fragment key={o.id}>
                  <tr className="border-t border-sand-200">
                    <td className={td}>
                      <button type="button" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}
                        className="font-semibold text-black hover:underline">{o.id}</button>
                      {o.giftMessage && <span className="ml-1" title={o.giftMessage.shippedAt ? 'Galet message (carte envoyée)' : 'Galet message : carte à glisser dans le colis'}>💌</span>}
                    </td>
                    <td className={td}>{formatDate(o.date)}</td>
                    <td className={td}>{o.customer.name}<span className="block text-xs text-black/70">{o.customer.email}</span></td>
                    <td className={`${td} font-semibold`}>{euro(o.total)}</td>
                    <td className={td}>
                      <select aria-label={`Statut de ${o.id}`} value={o.status} onChange={(e) => changeStatus(o, e.target.value)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[o.status]}`}>
                        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                  {open === o.id && (
                    <tr className="bg-sand-50">
                      <td colSpan={5} className="px-4 py-3">
                        <ul className="grid gap-1">
                          {o.items.map((i, k) => (
                            <li key={k} className="flex justify-between gap-4">
                              <span>{i.qty} × {i.name}{i.custom?.summary && <span className="block text-xs text-black/70">{i.custom.summary}</span>}</span><span>{euro(i.qty * i.price)}</span>
                            </li>
                          ))}
                          {o.giftWrap && <li className="flex justify-between gap-4"><span>Emballage cadeau</span><span>{o.giftWrap.amount > 0 ? euro(o.giftWrap.amount) : 'offert'}</span></li>}
                        </ul>
                        {o.giftWrap?.message && (
                          <div className="mt-3 rounded-lg border border-sand-200 bg-white p-3 text-sm">
                            <p className="font-semibold">Message cadeau à joindre</p>
                            <p className="whitespace-pre-wrap">{o.giftWrap.message}</p>
                          </div>
                        )}
                        {o.giftMessage && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-sand-400 bg-white p-3 text-sm">
                            <p>
                              <span className="font-semibold">💌 Galet message{o.giftMessage.toName ? ` pour ${o.giftMessage.toName}` : ''}</span>
                              <span className="block text-black/70">
                                {[o.giftMessage.hasText && 'texte', o.giftMessage.hasAudio && 'vocal'].filter(Boolean).join(' + ')}
                                {' · '}{o.giftMessage.shippedAt ? 'carte envoyée' : 'carte à glisser dans le colis'}
                                {o.giftMessage.openedAt && ` · ouvert le ${formatDate(o.giftMessage.openedAt)}`}
                              </span>
                            </p>
                            <Btn variant="ghost" onClick={() => printGiftMessageCards([o.giftMessage]).catch(setActionError)}>Imprimer la carte</Btn>
                          </div>
                        )}
                        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                          <div>
                            <p className="font-semibold">Paiement</p>
                            {!o.payment?.online && <p>Commande enregistrée sans paiement en ligne.</p>}
                            {o.payment?.online && !o.payment.paidAt && <p>{o.status === 'annulée' ? 'Paiement non abouti (page de paiement abandonnée ou expirée).' : 'En attente du paiement chez Stripe.'}</p>}
                            {o.payment?.paidAt && <p>Payée en ligne le {formatDate(o.payment.paidAt)}.</p>}
                            {o.payment?.refundedAt && <p>Remboursée le {formatDate(o.payment.refundedAt)}.</p>}
                            {o.payment?.refunds?.length > 0 && (
                              <ul className="mt-2 grid gap-1">
                                {o.payment.refunds.map((r) => (
                                  <li key={r.id} className="flex flex-wrap items-center gap-2">
                                    <span>Remboursement partiel de <strong>{euro(r.amount)}</strong> le {formatDate(r.at)}
                                      {r.items.length > 0 && ` : ${r.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}`}
                                      {r.other > 0 && `${r.items.length > 0 ? ' +' : ' :'} ${euro(r.other)}${r.reason ? ` (${r.reason})` : ''}`}
                                      {r.restocked && ' · remis en stock'}{r.source === 'stripe' && ' · fait depuis Stripe'}{r.pending && ' · en cours…'}
                                    </span>
                                    {r.creditNote && <button type="button" className="text-sm underline" onClick={() => downloadDoc(o, 'creditNote', r)}>Avoir {r.creditNote}</button>}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {o.invoice?.number && <p>Facture {o.invoice.number}{o.creditNote?.number ? ` · Avoir ${o.creditNote.number}` : ''}</p>}
                            <div className="mt-2 flex flex-wrap gap-2">
                              {o.invoice?.available && <Btn variant="ghost" onClick={() => downloadDoc(o, 'invoice')}>Facture PDF</Btn>}
                              {o.creditNote?.available && <Btn variant="ghost" onClick={() => downloadDoc(o, 'creditNote')}>Avoir PDF</Btn>}
                              {o.payment?.paidAt && o.payment.refundable > 0 && <Btn variant="danger" onClick={() => setRefunding(o)}>Rembourser…</Btn>}
                              {o.payment?.paidAt && <Link className="self-center text-sm underline" to={`/admin/carnets?ref=${o.id}`}>Carnet de suivi</Link>}
                            </div>
                          </div>
                          <div>
                            {o.shippingCost?.method && <p className="mb-2"><span className="font-semibold">Mode :</span> {METHOD_LABEL[o.shippingCost.method] ?? o.shippingCost.method}</p>}
                            {o.relayPoint && (
                              <div className="mb-3 rounded-lg border border-sand-200 bg-white p-3">
                                <p className="font-semibold">Point relais choisi</p>
                                <span className="block">{o.relayPoint.name}</span>
                                <span className="block">{o.relayPoint.address}</span>
                                <span className="block">{o.relayPoint.postalCode} {o.relayPoint.city} ({o.relayPoint.country})</span>
                                <span className="block text-xs text-black/70">N° de point relais : {o.relayPoint.id}</span>
                              </div>
                            )}
                            {o.phone && <p className="mb-2"><span className="font-semibold">Téléphone :</span> <a className="underline" href={`tel:${o.phone}`}>{o.phone}</a></p>}
                            <p className="font-semibold">{o.relayPoint ? 'Adresse du client' : 'Adresse de livraison'}</p>
                            {o.shipping ? (
                              <address className="not-italic">
                                {[o.shipping.name, o.shipping.line1, o.shipping.line2, `${o.shipping.postalCode ?? ''} ${o.shipping.city ?? ''}`.trim(), o.shipping.state, o.shipping.country]
                                  .filter(Boolean).map((line, k) => <span key={k} className="block">{line}</span>)}
                              </address>
                            )
 : <p>Non renseignée.</p>}
                            {o.tracking && (
                              <p className="mt-3">
                                <span className="font-semibold">Suivi :</span> {[o.tracking.carrier, o.tracking.number].filter(Boolean).join(' ') || 'expédiée'}
                                {o.tracking.url && <> — <a className="underline" href={o.tracking.url} target="_blank" rel="noreferrer noopener">lien</a></>}
                              </p>
                            )}
                            {o.status === 'expédiée' && <div className="mt-2"><Btn variant="ghost" onClick={() => openShip(o)}>Suivi / renvoyer l'e-mail</Btn></div>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!paged.loading && paged.items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center">Aucune commande.</td></tr>}
            </tbody>
          </table>
        </div>
        {paged.loading && paged.items.length === 0 && <Loading />}
        <Pagination {...paged.pager} />
      </Card>
    </>
  );
}

// Fenêtre de remboursement : tout ce qui reste, ou une partie (certains articles et/ou un autre montant : port, geste commercial…)
function RefundDialog({ order, onDone, onCancel }) {
  const refundable = order.payment.refundable;
  const already = {};
  (order.payment.refunds ?? []).forEach((r) => r.items.forEach((i) => { already[i.index] = (already[i.index] ?? 0) + i.qty; }));
  const [mode, setMode] = useState('partial');
  const [qty, setQty] = useState({});
  const [other, setOther] = useState('');
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(!['expédiée', 'livrée'].includes(order.status)); // colis pas encore parti : la pièce peut être revendue
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const itemsCents = order.items.reduce((sum, i, index) => sum + Math.round(i.price * 100) * (qty[index] ?? 0), 0);
  const otherCents = Math.round((parseFloat(String(other).replace(',', '.')) || 0) * 100);
  const amount = mode === 'all' ? refundable : (itemsCents + Math.max(0, otherCents)) / 100;
  const tooMuch = mode === 'partial' && amount > refundable + 1e-9;
  const nothing = mode === 'partial' && amount <= 0;
  const hasItems = Object.values(qty).some((n) => n > 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // POST /api/orders/{CMD-1001}/refund : sans détail = tout le reste ; avec détail = remboursement partiel
      await api.orders.refund(order.id, mode === 'all' ? undefined : {
        items: Object.entries(qty).filter(([, n]) => n > 0).map(([index, n]) => ({ index: Number(index), qty: n })),
        other: Math.max(0, otherCents) / 100, reason: reason.trim(), restock: hasItems && restock,
      });
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  const errors = error ? fieldErrors(error) : {};

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !busy && onCancel()}>
      <form role="dialog" aria-modal="true" aria-labelledby="refund-title" onSubmit={submit} noValidate
        className="grid max-h-[90vh] w-full max-w-lg gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="refund-title" className="text-lg font-semibold text-black">Rembourser {order.id}</h2>
        <p className="text-sm">Encore remboursable : <strong>{euro(refundable)}</strong>{refundable < order.total && ` (sur ${euro(order.total)})`}.</p>

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type de remboursement">
          {[['partial', 'Une partie'], ['all', `Tout ce qui reste (${euro(refundable)})`]].map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
              className={`rounded-full border px-3 py-1 text-sm font-medium ${mode === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
          ))}
        </div>

        {mode === 'all' ? (
          <p className="text-sm">La commande passera à « annulée ». Le code promo et la carte cadeau éventuels sont rendus au client
            {!['expédiée', 'livrée'].includes(order.status) && ', et les pièces pas encore remises en stock redeviennent disponibles'}. Un avoir est envoyé au client.</p>
        ) : (
          <>
            <div className="grid gap-2">
              <p className="text-sm font-semibold">Articles à rembourser</p>
              {order.items.map((i, index) => {
                const left = i.qty - (already[index] ?? 0);
                return (
                  <label key={index} className="flex items-center justify-between gap-3 text-sm">
                    <span>{i.name}{i.custom?.summary && <span className="block text-xs text-black/70">{i.custom.summary}</span>}
                      <span className="block text-xs text-black/70">{euro(i.price)} l’unité{already[index] ? ` · déjà remboursé : ${already[index]}` : ''}</span></span>
                    <select className={`${inputCls} w-20`} value={qty[index] ?? 0} disabled={left <= 0} aria-label={`Quantité à rembourser : ${i.name}`}
                      onChange={(e) => setQty((q) => ({ ...q, [index]: Number(e.target.value) }))}>
                      {Array.from({ length: Math.max(0, left) + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                );
              })}
            </div>
            <Field label="Autre montant (€)" hint="Frais de port, geste commercial… Laissez vide si seuls des articles sont remboursés." error={errors.other}>
              <input className={inputCls} inputMode="decimal" placeholder="0,00" value={other} onChange={(e) => setOther(e.target.value)} />
            </Field>
            <Field label="Motif (facultatif)" hint="Figure sur l’avoir et dans l’e-mail envoyé au client." error={errors.reason}>
              <input className={inputCls} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : galet abîmé pendant le transport" />
            </Field>
            {hasItems && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
                Remettre ces articles en vente (stock)
              </label>
            )}
            {Object.keys(errors).filter((k) => k.startsWith('items')).map((k) => <p key={k} className="text-sm text-red-700">{errors[k]}</p>)}
          </>
        )}

        <p className="text-base">Montant remboursé : <strong>{euro(amount)}</strong></p>
        {tooMuch && <p className="text-sm text-red-700" role="alert">C’est plus que ce qui reste à rembourser ({euro(refundable)}).</p>}
        {error && !Object.keys(errors).length && <ErrorBox error={error} />}
        <p className="text-xs text-black/70">Le remboursement part tout de suite chez Stripe et ne peut pas être annulé. Un avoir est établi et envoyé au client par e-mail.</p>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onCancel} disabled={busy}>Annuler</Btn>
          <Btn type="submit" variant="danger" loading={busy} disabled={tooMuch || nothing}>Rembourser {euro(amount)}</Btn>
        </div>
      </form>
    </div>
  );
}
