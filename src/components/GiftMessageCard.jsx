import { useEffect, useState } from 'react';
import '@fontsource/great-vibes/400.css'; // écriture manuscrite (police hébergée sur le site)
import { useI18n } from '../i18n/I18nProvider.jsx';

/**
 * La lettre du galet message : « Pour Léo, », le texte, le vocal et la signature.
 * Sert à la page du destinataire et à l'aperçu de l'acheteur pendant qu'il écrit.
 */
export default function GiftMessageCard({ fromName, toName, text, audioUrl, createdAt, preview = false }) {
  const { t, date } = useI18n();
  const [audioError, setAudioError] = useState(false);
  useEffect(() => setAudioError(false), [audioUrl]);
  const from = fromName?.trim() || '…';

  return (
    <article className={`gm-letter${preview ? ' gm-letter--preview' : ''}`}>
      {toName?.trim() && <p className="gm-letter__dear">{t('gm.dear', { to: toName.trim() })}</p>}
      {text?.trim() && <p className="gm-letter__text">{text.trim()}</p>}
      {audioUrl && (
        <div className="gm-letter__audio">
          <p className="gm-letter__listen"><span aria-hidden="true">🎙️</span> {t('gm.listen', { from })}</p>
          {audioError
            ? <p className="notice">{t('gm.audioError')}</p>
            : <audio key={audioUrl} controls preload="metadata" src={audioUrl} onError={() => setAudioError(true)} />}
        </div>
      )}
      <p className="gm-letter__sign">{t('gm.signed', { from })}</p>
      {createdAt && <p className="gm-letter__date">{t('gm.writtenOn', { date: date(createdAt) })}</p>}
    </article>
  );
}
