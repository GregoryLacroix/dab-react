import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import GiftMessageCard from '../components/GiftMessageCard.jsx';
import VoiceRecorder from '../components/VoiceRecorder.jsx';
import { api, fieldErrors } from '../services/api.js';
import useSeo from '../services/seo.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Galet message, côté acheteur : /message/ecrire/{CMD-…}/{clé} (anglais : /en/message/write/…)
// Lien reçu dans l'e-mail de confirmation, sur la page « Merci » et dans « Mon compte ». Modifiable jusqu'à l'expédition.
export default function GiftMessageWrite() {
  const { ref, key } = useParams();
  const { t, lang, date, l } = useI18n();
  const { giftMessages: settings = {} } = useContent();
  const [data, setData] = useState(null);      // réponse de l'API
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({ fromName: '', toName: '', text: '' });
  const [voice, setVoice] = useState(null);    // nouveau vocal { blob, url, seconds }
  const [removeAudio, setRemoveAudio] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  useSeo({ title: t('gm.writeSeo'), path: `/message/ecrire/${ref}/${key}`, noindex: true });

  const apply = (res) => {
    setData(res);
    const m = res.message;
    setForm({ fromName: m?.fromName ?? res.defaultFromName ?? '', toName: m?.toName ?? '', text: m?.text ?? '' });
    setVoice(null);
    setRemoveAudio(false);
  };

  useEffect(() => {
    let alive = true;
    api.giftMessages.compose(ref, key).then((res) => { if (alive) apply(res); }, (e) => { if (alive) setLoadError(e); });
    return () => { alive = false; };
  }, [ref, key]);

  if (loadError) {
    return (
      <section className="section container empty">
        <h1>{t('gm.writeTitle')}</h1>
        <p className="notice notice--error" role="alert">{loadError.status === 404 ? t('gm.invalid') : t('gm.loadError')}</p>
        <Button to={l('/mon-compte')}>{t('account.title')}</Button>
      </section>
    );
  }
  if (!data) return <PageLoader />;

  const m = data.message;
  const open = data.state === 'open';
  const max = data.settings.maxText;
  // Vocal affiché : le nouveau, sinon celui déjà enregistré (réécoute par le lien signé, version = date de modification)
  const existing = m?.audio ? { url: api.giftMessages.composeAudioUrl(ref, key, m.updatedAt), seconds: m.audio.seconds } : null;
  const audioUrl = voice?.url ?? (existing && !removeAudio ? existing.url : null);
  const intro = (lang === 'en' ? settings.introEn : settings.intro) || t('gm.introDefault');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setNotice('');
    try {
      apply(await api.giftMessages.save(ref, key, {
        ...form, audio: voice?.blob, audioSeconds: voice?.seconds || undefined, removeAudio: !voice && removeAudio ? true : undefined,
      }));
      setNotice(t('gm.saved'));
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.keys(v).length ? v : { form: err.message });
    }
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    setErrors({});
    try {
      apply(await api.giftMessages.remove(ref, key));
      setNotice(t('gm.deleted'));
    } catch (err) { setErrors({ form: err.message }); }
    setConfirmDelete(false);
    setBusy(false);
  };

  return (
    <section className="section gm-write">
      <div className="container">
        <p className="gm-write__kicker">💌 {t('gm.ref', { ref: data.reference })}</p>
        <h1>{t('gm.writeTitle')}</h1>
        {data.items?.length > 0 && <p className="gm-write__items">{data.items.join(' · ')}</p>}

        {open && <p className="gm-write__intro">{intro}</p>}
        {data.state === 'locked' && <p className="notice">{m ? t('gm.locked') : t('gm.lockedNone')}</p>}
        {data.state === 'disabled' && <p className="notice">{t('gm.disabled')}</p>}
        {data.state === 'closed' && <p className="notice">{t('gm.closed')}</p>}
        {notice && <p className="notice gm-write__ok" role="status">{notice}</p>}

        <div className={`gm-write__grid${open ? '' : ' gm-write__grid--single'}`}>
          {open && (
            <form className="gm-write__form" onSubmit={save} noValidate>
              <FormField label={t('gm.toName')} placeholder={t('gm.toNamePh')} maxLength={60} value={form.toName} error={errors.toName}
                onChange={(e) => setForm({ ...form, toName: e.target.value })} />
              <FormField as="textarea" label={t('gm.text')} placeholder={t('gm.textPh')} rows={7} maxLength={max} value={form.text} error={errors.text}
                hint={t('gm.textCount', { n: form.text.length, max })} onChange={(e) => setForm({ ...form, text: e.target.value })} />

              {data.settings.voice && (
                <fieldset className="gm-write__voice">
                  <legend>{t('gm.voiceTitle')}</legend>
                  <p className="field__hint">{t('gm.voiceHint', { max: data.settings.maxSeconds })}</p>
                  <VoiceRecorder maxSeconds={data.settings.maxSeconds} value={voice} onChange={setVoice}
                    existing={existing} removeExisting={removeAudio} onRemoveExisting={setRemoveAudio} />
                  {errors.audio && <p className="field__error" role="alert">{errors.audio}</p>}
                </fieldset>
              )}

              <FormField label={t('gm.fromName')} hint={t('gm.fromNameHint')} maxLength={60} required value={form.fromName} error={errors.fromName}
                onChange={(e) => setForm({ ...form, fromName: e.target.value })} />

              {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
              {errors.message && <p className="notice notice--error" role="alert">{errors.message}</p>}
              <div className="gm-write__buttons">
                <Button type="submit" loading={busy}>{t('gm.save')}</Button>
                {m && !confirmDelete && <button type="button" className="link-btn" onClick={() => setConfirmDelete(true)}>{t('gm.delete')}</button>}
              </div>
              {confirmDelete && (
                <div className="gm-write__confirm" role="alertdialog" aria-label={t('gm.delete')}>
                  <p>{t('gm.deleteConfirm')}</p>
                  <Button variant="ghost" onClick={remove} loading={busy}>{t('gm.deleteYes')}</Button>
                  <button type="button" className="link-btn" onClick={() => setConfirmDelete(false)}>{t('gm.cancel')}</button>
                </div>
              )}
              <p className="gm-write__note">{t('gm.editable')}</p>
            </form>
          )}

          {(open || m) && (
            <div className="gm-write__preview">
              <p className="gm-write__previewTitle">{t('gm.preview')}</p>
              <GiftMessageCard preview fromName={form.fromName} toName={form.toName} text={form.text} audioUrl={audioUrl} />
              {m && !open && (
                <p className="gm-write__status">
                  {m.openedAt ? t('gm.opened', { date: date(m.openedAt) }) : t('gm.notOpened')}
                  {m.thanksCount > 0 && <> {t('gm.thanksCount', { count: m.thanksCount })}</>}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
