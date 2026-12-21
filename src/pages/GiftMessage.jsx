import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import GiftMessageCard from '../components/GiftMessageCard.jsx';
import { api, fieldErrors } from '../services/api.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Galet message, côté destinataire : /message/{token} (QR code de la carte glissée dans le colis)
// Une enveloppe fermée, que l'on ouvre pour découvrir le message (écrit et/ou vocal), puis « Dire merci ».
export default function GiftMessage() {
  const { token } = useParams();
  const { t, l } = useI18n();
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [opened, setOpened] = useState(false);
  const letter = useRef(null);
  useSeo({ title: t('gm.seo'), path: `/message/${token}`, noindex: true });

  useEffect(() => {
    let alive = true;
    api.giftMessages.get(token).then((r) => { if (alive) setMsg(r); }, (e) => { if (alive) setError(e); });
    return () => { alive = false; };
  }, [token]);

  // Une fois l'enveloppe ouverte, la lettre reçoit le focus (lecteurs d'écran) après l'animation
  useEffect(() => {
    if (!opened) return undefined;
    const id = window.setTimeout(() => letter.current?.focus({ preventScroll: true }), 700);
    return () => window.clearTimeout(id);
  }, [opened]);

  if (error) {
    return (
      <section className="section container empty">
        <h1>{error.status === 404 ? t('gm.goneTitle') : t('gm.seo')}</h1>
        <p>{error.status === 404 ? t('gm.goneText') : t('gm.loadError')}</p>
        <Button to={l('/produits')}>{t('gm.shop')}</Button>
      </section>
    );
  }
  if (!msg) return <PageLoader />;

  const from = msg.fromName;
  return (
    <section className={`section gm-page${opened ? ' is-open' : ''}`}>
      <div className="container">
        <h1 className="gm-page__title">{msg.toName ? t('gm.waitingTo', { to: msg.toName, from }) : t('gm.waiting', { from })}</h1>

        <div className="gm-envelope" aria-hidden={opened || undefined}>
          <div className="gm-envelope__back" />
          <div className="gm-envelope__flap" />
          <div className="gm-envelope__front" />
          <span className="gm-envelope__seal">♥</span>
          <span className="sr-only">{t('gm.envelope')}</span>
        </div>
        {!opened && <div className="gm-page__open"><Button onClick={() => setOpened(true)}>{t('gm.open')}</Button></div>}

        {opened && (
          <div className="gm-page__letter" ref={letter} tabIndex={-1}>
            <GiftMessageCard fromName={from} toName={msg.toName} text={msg.text} createdAt={msg.createdAt}
              audioUrl={msg.audio ? api.giftMessages.audioUrl(token) : null} />
            {msg.canThank && <Thanks token={token} from={from} />}
            <p className="gm-page__foot">{t('gm.foot')} <Link to={l('/produits')}>{t('gm.shop')}</Link></p>
          </div>
        )}
      </div>
    </section>
  );
}

// « Dire merci » : un petit mot envoyé par e-mail à l'expéditeur (rien n'est conservé sur le site)
function Thanks({ token, from }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ text: '', name: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) return <p className="notice gm-thanks__sent" role="status">{t('gm.thanksSent', { from })}</p>;
  if (!open) return <div className="gm-thanks"><Button variant="ghost" onClick={() => setOpen(true)}>💛 {t('gm.thanksTitle', { from })}</Button></div>;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api.giftMessages.thank(token, form);
      setSent(true);
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.keys(v).length ? v : { form: err.message });
    }
    setBusy(false);
  };

  return (
    <form className="gm-thanks gm-thanks--form" onSubmit={submit} noValidate>
      <h2>{t('gm.thanksTitle', { from })}</h2>
      <FormField as="textarea" rows={4} maxLength={500} label={t('gm.thanksText')} placeholder={t('gm.thanksPh')} value={form.text} error={errors.text}
        onChange={(e) => setForm({ ...form, text: e.target.value })} />
      <FormField label={t('gm.thanksName')} maxLength={60} value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
      <p className="field__hint">{t('gm.thanksPrivacy', { from })}</p>
      <Button type="submit" loading={busy}>{t('gm.thanksSend')}</Button>
    </form>
  );
}
