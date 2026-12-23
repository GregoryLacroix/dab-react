import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { cover, useContent } from '../store/store.js';
import { vacationDate, vacationState } from '../services/vacation.js';
import ProductImage from '../components/ui/ProductImage.jsx';
import { api, fieldErrors } from '../services/api.js';
import { maxQty } from '../services/stock.js';
import { customSummary } from '../services/custom.js';
import useSeo from '../services/seo.js';
import { bundleFor } from '../services/bundle.js';
import { forgetReferral, storedReferral } from '../services/referral.js';
import RelayPicker from '../components/RelayPicker.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

export default function Cart() {
  const { t, l, loc, money, lang } = useI18n();
  const { items, total, setQty, remove, clear } = useCart();
  const { user } = useAuth();
  const content = useContent();
  const { legal, giftWrap: giftCfg, bundles, mystery } = content;
  const vacation = vacationState(content); // mode vacances : délai annoncé, ou panier en pause
  const [accept, setAccept] = useState(false);
  const [giftOn, setGiftOn] = useState(false);      // emballage cadeau (option payante)
  const [giftMessage, setGiftMessage] = useState('');
  const [remind, setRemind] = useState(false); // accord facultatif (jamais coché d'office) pour UN rappel si la commande n'est pas finalisée
  useSeo({ title: t('cart.seoTitle'), path: '/panier', noindex: true });
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [redirecting, setRedirecting] = useState(false);
  const [params] = useSearchParams();
  // Codes promo / carte cadeau : le serveur calcule la remise (POST /api/codes/check), le navigateur ne fait que l'afficher
  const [codes, setCodes] = useState([]);
  const [promo, setPromo] = useState(null);       // { promo, gift, discount }
  // Venu par un lien de parrainage : le code est proposé (le client clique sur « Appliquer »)
  const referralCode = storedReferral();
  const [codeInput, setCodeInput] = useState(() => referralCode ?? '');
  const [codeError, setCodeError] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  // Frais de port : pays choisi, tarif calculé par le serveur (poids du colis + zone)
  const [zones, setZones] = useState(null);       // null = pas encore chargé ; { enabled, zones }
  const [country, setCountry] = useState('FR');
  const [quote, setQuote] = useState(null);       // { enabled, methods: [{ id, shipping, zone, freeFrom }] }
  const [method, setMethod] = useState('colissimo'); // mode de livraison choisi : colissimo, relay, letter
  const [relay, setRelay] = useState(null);       // point relais choisi sur la carte Mondial Relay
  const [shipError, setShipError] = useState('');
  const cancelled = params.get('cancelled') === '1'; // retour du bouton « Retour » de la page Stripe

  // Retour arrière depuis Stripe : le navigateur peut restaurer cette page telle quelle, bouton encore en chargement
  useEffect(() => {
    const reset = (e) => { if (e.persisted) setRedirecting(false); };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  // Le panier change (quantité, retrait) : on recalcule la remise ; si le code ne s'applique plus, on le retire
  useEffect(() => {
    if (codes.length === 0 || items.length === 0) return undefined;
    let stop = false;
    api.codes.check({ codes, items, email: form.email }).then(
      (res) => { if (!stop) setPromo(res); },
      (err) => { if (!stop) { setCodes([]); setPromo(null); setCodeError(fieldErrors(err).code ?? err.message); } },
    );
    return () => { stop = true; };
  }, [total]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyCode = async () => {
    const code = codeInput.trim();
    if (!code) return;
    setCodeBusy(true);
    setCodeError('');
    try {
      const next = [...codes, code];
      const res = await api.codes.check({ codes: next, items, email: form.email });
      setCodes(next);
      setPromo(res);
      setCodeInput('');
    } catch (err) {
      setCodeError(fieldErrors(err).code ?? err.message);
    } finally {
      setCodeBusy(false);
    }
  };
  const removeCode = (code) => {
    const next = codes.filter((c) => c.replace(/\s+/g, '').toUpperCase() !== code);
    setCodes(next);
    if (next.length === 0) setPromo(null);
    else api.codes.check({ codes: next, items, email: form.email }).then(setPromo, () => { setCodes([]); setPromo(null); });
  };
  useEffect(() => { api.shipping.info().then(setZones, () => setZones({ enabled: false, zones: [] })); }, []);
  const countryCodes = zones?.enabled ? (zones.countries ?? zones.zones.flatMap((z) => z.countries)) : [];
  useEffect(() => { setRelay(null); }, [country]); // autre pays : autre point relais
  useEffect(() => { if (countryCodes.length && !countryCodes.includes(country)) setCountry(countryCodes[0]); }, [zones]); // eslint-disable-line react-hooks/exhaustive-deps
  const codesKey = codes.join('|');
  useEffect(() => {
    if (!zones?.enabled || items.length === 0 || !countryCodes.includes(country)) { setQuote(null); return undefined; }
    let stop = false;
    const timer = setTimeout(() => {
      api.shipping.quote({ country, items, codes }).then(
        (r) => { if (!stop) { setQuote(r); setShipError(''); } },
        (err) => { if (!stop) { setQuote(null); setShipError(fieldErrors(err).country ?? err.message); } },
      );
    }, 250);
    return () => { stop = true; clearTimeout(timer); };
  }, [zones, country, total, codesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = (() => { try { return new Intl.DisplayNames([lang], { type: 'region' }); } catch { return null; } })();
  // Remise « lot » : affichée tout de suite ; quand des codes sont saisis, le total remisé vient de l'API (qui l'inclut)
  const bundle = bundleFor(bundles, items.reduce((n, i) => n + i.qty, 0), total);
  const bundleAmount = promo?.bundle ? promo.bundle.amount : bundle.amount;
  const bundlePercent = promo?.bundle ? promo.bundle.percent : bundle.percent;
  const discount = promo ? promo.discount : bundle.amount;
  // Modes possibles pour ce pays et ce colis (prix calculés par le serveur) ; le mode choisi, ou à défaut le premier
  const methods = (quote?.methods ?? []).map((m) => ({ ...m, ...(zones?.methods ?? []).find((x) => x.id === m.id) }));
  const ship = methods.find((m) => m.id === method) ?? methods[0] ?? null;
  const shipMethod = ship?.id ?? null;
  const shipping = ship ? ship.shipping : 0;
  const giftEnabled = !!giftCfg?.enabled;
  const giftPrice = giftEnabled && giftOn ? Number(giftCfg.price) || 0 : 0;
  const net = Math.max(0, Math.round((total - discount + shipping + giftPrice) * 100) / 100);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const order = async () => {
    const err = {};
    if (!form.name.trim()) err.name = t('validation.name');
    if (!/\S+@\S+\.\S+/.test(form.email)) err.email = t('validation.email');
    if (!accept) err.terms = t('cart.errTerms');
    if (shipMethod === 'relay' && !relay) err.relayPoint = t('relay.required');
    setErrors(err);
    if (Object.keys(err).length) return;

    setBusy(true);
    try {
      // POST /api/orders : le serveur recalcule les prix et le total, et renvoie l'adresse de la page de paiement Stripe
      const res = await api.orders.create({ customer: { name: form.name.trim(), email: form.email.trim() }, items, acceptTerms: true, reminderConsent: remind, giftWrap: giftEnabled && giftOn, giftMessage: giftEnabled && giftOn ? giftMessage.trim() : '', codes, country: zones?.enabled ? country : undefined,
        shippingMethod: zones?.enabled ? shipMethod ?? undefined : undefined, relayPoint: shipMethod === 'relay' ? relay : undefined });
      if (res.checkoutUrl) {
        // Le panier reste intact : il ne sera vidé qu'une fois le paiement confirmé (page /commande)
        setRedirecting(true);
        window.location.assign(res.checkoutUrl);
        return;
      }
      // Paiement en ligne désactivé côté API : commande simplement enregistrée
      setPlaced(res);
      if (referralCode && codes.some((c) => c.toUpperCase() === referralCode)) forgetReferral(); // code de parrainage utilisé
      clear();
    } catch (error) {
      const v = fieldErrors(error, { 'customer.name': 'name', 'customer.email': 'email', acceptTerms: 'terms' });
      if (v.code) setCodeError(v.code);
      const itemMessage = Object.entries(v).find(([key]) => key.startsWith('items'))?.[1];
      setErrors({ name: v.name, email: v.email, terms: v.terms, giftMessage: v.giftMessage, relayPoint: v.relayPoint,
        form: itemMessage ?? v.vacation ?? v.giftWrap ?? v.shippingMethod ?? v.country ?? (v.name || v.email || v.code || v.giftMessage || v.relayPoint ? undefined : error.message) });
    } finally {
      setBusy(false);
    }
  };

  if (placed) {
    return (
      <section className="section container empty">
        <h1>{t('cart.thanksTitle')}</h1>
        <p>{t('cart.thanksText', { id: placed.id, total: money(placed.total), email: placed.customer.email })}</p>
        <Button to={l('/produits')}>{t('cart.continue')}</Button>
      </section>
    );
  }
  if (items.length === 0) {
    return (
      <section className="section container empty">
        <h1>{t('cart.emptyTitle')}</h1>
        <p>{t('cart.emptyText')}</p>
        <Button to={l('/produits')}>{t('cart.seeShop')}</Button>
      </section>
    );
  }
  return (
    <section className="section">
      <div className="container">
        <h1>{t('cart.title')}</h1>
        {cancelled && <p className="notice" role="status">{t('cart.cancelled')}</p>}
        <ul className="cart">
          {items.map((item) => {
            const i = loc(item); // nom traduit si l'API le fournit (le panier garde le produit d'origine)
            const img = cover(i);
            const href = l(`/produits/${i.id}`); // photo et nom mènent à la fiche du galet
            return (
              <li key={item.key ?? i.id} className="cart__row">
                <Link to={href} className="cart__thumb" tabIndex={-1} aria-hidden="true"><ProductImage tone={img.tone} src={img.src} label="" sizes="80px" /></Link>
                <span className="cart__name"><Link to={href}>{i.name}</Link>{item.custom && <small className="cart__custom">{customSummary(item, t, lang, mystery?.themes)}</small>}</span>
                <input type="number" min="1" max={maxQty(i)} value={i.qty} aria-label={t('cart.qtyOf', { name: i.name })}
                  onChange={(e) => setQty(item.key, Number(e.target.value))} />
                <span className="price">{money(i.qty * i.price)}</span>
                <button className="link-btn" onClick={() => remove(item.key)}>{t('cart.remove')}</button>
              </li>
            );
          })}
        </ul>
        {bundlePercent > 0 && <p className="cart__applied cart__bundle">{t('bundle.applied', { percent: bundlePercent })} : <strong>− {money(bundleAmount)}</strong></p>}
        {bundle.next && <p className="note cart__bundle-hint">{t('bundle.hint', { n: bundle.missing, percent: bundle.next.percent })}</p>}
        <div className="cart__promo">
          <label htmlFor="promo-code">{t('promo.label')}</label>
          <div className="cart__promo-row">
            <input id="promo-code" value={codeInput} maxLength={40} placeholder={t('promo.placeholder')} autoComplete="off" aria-invalid={!!codeError}
              onChange={(e) => setCodeInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } }} />
            <Button variant="ghost" onClick={applyCode} loading={codeBusy}>{t('promo.apply')}</Button>
          </div>
          {codeError && <p className="field__error" role="alert">{codeError}</p>}
          {referralCode && codes.length === 0 && codeInput === referralCode && <p className="note">{t('referral.cartHint')}</p>}
          {promo?.promo && (
            <p className="cart__applied">{t('promo.promoLine', { code: promo.promo.code })} : <strong>− {money(promo.promo.amount)}</strong>{' '}
              <button type="button" className="link-btn" onClick={() => removeCode(promo.promo.code)}>{t('promo.remove')}</button></p>
          )}
          {promo?.gift && (
            <p className="cart__applied">{t('promo.giftLine', { code: promo.gift.code })} : <strong>− {money(promo.gift.amount)}</strong>{' '}
              <small>({t('promo.giftBalance', { balance: money(promo.gift.balance) })})</small>{' '}
              <button type="button" className="link-btn" onClick={() => removeCode(promo.gift.code)}>{t('promo.remove')}</button></p>
          )}
        </div>
        {zones?.enabled && (
          <div className="cart__ship">
            <label htmlFor="ship-country">{t('ship.country')}</label>
            <select id="ship-country" value={country} onChange={(e) => setCountry(e.target.value)}>
              {countryCodes.map((c) => <option key={c} value={c}>{names?.of(c) ?? c}</option>)}
            </select>
            {shipError && <p className="field__error" role="alert">{shipError}</p>}
            {methods.length > 0 && (
              <fieldset className="ship-methods">
                <legend>{t('ship.method')}</legend>
                {methods.map((m) => (
                  <label key={m.id} className={`ship-method${m.id === shipMethod ? ' is-selected' : ''}`}>
                    <input type="radio" name="ship-method" value={m.id} checked={m.id === shipMethod} onChange={() => setMethod(m.id)} />
                    <span className="ship-method__text">
                      <strong>{(lang === 'en' && m.labelEn) || m.label || m.id}</strong>
                      {((lang === 'en' && m.delayEn) || m.delay) && <small>{(lang === 'en' && m.delayEn) || m.delay}</small>}
                    </span>
                    <span className="ship-method__price">{m.shipping > 0 ? money(m.shipping) : t('ship.free')}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {shipMethod === 'relay' && (
              <RelayPicker brand={zones?.relayBrand} country={country} value={relay} onChange={(p) => { setRelay(p); setErrors((e) => ({ ...e, relayPoint: undefined })); }}
                error={errors.relayPoint} />
            )}
            {ship && ship.shipping > 0 && ship.freeFrom != null && total - discount < ship.freeFrom && (
              <p className="note">{t('ship.freeFrom', { amount: money(ship.freeFrom) })}</p>
            )}
          </div>
        )}
        {giftEnabled && (
          <div className="cart__gift">
            <label className="check">
              <input type="checkbox" checked={giftOn} onChange={(e) => setGiftOn(e.target.checked)} />
              <span>{t('wrap.label', { price: Number(giftCfg.price) > 0 ? `+ ${money(Number(giftCfg.price))}` : t('wrap.free') })}</span>
            </label>
            {giftOn && (
              <FormField as="textarea" label={t('wrap.message')} rows={3} maxLength={300} value={giftMessage} placeholder={t('wrap.placeholder')}
                onChange={(e) => setGiftMessage(e.target.value)} error={errors.giftMessage} />
            )}
          </div>
        )}
        <div className="cart__checkout">
          <FormField label={t('field.name')} name="name" autoComplete="name" placeholder={t('field.namePlaceholder')} value={form.name} onChange={change} error={errors.name} />
          <FormField label={t('field.email')} name="email" type="email" autoComplete="email" value={form.email} onChange={change} error={errors.email} />
        </div>
        <p className="note">{t('cart.privacyNote', { vat: legal?.vatNote }, [(c) => <Link to={l('/politique-de-confidentialite')}>{c}</Link>])}</p>
        <div className="cart__terms">
          <label className="check">
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} aria-invalid={!!errors.terms} />
            <span>{t('cart.terms', {}, [(c) => <Link to={l('/conditions-generales-de-vente')}>{c}</Link>])}</span>
          </label>
          {errors.terms && <p className="field__error" role="alert">{errors.terms}</p>}
          <label className="check">
            <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
            <span>{t('cart.remind')}</span>
          </label>
        </div>
        {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
        {vacation.state === 'closed' && (
          <p className="notice notice--vacation" role="status">🏖️ {t(vacation.pause ? 'vacation.cartPause' : 'vacation.cartDelay', { from: vacationDate(vacation.from, lang), to: vacationDate(vacation.to, lang), reopens: vacationDate(vacation.reopens, lang) })}</p>
        )}
        <div className="cart__summary">
          {giftPrice > 0 && <p className="note">{t('wrap.line')} : {money(giftPrice)}</p>}
          {(discount > 0 || shipping > 0) && <p className="note">{t('promo.subtotal')} {money(total)}{discount > 0 && !zones?.enabled ? ` · ${t('promo.shippingNote')}` : ''}</p>}
          <p>{t('cart.total')} <strong>{money(net)}</strong></p>
          <div className="hero__actions">
            <Button variant="ghost" onClick={clear}>{t('cart.clear')}</Button>
            <Button onClick={order} loading={busy || redirecting} disabled={vacation.pause}>{redirecting ? t('cart.redirecting') : busy ? t('sending') : t('cart.order')}</Button>
          </div>
        </div>
        <p className="note">{t('cart.paymentNote')}</p>
      </div>
    </section>
  );
}
