import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FormField from '../components/ui/FormField.jsx';
import Button from '../components/ui/Button.jsx';
import { api, fieldErrors } from '../services/api.js';
import useSeo from '../services/seo.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Renoncer au contrat ici » (articles L.221-21 et D.221-5 du Code de la consommation) : accessible sans compte.
// 1. le client remplit sa déclaration ; 2. il la vérifie et clique sur « Confirmer la rétractation » ; 3. accusé de réception (écran + e-mail).
export default function Withdrawal() {
  const { t, l, lang } = useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  useSeo({ title: t('wd.title'), description: t('wd.desc'), path: '/retractation' });
  const [first, ...rest] = (user?.name ?? '').trim().split(/\s+/);
  const [form, setForm] = useState({
    firstName: first ?? '', lastName: rest.join(' '), email: user?.email ?? '', orderRef: (params.get('commande') ?? '').toUpperCase(), items: '', message: '', website: '',
  });
  const [step, setStep] = useState('form'); // form -> review -> done
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const change = (e) => { setForm((f) => ({ ...f, [e.target.name]: e.target.value })); setErrors((x) => ({ ...x, [e.target.name]: undefined })); };

  const review = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.firstName.trim()) err.firstName = t('wd.errFirstName');
    if (!form.lastName.trim()) err.lastName = t('wd.errLastName');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) err.email = t('wd.errEmail');
    if (!form.orderRef.trim()) err.orderRef = t('wd.errOrder');
    setErrors(err);
    if (Object.keys(err).length === 0) { setStep('review'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      setDone(await api.withdrawals.send({ ...form, lang })); // POST /api/withdrawals
      setStep('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      const v = fieldErrors(e);
      if (Object.keys(v).length) { setErrors(v); setStep('form'); } else setError(e.message || t('wd.error'));
    }
    setBusy(false);
  };

  const rows = (d) => [
    [t('wd.name'), `${d.firstName} ${d.lastName}`],
    [t('wd.order'), d.orderRef],
    [t('wd.items'), d.items?.trim() || t('wd.wholeOrder')],
    [t('wd.message'), d.message?.trim() || '—'],
    [t('wd.ackTo'), d.email],
  ];
  const when = (iso) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso));

  return (
    <section className="section">
      <div className="container withdrawal">
        <h1>{t('wd.title')}</h1>

        {step === 'form' && (
          <>
            <p className="lead">{t('wd.intro')}</p>
            <p>{t('wd.exceptions')} <Link to={l('/conditions-generales-de-vente')}>{t('wd.terms')}</Link></p>
            <form onSubmit={review} noValidate className="withdrawal__form">
              <div className="withdrawal__row">
                <FormField label={t('wd.firstName')} name="firstName" autoComplete="given-name" maxLength={80} value={form.firstName} onChange={change} error={errors.firstName} required />
                <FormField label={t('wd.lastName')} name="lastName" autoComplete="family-name" maxLength={80} value={form.lastName} onChange={change} error={errors.lastName} required />
              </div>
              <FormField label={t('wd.orderRef')} name="orderRef" maxLength={40} value={form.orderRef} onChange={change} error={errors.orderRef} placeholder="CMD-1042" hint={t('wd.orderHint')} required />
              <FormField label={t('wd.email')} name="email" type="email" autoComplete="email" maxLength={180} value={form.email} onChange={change} error={errors.email} hint={t('wd.emailHint')} required />
              <FormField label={t('wd.itemsLabel')} name="items" as="textarea" rows={3} maxLength={1000} value={form.items} onChange={change} error={errors.items} hint={t('wd.itemsHint')} />
              <FormField label={t('wd.messageLabel')} name="message" as="textarea" rows={3} maxLength={1000} value={form.message} onChange={change} error={errors.message} />
              {/* piège à robots : invisible pour les visiteurs */}
              <div className="hp" aria-hidden="true">
                <label>{t('contact.honeypot')}<input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={change} /></label>
              </div>
              <div><Button type="submit">{t('wd.next')}</Button></div>
            </form>
          </>
        )}

        {step === 'review' && (
          <>
            <p className="lead">{t('wd.reviewIntro')}</p>
            <dl className="withdrawal__summary">{rows(form).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p>{t('wd.reviewText')}</p>
            {error && <p className="notice notice--error" role="alert">{error}</p>}
            <div className="hero__actions">
              <Button onClick={confirm} loading={busy}>{t('wd.confirm')}</Button>
              <Button variant="ghost" onClick={() => setStep('form')} disabled={busy}>{t('wd.edit')}</Button>
            </div>
          </>
        )}

        {step === 'done' && done && (
          <div role="status">
            <p className="withdrawal__ok">✅ {t('wd.doneTitle')}</p>
            <p>{t('wd.doneText', { date: when(done.submittedAt), email: done.email })}</p>
            <dl className="withdrawal__summary">
              <div><dt>{t('wd.number')}</dt><dd><strong>{done.reference}</strong></dd></div>
              {rows(done).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              <div><dt>{t('wd.sentAt')}</dt><dd>{when(done.submittedAt)}</dd></div>
            </dl>
            <p>{t('wd.next2')}</p>
            <Link className="btn btn--ghost" to={l('/')}>{t('wd.home')}</Link>
          </div>
        )}
      </div>
    </section>
  );
}
