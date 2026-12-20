import { Link } from 'react-router-dom';
import { LegalPage, useLegal } from './LegalKit.jsx';
import { useContent } from '../../store/store.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';

// Conditions générales de vente : sections numérotées automatiquement ; celles des services optionnels
// (galet mystère, parrainage, ateliers, fresques) n'apparaissent que si le service est activé dans le back-office.
export default function Terms() {
  const { t, l: path, money } = useI18n();
  const { l, val } = useLegal();
  const { contact, features = {}, referral = {} } = useContent();
  const mail = val(l.email || contact.email, 'email');
  const mediator = val(l.mediator, 'mediator');
  const company = val(l.company, 'company');
  const address = val(l.address, 'address');
  const account = (c) => <Link to={path('/mon-compte')}>{c}</Link>;

  const sections = [
    { id: 'seller', body: <p>{t('tc.seller.p', { company, status: val(l.status, 'status'), siret: val(l.siret, 'siret'), address, mail }, [(c) => <Link to={path('/mentions-legales')}>{c}</Link>])}</p> },
    { id: 'object', body: <p>{t('tc.object.p')}</p> },
    { id: 'products', body: <><p>{t('tc.products.p')}</p>{features.mystery && <p>{t('tc.products.mystery')}</p>}</> },
    { id: 'price', body: <p>{t('tc.price.p', { vat: val(l.vatNote, 'vat') })}</p> },
    { id: 'order', body: <p>{t('tc.order.p')}</p> },
    { id: 'payment', body: <p>{t('tc.payment.p')}</p> },
    { id: 'delivery', body: (
      <>
        <p>{t('tc.delivery.p1', { delay: val(l.deliveryDelay, 'delivery'), shipping: val(l.shippingTerms, 'shipping') })}</p>
        <p>{t('tc.delivery.p2')}</p>
        <p>{t('tc.delivery.p3')}</p>
        <p>{t('tc.delivery.p4', { mail }, [account])}</p>
      </>
    ) },
    { id: 'withdrawal', body: (
      <>
        <p>{t('tc.withdrawal.p1')}</p>
        <p>{t('tc.withdrawal.p2', { mail }, [(c) => <Link to={path('/retractation')}>{c}</Link>])}</p>
        <p>{t('tc.withdrawal.p3')}</p>
        <p>{t('tc.withdrawal.p4', {}, [(c) => <strong>{c}</strong>])}</p>
        <div className="legal__form">
          <p><strong>{t('tc.withdrawal.formTitle')}</strong></p>
          <p>{t('tc.withdrawal.form', { company, address, mail })}</p>
        </div>
      </>
    ) },
    { id: 'warranty', body: <><p>{t('tc.warranty.p1')}</p><p>{t('tc.warranty.p2', { mail })}</p></> },
    { id: 'complaints', body: <p>{t('tc.complaints.p', { mail, mediator })}</p> },
    { id: 'promo', body: <><p>{t('tc.promo.p1')}</p><p>{t('tc.promo.p2')}</p></> },
    features.referral && { id: 'referral', body: <p>{t('tc.referral.p', { percent: referral.percent ?? 10, min: money(referral.minOrder ?? 30), reward: money(referral.reward ?? 5) })}</p> },
    features.workshops !== false && { id: 'workshops', body: <p>{t('tc.workshops.p', {}, [account])}</p> },
    features.quotes !== false && { id: 'murals', body: <><p>{t('tc.murals.p1')}</p><p>{t('tc.murals.p2')}</p></> },
    { id: 'privacy', body: <p>{t('tc.privacy.p', {}, [(c) => <Link to={path('/politique-de-confidentialite')}>{c}</Link>])}</p> },
    { id: 'law', body: <p>{t('tc.law.p')}</p> },
  ].filter(Boolean);

  return (
    <LegalPage title={t('tc.title')} path="/conditions-generales-de-vente" description={t('tc.desc')}>
      {sections.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`tc-${s.id}`}>
          <h2 id={`tc-${s.id}`}>{i + 1}. {t(`tc.${s.id}.h`)}</h2>
          {s.body}
        </section>
      ))}
    </LegalPage>
  );
}
