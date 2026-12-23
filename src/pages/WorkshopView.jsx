import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, fieldErrors } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useWhen } from './Workshops.jsx';

const MAX_SEATS = 10;

// Une session d'atelier : /ateliers/12 (anglais : /en/workshops/12) — détail, réservation (paiement Stripe) ou liste d'attente
export default function WorkshopView() {
  const { id } = useParams();
  const { t, l, money } = useI18n();
  const { user } = useAuth();
  const when = useWhen();
  const query = useQuery(() => api.workshops.get(id), [id]); // GET /api/workshops/{id}
  const w = query.data;
  useSeo({ title: w ? `${w.title} – ${t('ws.title')}` : t('ws.title'), description: w?.description?.slice(0, 160) ?? t('ws.seoDesc'), path: `/ateliers/${id}` });

  if (query.loading) return <PageLoader />;
  if (query.error || !w) {
    return <section className="section container empty"><h1>{t('ws.notFound')}</h1><Button to={l('/ateliers')}>{t('ws.back')}</Button></section>;
  }

  return (
    <section className="section">
      <div className="container">
        <p><Link to={l('/ateliers')}>← {t('ws.back')}</Link></p>
        <h1>{w.title}</h1>
        <div className="gift">
          <div>
            <dl className="workshop-facts">
              <dt>{t('ws.when')}</dt><dd>{when.date(w.startsAt)}, {when.time(w.startsAt)}–{when.time(w.endsAt)}</dd>
              <dt>{t('ws.where')}</dt><dd>{w.place.name}<br />{w.place.address}</dd>
              <dt>{t('ws.price')}</dt>
              <dd>{money(w.price)} {t('ws.perAdult')}{w.childPrice !== null && <><br />{money(w.childPrice)} {t('ws.perChild')}{w.childNote && ` (${w.childNote})`}</>}</dd>
              <dt>{t('ws.seats')}</dt><dd>{w.cancelled ? t('ws.cancelled') : w.seatsLeft === 0 ? t('ws.full') : t('ws.seatsLeft', { count: w.seatsLeft })}</dd>
            </dl>
            {w.description && w.description.split(/\n{2,}/).map((p, k) => <p key={k} className="workshop-desc">{p}</p>)}
            <p className="note">{t('ws.cancelPolicy')}</p>
          </div>
          <div className="gift__how">
            {w.cancelled || !w.bookable
              ? <p>{w.cancelled ? t('ws.cancelled') : t('ws.closed')}</p>
              : w.seatsLeft === 0
                ? <Waitlist w={w} user={user} />
                : <BookingForm key={user?.id ?? 'guest'} w={w} user={user} />}
          </div>
        </div>
      </div>
    </section>
  );
}

function BookingForm({ w, user }) {
  const { t, l, money } = useI18n();
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: '', adults: 1, children: 0 });
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const reset = (e) => { if (e.persisted) setRedirecting(false); }; // retour arrière depuis Stripe
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const seats = Number(form.adults) + Number(form.children);
  const maxSeats = Math.min(MAX_SEATS, w.seatsLeft);
  const total = Number(form.adults) * w.price + Number(form.children) * (w.childPrice ?? 0);

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = t('validation.name');
    if (!/\S+@\S+\.\S+/.test(form.email)) err.email = t('validation.email');
    if (seats < 1) err.adults = t('ws.errSeats');
    if (seats > maxSeats) err.adults = t('ws.errTooMany', { n: maxSeats });
    if (!accept) err.terms = t('gift.errTerms');
    setErrors(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      // POST /api/workshops/{id}/book -> { …commande, checkoutUrl } (redirection vers la page de paiement Stripe)
      const res = await api.workshops.book(w.id, {
        customer: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() },
        adults: Number(form.adults), children: Number(form.children), acceptTerms: true,
      });
      if (res.checkoutUrl) {
        setRedirecting(true);
        window.location.assign(res.checkoutUrl);
      } else {
        setErrors({ done: t('ws.bookedOffline', { email: form.email.trim() }) });
        setBusy(false);
      }
    } catch (error) {
      const v = fieldErrors(error, { 'customer.name': 'name', 'customer.email': 'email', 'customer.phone': 'phone', acceptTerms: 'terms', children: 'children' });
      setErrors(Object.keys(v).length ? v : { form: error.message });
      setBusy(false);
    }
  };

  if (errors.done) return <p className="notice" role="status">{errors.done}</p>;
  const options = (min) => Array.from({ length: maxSeats - min + 1 }, (_, n) => n + min).map((n) => <option key={n} value={n}>{n}</option>);

  return (
    <form className="gift__form" onSubmit={submit} noValidate>
      <h2>{t('ws.bookTitle')}</h2>
      <FormField as="select" label={t('ws.adults', { price: money(w.price) })} name="adults" value={form.adults} onChange={change} error={errors.adults}>{options(0)}</FormField>
      {w.childPrice !== null && (
        <FormField as="select" label={t('ws.children', { price: money(w.childPrice) })} name="children" value={form.children} onChange={change} error={errors.children}>{options(0)}</FormField>
      )}
      <FormField label={t('gift.yourName')} name="name" autoComplete="name" placeholder={t('field.namePlaceholder')} value={form.name} onChange={change} error={errors.name} />
      <FormField label={t('gift.yourEmail')} name="email" type="email" autoComplete="email" value={form.email} onChange={change} error={errors.email} />
      <FormField label={t('ws.phone')} name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={change} error={errors.phone} maxLength={30} />
      <label className="check">
        <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} aria-invalid={!!errors.terms} />
        <span>{t('gift.terms', {}, [(c) => <Link to={l('/conditions-generales-de-vente')}>{c}</Link>])}</span>
      </label>
      {errors.terms && <p className="field__error" role="alert">{errors.terms}</p>}
      {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
      <div><Button type="submit" loading={busy || redirecting} disabled={seats < 1}>
        {redirecting ? t('gift.redirecting') : t('ws.pay', { amount: money(total) })}
      </Button></div>
    </form>
  );
}

function Waitlist({ w, user }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', seats: 1 });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.workshops.waitlist(w.id, { name: form.name.trim(), email: form.email.trim(), seats: Number(form.seats) }); // POST /api/workshops/{id}/waitlist
      setDone(true);
    } catch (error) {
      const v = fieldErrors(error);
      setErrors(Object.keys(v).length ? v : { form: error.message });
    }
    setBusy(false);
  };

  if (done) return <p className="notice" role="status">{t('ws.waitlistDone', { email: form.email.trim() })}</p>;
  return (
    <form className="gift__form" onSubmit={submit} noValidate>
      <h2>{t('ws.waitlistTitle')}</h2>
      <p>{t('ws.waitlistText')}</p>
      <FormField label={t('gift.yourName')} name="name" autoComplete="name" placeholder={t('field.namePlaceholder')} value={form.name} onChange={change} error={errors.name} />
      <FormField label={t('gift.yourEmail')} name="email" type="email" autoComplete="email" value={form.email} onChange={change} error={errors.email} />
      <FormField as="select" label={t('ws.seatsWanted')} name="seats" value={form.seats} onChange={change} error={errors.seats}>
        {Array.from({ length: MAX_SEATS }, (_, n) => n + 1).map((n) => <option key={n} value={n}>{n}</option>)}
      </FormField>
      {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
      <div><Button type="submit" loading={busy}>{t('ws.waitlistCta')}</Button></div>
    </form>
  );
}
