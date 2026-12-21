import { useEffect, useState } from 'react';
import MyPhotos from '../components/MyPhotos.jsx';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import MyCollection from '../components/MyCollection.jsx';
import Button from '../components/ui/Button.jsx';
import TwoFactorCard from '../components/ui/TwoFactorCard.jsx';
import FormField from '../components/ui/FormField.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, fieldErrors } from '../services/api.js';
import { saveBlob } from '../services/download.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useContent } from '../store/store.js';

// Statut de l'API (français) -> clé de traduction
const STATUS = { 'en attente': 'pending', 'payée': 'paid', 'expédiée': 'shipped', 'livrée': 'delivered', 'annulée': 'cancelled' };

// Historique des commandes + factures ; droits RGPD : accès / portabilité (export JSON) et effacement (suppression du compte)
export default function Account() {
  const { t, l, money, date } = useI18n();
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState({ ok: true, text: '' });
  const [askDelete, setAskDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState(null);       // null = chargement ; [] = aucune commande
  const [ordersError, setOrdersError] = useState('');
  const [invoiceBusy, setInvoiceBusy] = useState(''); // référence de la commande dont la facture se télécharge
  // Onglets : mes achats / ma communauté (photos, parrainage) / mon profil ; l'onglet est dans l'adresse (?onglet=…)
  const { features } = useContent();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { id: 'achats', icon: '🛍️', label: t('account.tabPurchases') },
    ...(features?.collection ? [{ id: 'collection', icon: '🏆', label: t('account.tabCollection') }] : []),
    ...(features?.reminders ? [{ id: 'dates', icon: '📅', label: t('account.tabDates') }] : []),
    ...(features?.customerPhotos || features?.referral ? [{ id: 'communaute', icon: '💛', label: t('account.tabCommunity') }] : []),
    { id: 'profil', icon: '👤', label: t('account.tabProfile') },
  ];
  const tab = tabs.some((x) => x.id === params.get('onglet')) ? params.get('onglet') : 'achats';
  const selectTab = (id) => setParams(id === 'achats' ? {} : { onglet: id }, { replace: true });
  const onTabKey = (e) => { // flèches gauche / droite entre les onglets
    const i = tabs.findIndex((x) => x.id === tab);
    const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : null;
    if (next) { e.preventDefault(); selectTab(next.id); document.getElementById(`account-tab-${next.id}`)?.focus(); }
  };
  const [wsCancel, setWsCancel] = useState({ ref: null, busy: false, error: '' }); // annulation d'une réservation d'atelier (confirmation en 2 temps)
  const [invoiceError, setInvoiceError] = useState('');
  useSeo({ title: t('account.title'), path: '/mon-compte', noindex: true });

  // Historique des commandes : GET /api/auth/me/orders
  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    api.account.orders().then(
      (res) => { if (alive) setOrders(res.items ?? []); },
      (err) => { if (alive) { setOrders([]); setOrdersError(err.message); } },
    );
    return () => { alive = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={l('/connexion')} replace />;

  // Facture (kind = 'invoice') ou avoir d'une commande remboursée (kind = 'creditNote')
  // Réservation d'atelier : annulation (jusqu'à 48 h avant) et remboursement ; la liste est rechargée
  const cancelWorkshop = async (order) => {
    setWsCancel({ ref: order.id, busy: true, error: '' });
    try {
      await api.workshops.cancelMine(order.id); // POST /api/account/workshops/{ref}/cancel
      const res = await api.account.orders();
      setOrders(res.items ?? []);
      setWsCancel({ ref: null, busy: false, error: '' });
    } catch (err) {
      setWsCancel({ ref: order.id, busy: false, error: err.message });
    }
  };

  // refund : remboursement partiel dont on veut l'avoir
  const downloadDoc = async (order, kind, refund = null) => {
    const doc = refund ? { number: refund.creditNote } : kind === 'creditNote' ? order.creditNote : order.invoice;
    setInvoiceBusy(`${order.id}:${kind}${refund ? `:${refund.id}` : ''}`);
    setInvoiceError('');
    try {
      // GET /api/orders/{ref}/invoice | /credit-note | /credit-note?refund=2
      const blob = await (kind === 'creditNote' ? api.orders.creditNote(order.id, refund?.id) : api.orders.invoice(order.id));
      saveBlob(blob, `${doc.number ?? order.id}.pdf`);
      // Le numéro est attribué à la première demande pour les anciennes commandes : on rafraîchit la liste
      if (!doc.number) api.account.orders().then((res) => setOrders(res.items ?? []), () => {});
    } catch (err) {
      setInvoiceError(order.id);
    } finally {
      setInvoiceBusy('');
    }
  };

  const exportData = async () => {
    setExporting(true);
    setMessage({ ok: true, text: '' });
    try {
      const data = await api.account.export(); // GET /api/auth/me/export
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = t('account.fileName');
      a.click();
      URL.revokeObjectURL(a.href);
      setMessage({ ok: true, text: t('account.downloaded') });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async (e) => {
    e.preventDefault();
    const social = !user.hasPassword; // compte créé avec Google / Facebook : pas de mot de passe, on confirme avec l'adresse e-mail
    if (!password) return setError(t(social ? 'account.emailRequired' : 'account.passwordRequired'));
    setDeleting(true);
    setError('');
    try {
      await api.account.remove(social ? { email: password } : { password }); // DELETE /api/auth/me
      await logout();
      navigate(l('/'), { replace: true });
    } catch (err) {
      setError(fieldErrors(err).password ?? err.message);
      setDeleting(false);
    }
  };

  return (
    <section className="section">
      <div className="container">
        <h1>{t('account.title')}</h1>
        <p className="account__hello">{t('account.hello', { name: (user.name ?? '').split(' ')[0] })}</p>
        <div className="account-tabs" role="tablist" aria-label={t('account.title')} onKeyDown={onTabKey}>
          {tabs.map((x) => (
            <button key={x.id} type="button" role="tab" id={`account-tab-${x.id}`} aria-selected={tab === x.id} aria-controls="account-panel"
              tabIndex={tab === x.id ? 0 : -1} className={`account-tabs__tab${tab === x.id ? ' is-active' : ''}`} onClick={() => selectTab(x.id)}>
              <span aria-hidden="true">{x.icon}</span> {x.label}
            </button>
          ))}
        </div>
        <div className="account" id="account-panel" role="tabpanel" aria-labelledby={`account-tab-${tab}`}>
          {tab === 'achats' && (<>
          <div className="account__card account__card--orders">
            <h2>{t('account.ordersTitle')}</h2>
            {orders === null && <p role="status">{t('account.ordersLoading')}</p>}
            {ordersError && <p className="notice notice--error" role="alert">{ordersError}</p>}
            {orders?.length === 0 && !ordersError && <p>{t('account.noOrders')}</p>}
            {orders?.length > 0 && (
              <ul className="orders">
                {orders.map((o) => (
                  <li key={o.id}>
                    <details className="order">
                      <summary>
                        <span className="order__ref">{o.id}</span>
                        <span className="order__date">{date(o.date)}</span>
                        <span className={`order__status order__status--${STATUS[o.status] ?? 'pending'}`}>{t(`order.status.${STATUS[o.status] ?? 'pending'}`)}</span>
                        <span className="order__total">{money(o.total)}</span>
                      </summary>
                      <div className="order__body">
                        <ul className="order__items">
                          {o.items.map((i, k) => (
                            <li key={k}><span>{i.qty} × {i.name}{i.custom?.summary && <small className="order__custom"> — {i.custom.summary}</small>}</span><span>{money(i.qty * i.price)}</span></li>
                          ))}
                          {o.giftWrap && <li><span>{t('wrap.line')}</span><span>{o.giftWrap.amount > 0 ? money(o.giftWrap.amount) : t('ship.free')}</span></li>}
                          {o.discount?.bundle > 0 && <li><span>{t('bundle.applied', { percent: o.discount.bundlePercent })}</span><span>− {money(o.discount.bundle)}</span></li>}
                          {o.discount?.promo > 0 && <li><span>{t('promo.promoLine', { code: o.discount.promoCode })}</span><span>− {money(o.discount.promo)}</span></li>}
                          {o.discount?.gift > 0 && <li><span>{t('promo.giftLine', { code: o.discount.giftCode })}</span><span>− {money(o.discount.gift)}</span></li>}
                          {o.shippingCost && <li><span>{t('ship.line')}</span><span>{o.shippingCost.amount > 0 ? money(o.shippingCost.amount) : t('ship.free')}</span></li>}
                          <li className="order__sum"><span>{t('account.orderTotal')}</span><span>{money(o.total)}</span></li>
                        </ul>
                        {o.workshop && (
                          <div className="order__workshop">
                            <h3>{t('account.wsWhen', { date: `${date(o.workshop.startsAt)} ${new Date(o.workshop.startsAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}` })}</h3>
                            <p>{o.workshop.place.name} — {o.workshop.place.address}</p>
                            {o.workshop.sessionCancelled && <p>{t('account.wsCancelled')}</p>}
                            {o.workshop.cancellable && (
                              <>
                                <p className="note">{t('account.wsCancelUntil', { date: date(o.workshop.cancellableUntil) })}</p>
                                {wsCancel.ref === o.id && !wsCancel.busy && !wsCancel.error ? (
                                  <p>{t('account.wsCancelConfirm')}{' '}
                                    <Button variant="ghost" onClick={() => cancelWorkshop(o)}>{t('account.wsCancel')}</Button></p>
                                ) : (
                                  <Button variant="ghost" loading={wsCancel.ref === o.id && wsCancel.busy} onClick={() => setWsCancel({ ref: o.id, busy: false, error: '' })}>{t('account.wsCancel')}</Button>
                                )}
                                {wsCancel.ref === o.id && wsCancel.error && <p className="notice notice--error" role="alert">{wsCancel.error}</p>}
                              </>
                            )}
                          </div>
                        )}
                        {o.giftMessage && (
                          <div className="order__gift">
                            <p>
                              <span aria-hidden="true">💌 </span>
                              {o.giftMessage.state === 'open'
                                ? (o.giftMessage.written ? t('gm.accReady') : t('gm.inviteText'))
                                : o.giftMessage.state === 'locked'
                                  ? `${t('gm.accSent')} ${o.giftMessage.openedAt ? t('gm.opened', { date: date(o.giftMessage.openedAt) }) : t('gm.notOpened')}`
                                  : t('gm.disabled')}
                            </p>
                            <Button variant="ghost" to={o.giftMessage.path}>
                              {o.giftMessage.state === 'open' ? (o.giftMessage.written ? t('gm.accEdit') : t('gm.accAdd')) : t('gm.accRead')}
                            </Button>
                          </div>
                        )}
                        {(o.returns?.length > 0 || o.returnable) && (
                          <Returns order={o} onDone={async () => { const res = await api.account.orders(); setOrders(res.items ?? []); }} />
                        )}
                        <div className="order__cols">
                          <div>
                            <h3>{t('account.orderPayment')}</h3>
                            {o.payment?.refundedAt ? <p>{t('account.refundedOn', { date: date(o.payment.refundedAt) })}</p>
                              : o.payment?.paidAt ? <p>{t('account.paidOn', { date: date(o.payment.paidAt) })}</p>
                                : <p>{t(`order.status.${STATUS[o.status] ?? 'pending'}`)}</p>}
                            {(o.payment?.refunds ?? []).filter((r) => !r.pending).map((r) => (
                              <p key={r.id}>{t('account.partialRefund', { amount: money(r.amount), date: date(r.at) })}</p>
                            ))}
                          </div>
                          {o.tracking && (
                            <div>
                              <h3>{t('account.orderTracking')}</h3>
                              <p>{[o.tracking.carrier, o.tracking.number && t('account.trackNumber', { number: o.tracking.number })].filter(Boolean).join(' · ')}</p>
                              {o.tracking.shippedAt && <p>{t('account.shippedOn', { date: date(o.tracking.shippedAt) })}</p>}
                              {/^https?:\/\//i.test(o.tracking.url ?? '') && <p><a href={o.tracking.url} target="_blank" rel="noreferrer noopener">{t('account.trackLink')}</a></p>}
                            </div>
                          )}
                          {o.shipping && (
                            <div>
                              <h3>{t('account.orderShipping')}</h3>
                              <address>
                                {[o.shipping.name, o.shipping.line1, o.shipping.line2, `${o.shipping.postalCode ?? ''} ${o.shipping.city ?? ''}`.trim(), o.shipping.state, o.shipping.country]
                                  .filter(Boolean).map((line, k) => <span key={k}>{line}</span>)}
                              </address>
                            </div>
                          )}
                        </div>
                        {(o.invoice?.available || o.creditNote?.available || o.payment?.refunds?.some((r) => r.creditNote)) && (
                          <div className="order__invoice">
                            {o.invoice?.available && (
                              <Button variant="ghost" onClick={() => downloadDoc(o, 'invoice')} loading={invoiceBusy === `${o.id}:invoice`}>
                                {o.invoice.number ? t('account.invoiceBtnNumber', { number: o.invoice.number }) : t('account.invoiceBtn')}
                              </Button>
                            )}
                            {o.creditNote?.available && (
                              <Button variant="ghost" onClick={() => downloadDoc(o, 'creditNote')} loading={invoiceBusy === `${o.id}:creditNote`}>
                                {o.creditNote.number ? t('account.creditBtnNumber', { number: o.creditNote.number }) : t('account.creditBtn')}
                              </Button>
                            )}
                            {(o.payment?.refunds ?? []).filter((r) => r.creditNote).map((r) => (
                              <Button key={r.id} variant="ghost" onClick={() => downloadDoc(o, 'creditNote', r)} loading={invoiceBusy === `${o.id}:creditNote:${r.id}`}>
                                {t('account.creditBtnNumber', { number: r.creditNote })}
                              </Button>
                            ))}
                            {invoiceError === o.id && <p className="notice notice--error" role="alert">{t('account.invoiceError')}</p>}
                            {t('account.invoiceNote') && <p className="note">{t('account.invoiceNote')}</p>}
                          </div>
                        )}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Quotes />
          <ProgressBooks />
          <Certificates />
          </>)}

          {tab === 'collection' && <MyCollection />}
          {tab === 'dates' && <DateReminders />}

          {tab === 'communaute' && (<>
            <Referral />
            <AccountPhotos />
            <p className="account__empty">{t('account.communityHint')}</p>
          </>)}

          {tab === 'profil' && (<>
          <div className="account__card">
            <h2>{t('account.infoTitle')}</h2>
            <p><strong>{t('account.nameLabel')}</strong> {user.name}</p>
            <p><strong>{t('account.emailLabel')}</strong> {user.email}</p>
          </div>

          <TwoFactorCard />

          <div className="account__card">
            <h2>{t('account.dataTitle')}</h2>
            <p>{t('account.dataText')}</p>
            <Button variant="ghost" onClick={exportData} loading={exporting}>{t('account.download')}</Button>
            {message.text && <p className={`notice ${message.ok ? '' : 'notice--error'}`} role="status">{message.text}</p>}
          </div>

          <div className="account__card">
            <h2>{t('account.deleteTitle')}</h2>
            {user.isAdmin ? (
              <p>{t('account.adminNoDelete')}</p>
            ) : !askDelete ? (
              <>
                <p>{t('account.deleteWarning')}</p>
                <Button variant="ghost" onClick={() => setAskDelete(true)}>{t('account.deleteAsk')}</Button>
              </>
            ) : (
              <form onSubmit={deleteAccount} noValidate>
                <FormField label={t(user.hasPassword ? 'account.passwordConfirm' : 'account.emailConfirm')} name="password"
                  type={user.hasPassword ? 'password' : 'email'} autoComplete={user.hasPassword ? 'current-password' : 'email'}
                  value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
                <div className="hero__actions">
                  <Button type="submit" loading={deleting}>{t('account.deleteNow')}</Button>
                  <Button variant="ghost" onClick={() => { setAskDelete(false); setPassword(''); setError(''); }}>{t('account.cancel')}</Button>
                </div>
              </form>
            )}
          </div>
          </>)}
        </div>
      </div>
    </section>
  );
}

// Retours : demandes déjà faites, et formulaire tant qu'un délai court :
// rétractation (14 jours, articles non personnalisés, sans justification) ou article abîmé (30 jours, description et photos)
function Returns({ order, onDone }) {
  const { t, date } = useI18n();
  const r = order.returnable;
  const [kind, setKind] = useState(null); // null = formulaire fermé
  const [qty, setQty] = useState({});
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lines = kind === 'damage' ? r?.damageLines ?? [] : r?.lines ?? [];
  const chosen = Object.entries(qty).filter(([, n]) => n > 0).map(([index, n]) => ({ index: Number(index), qty: n }));
  const start = (k) => { setKind(k); setQty({}); setReason(''); setPhotos([]); setError(''); };

  const pickPhotos = (e) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 3) { setError(t('ret.photosMax')); e.target.value = ''; return; }
    setError('');
    setPhotos(files);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      // POST /api/account/orders/{ref}/return (FormData si photos)
      await api.returns.request(order.id, { kind, items: chosen, reason: reason.trim() }, kind === 'damage' ? photos : []);
      setKind(null);
      await onDone();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <div className="order__returns">
      <h3>{t('ret.title')}</h3>
      {(order.returns ?? []).map((x) => (
        <div key={x.id} className="order__return">
          <p>{t(x.kind === 'damage' ? 'ret.damageOn' : 'ret.requestedOn', { date: date(x.createdAt) })} : {x.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}
            {' '}<strong>— {t(`ret.status.${x.status}`)}</strong></p>
          {x.note && <p className="note">{x.note}</p>}
        </div>
      ))}
      {r && kind === null && (
        <>
          {r.until && <p className="note">{t('ret.until', { date: date(r.until) })}</p>}
          {r.damageUntil && <p className="note">{t('ret.damageUntil', { date: date(r.damageUntil) })}</p>}
          <div className="order__return-actions">
            {r.lines.length > 0 && <Button variant="ghost" onClick={() => start('withdrawal')}>{t('ret.cta')}</Button>}
            {r.damageLines.length > 0 && <Button variant="ghost" onClick={() => start('damage')}>{t('ret.damageCta')}</Button>}
          </div>
        </>
      )}
      {r && kind !== null && (
        <form className="order__return-form" onSubmit={submit} noValidate>
          <p><strong>{t(kind === 'damage' ? 'ret.damageCta' : 'ret.cta')}</strong></p>
          {lines.map((line) => (
            <label key={line.index} className="order__return-line">
              <span>{line.name}</span>
              <select value={qty[line.index] ?? 0} onChange={(e) => setQty({ ...qty, [line.index]: Number(e.target.value) })} aria-label={t('ret.qtyFor', { name: line.name })}>
                {Array.from({ length: line.qty + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          ))}
          <FormField as="textarea" rows={3} label={t(kind === 'damage' ? 'ret.damageReason' : 'ret.reason')} name="reason" value={reason}
            onChange={(e) => setReason(e.target.value)} maxLength={1000} />
          {kind === 'damage' && (
            <label className="order__return-photos">
              <span>{t('ret.photos')}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pickPhotos} />
              {photos.length > 0 && <span className="note">{photos.map((f) => f.name).join(', ')}</span>}
            </label>
          )}
          <p className="note">{t(kind === 'damage' ? 'ret.damageRules' : 'ret.rules')}</p>
          {error && <p className="notice notice--error" role="alert">{error}</p>}
          <div className="order__return-actions">
            <Button type="submit" loading={busy} disabled={chosen.length === 0 || (kind === 'damage' && !reason.trim())}>{t('ret.send')}</Button>
            <Button variant="ghost" onClick={() => setKind(null)}>{t('ret.cancel')}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

// Mes devis de fresque (même adresse e-mail) : statut, montants, et lien vers la page du devis (acompte, solde, factures)
const QUOTE_STEP = {
  nouvelle: 'received', 'devis envoyé': 'sent', 'acompte payé': 'deposit', 'solde demandé': 'balance', 'soldée': 'paid', 'refusée': 'refused', 'archivée': 'archived',
};
function Quotes() {
  const { t, l, money, date } = useI18n();
  const [quotes, setQuotes] = useState(null);

  // GET /api/auth/me/quotes
  useEffect(() => {
    let alive = true;
    api.account.quotes().then((res) => { if (alive) setQuotes(res.items ?? []); }, () => { if (alive) setQuotes([]); });
    return () => { alive = false; };
  }, []);

  if (!quotes?.length) return null; // rien à montrer : pas de carte vide
  return (
    <div className="account__card">
      <h2>{t('account.quotesTitle')}</h2>
      <ul className="account__quotes">
        {quotes.map((q) => {
          const step = QUOTE_STEP[q.status] ?? 'received';
          const action = q.balanceDue ? t('account.quote.payBalance', { amount: money(q.balance ?? 0) })
            : step === 'sent' && !q.depositPaid && q.deposit > 0 ? t('account.quote.payDeposit', { amount: money(q.deposit) })
            : t('account.quote.open');
          return (
            <li key={q.reference} className="account__quote">
              <div>
                <strong>{q.reference}</strong> · {t('account.quote.requested', { date: date(q.createdAt) })}
                <br />
                <span className={`order__status account__quote-step account__quote-step--${step}`}>{t(`account.quote.step.${step}`)}</span>
                {q.amount != null && <span> · {t('account.quote.total', { amount: money(q.amount) })}</span>}
              </div>
              {q.token && ['sent', 'deposit', 'balance', 'paid'].includes(step) && (
                <Button variant={q.balanceDue || step === 'sent' ? 'primary' : 'ghost'} to={l(`/devis/${q.token}`)}>{action}</Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Mes photos « Vos galets chez vous » : statut et suppression (carte masquée si aucune photo)
function AccountPhotos() {
  const { t } = useI18n();
  const [mine, setMine] = useState(null);
  const load = () => api.customerPhotos.mine().then((r) => setMine(r.data ?? []), () => setMine([])); // GET /api/customer-photos/mine
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mine?.length) return null;
  return (
    <div className="account__card">
      <h2>{t('account.photosTitle')}</h2>
      <MyPhotos photos={mine} onChanged={load} />
    </div>
  );
}

// Parrainage : code personnel, lien à partager, filleuls et bons d'achat reçus (carte masquée si le parrainage est désactivé)
function Referral() {
  const { t, money, date } = useI18n();
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(null);
  useEffect(() => { api.account.referral().then(setData, () => setData(null)); }, []); // GET /api/auth/me/referral
  if (!data?.enabled) return null;

  const link = `${window.location.origin}/?parrain=${data.code}`;
  const message = t('referral.shareText', { percent: data.settings.percent, code: data.code, link });
  const copy = async (what, text) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 2000); } catch { /* copie impossible : texte sélectionnable */ }
  };
  const share = () => navigator.share?.({ title: 'Les galets d’Ambre', text: message, url: link }).catch(() => {});

  return (
    <div className="account__card referral">
      <h2>{t('referral.title')}</h2>
      <p>{t('referral.explain', { percent: data.settings.percent, min: money(data.settings.minOrder), reward: money(data.settings.reward) })}</p>
      <div className="referral__code">
        <span>{t('referral.yourCode')}</span>
        <strong>{data.code}</strong>
        <button type="button" className="link-btn" onClick={() => copy('code', data.code)}>{copied === 'code' ? t('referral.copied') : t('referral.copyCode')}</button>
      </div>
      <div className="referral__actions">
        <Button variant="ghost" onClick={() => copy('link', link)}>{copied === 'link' ? t('referral.copied') : t('referral.copyLink')}</Button>
        {typeof navigator !== 'undefined' && navigator.share && <Button variant="ghost" onClick={share}>{t('referral.share')}</Button>}
        <a className="btn btn--ghost" href={`mailto:?subject=${encodeURIComponent(t('referral.mailSubject'))}&body=${encodeURIComponent(message)}`}>{t('referral.email')}</a>
      </div>
      <p className="note">{data.referred > 0 ? t('referral.count', { n: data.referred }) : t('referral.none')}</p>
      {data.rewards.length > 0 && (
        <ul className="referral__rewards">
          {data.rewards.map((r) => (
            <li key={r.code}>
              <strong>{r.code}</strong> — {money(r.amount)}
              {r.balance < r.amount && <> ({t('referral.left', { amount: money(r.balance) })})</>}
              {r.expiresAt && <> · {t('referral.until', { date: date(r.expiresAt) })}</>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Certificats d'authenticité des pièces achetées (carte masquée si l'option est désactivée ou s'il n'y en a pas)
function Certificates() {
  const { t, l } = useI18n();
  const [list, setList] = useState(null);
  useEffect(() => { api.account.certificates().then((r) => setList(r.data ?? []), () => setList([])); }, []); // GET /api/auth/me/certificates
  if (!list?.length) return null;
  return (
    <div className="account__card">
      <h2>{t('cert.accountTitle')}</h2>
      <ul className="cert-list">
        {list.map((c) => (
          <li key={c.code}>
            <Link to={l(`/certificat/${c.code}`)}>{c.piece}</Link> <small>— n° {c.number} · {c.order}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Carnets de suivi : la fabrication de ses créations, étape par étape (carte masquée si l'option est désactivée ou s'il n'y en a pas)
function ProgressBooks() {
  const { t, l, date } = useI18n();
  const [list, setList] = useState(null);
  useEffect(() => { api.account.progress().then((r) => setList(r.data ?? []), () => setList([])); }, []); // GET /api/auth/me/progress
  if (!list?.length) return null;
  return (
    <div className="account__card">
      <h2>📖 {t('progress.accountTitle')}</h2>
      <p>{t('progress.accountText')}</p>
      <ul className="cert-list">
        {list.map((b) => (
          <li key={b.token}>
            <Link to={l(`/carnet/${b.token}`)}>{b.title}</Link>{' '}
            <small>— {b.reference} · {t('progress.accountMeta', { n: b.entries.length, date: date(b.updatedAt) })}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Rappel des dates importantes : le client note des dates annuelles et reçoit un e-mail quelques jours avant
const REMINDER_IDEAS = [
  { emoji: '🎂', key: 'birthday' }, { emoji: '💍', key: 'wedding' }, { emoji: '💐', key: 'mothers' },
  { emoji: '👔', key: 'fathers' }, { emoji: '❤️', key: 'valentine', day: 14, month: 2 }, { emoji: '🎄', key: 'christmas', day: 25, month: 12 },
];
const EMPTY_REMINDER = { label: '', day: '', month: '', daysBefore: 14 };

function DateReminders() {
  const { t, lang } = useI18n();
  const [list, setList] = useState(null);
  const [max, setMax] = useState(20);
  const [form, setForm] = useState(EMPTY_REMINDER);
  const [editing, setEditing] = useState(null); // id de la date modifiée
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long' }).format(new Date(2026, i, 1)));
  const load = () => api.account.reminders().then((r) => { setList(r.data ?? []); setMax(r.max ?? 20); }, () => setList([])); // GET /api/auth/me/reminders
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const inDays = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);
  const when = (r) => `${r.day}${lang !== 'en' && r.day === 1 ? 'er' : ''} ${months[r.month - 1]}`;
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors({}); };
  const idea = (i) => { setForm((f) => ({ ...f, label: t(`dates.idea.${i.key}`), ...(i.day ? { day: String(i.day), month: String(i.month) } : {}) })); setErrors({}); };
  const reset = () => { setForm(EMPTY_REMINDER); setEditing(null); setErrors({}); };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!form.label.trim()) err.label = t('dates.errLabel');
    if (!form.month) err.month = t('dates.errMonth');
    if (!form.day) err.day = t('dates.errDay');
    setErrors(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      const body = { label: form.label.trim(), day: Number(form.day), month: Number(form.month), daysBefore: Number(form.daysBefore), lang };
      if (editing) await api.account.updateReminder(editing, body); else await api.account.addReminder(body);
      setNotice(editing ? t('dates.saved') : t('dates.added'));
      reset();
      load();
    } catch (error) {
      const v = fieldErrors(error);
      setErrors(Object.keys(v).length ? v : { label: error.message });
    }
    setBusy(false);
  };
  const remove = async (r) => {
    try { await api.account.removeReminder(r.id); setNotice(t('dates.removed')); load(); } catch (error) { setNotice(error.message); }
  };

  if (list === null) return <p role="status">{t('dates.loading')}</p>;
  return (
    <>
      <div className="account__card account__card--orders">
        <h2>📅 {t('dates.title')}</h2>
        <p>{t('dates.text')}</p>
        {notice && <p className="notice" role="status">{notice}</p>}
        {list.length === 0 && <p className="account__empty">{t('dates.empty')}</p>}
        {list.length > 0 && (
          <ul className="dates-list">
            {list.map((r) => {
              const n = inDays(r.next);
              return (
                <li key={r.id} className={editing === r.id ? 'is-editing' : ''}>
                  <span className="dates-list__day" aria-hidden="true"><strong>{r.day}</strong>{months[r.month - 1].slice(0, 4)}</span>
                  <span className="dates-list__body">
                    <strong>{r.label}</strong>
                    <small>{when(r)} · {n === 0 ? t('dates.today') : t('dates.inDays', { n })} · {t('dates.notified', { n: r.daysBefore })}</small>
                  </span>
                  <span className="dates-list__actions">
                    <button type="button" className="link-btn" onClick={() => { setEditing(r.id); setForm({ label: r.label, day: String(r.day), month: String(r.month), daysBefore: r.daysBefore }); setErrors({}); }}>{t('dates.edit')}</button>
                    <button type="button" className="link-btn" onClick={() => remove(r)}>{t('dates.remove')}</button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(list.length < max || editing) && (
        <div className="account__card">
          <h2>{editing ? t('dates.editTitle') : t('dates.addTitle')}</h2>
          {!editing && (
            <div className="dates-ideas" aria-label={t('dates.ideas')}>
              {REMINDER_IDEAS.map((i) => <button key={i.key} type="button" className="dates-idea" onClick={() => idea(i)}>{i.emoji} {t(`dates.idea.${i.key}`)}</button>)}
            </div>
          )}
          <form onSubmit={submit} noValidate className="dates-form">
            <FormField label={t('dates.label')} name="label" maxLength={60} value={form.label} onChange={set('label')} error={errors.label} placeholder={t('dates.labelPlaceholder')} />
            <div className="dates-form__row">
              <FormField as="select" label={t('dates.day')} name="day" value={form.day} onChange={set('day')} error={errors.day}>
                <option value="">—</option>
                {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </FormField>
              <FormField as="select" label={t('dates.month')} name="month" value={form.month} onChange={set('month')} error={errors.month}>
                <option value="">—</option>
                {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </FormField>
              <FormField as="select" label={t('dates.before')} name="daysBefore" value={form.daysBefore} onChange={set('daysBefore')} error={errors.daysBefore}>
                {[3, 7, 14, 21, 30].map((d) => <option key={d} value={d}>{t('dates.beforeOption', { n: d })}</option>)}
              </FormField>
            </div>
            <p className="note">{t('dates.hint')}</p>
            <div className="hero__actions">
              <Button type="submit" loading={busy}>{editing ? t('dates.save') : t('dates.add')}</Button>
              {editing && <Button variant="ghost" onClick={reset}>{t('account.cancel')}</Button>}
            </div>
          </form>
        </div>
      )}
    </>
  );
}
