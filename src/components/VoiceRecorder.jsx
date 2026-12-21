import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';

const MAX_BYTES = 6 * 1024 * 1024;
// Formats d'enregistrement par ordre de préférence (Chrome, Firefox : WebM/Opus ; Safari : MP4/AAC)
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
const pickType = () => (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported ? TYPES.find((x) => MediaRecorder.isTypeSupported(x)) ?? '' : '');
const canRecord = () => typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Durée d'un fichier choisi (métadonnées audio), en secondes arrondies ; 0 si inconnue
const durationOf = (url) => new Promise((resolve) => {
  const a = new Audio();
  a.preload = 'metadata';
  a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
  a.onerror = () => resolve(0);
  a.src = url;
});

/**
 * Message vocal : enregistrement au micro (arrêt automatique à maxSeconds) ou fichier audio.
 * value : { blob, url, seconds } (nouveau vocal) ou null ; existing : { url, seconds } (vocal déjà enregistré sur le site).
 * onChange(value|null) ; onRemoveExisting(true|false) : retirer le vocal déjà enregistré.
 */
export default function VoiceRecorder({ maxSeconds = 60, value, onChange, existing, removeExisting, onRemoveExisting }) {
  const { t } = useI18n();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const rec = useRef(null);
  const timer = useRef(null);
  const supported = canRecord();

  // Nettoyage : micro coupé et adresse temporaire libérée en quittant la page
  useEffect(() => () => { stopTracks(); window.clearInterval(timer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (value?.url) URL.revokeObjectURL(value.url); }, [value?.url]);

  function stopTracks() { rec.current?.stream?.getTracks().forEach((tr) => tr.stop()); }

  const start = async () => {
    setError('');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setError(t('gm.micDenied'));
      return;
    }
    const type = pickType();
    const recorder = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined);
    const chunks = [];
    const startedAt = Date.now();
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      window.clearInterval(timer.current);
      stream.getTracks().forEach((tr) => tr.stop());
      setRecording(false);
      const blob = new Blob(chunks, { type: (recorder.mimeType || type || 'audio/webm').split(';')[0] });
      const seconds = Math.min(maxSeconds, Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
      if (blob.size > 0) onChange({ blob, url: URL.createObjectURL(blob), seconds });
    };
    rec.current = { recorder, stream };
    recorder.start(1000);
    setRecording(true);
    setElapsed(0);
    timer.current = window.setInterval(() => {
      const s = (Date.now() - startedAt) / 1000;
      setElapsed(s);
      if (s >= maxSeconds && recorder.state === 'recording') recorder.stop(); // durée maximale atteinte
    }, 250);
  };

  const stop = () => { if (rec.current?.recorder.state === 'recording') rec.current.recorder.stop(); };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (file.size > MAX_BYTES) { setError(t('gm.fileTooBig')); return; }
    const url = URL.createObjectURL(file);
    onChange({ blob: file, url, seconds: await durationOf(url) });
  };

  const current = value ?? (existing && !removeExisting ? existing : null);

  return (
    <div className="voice">
      {recording ? (
        <div className="voice__rec" role="status">
          <span className="voice__dot" aria-hidden="true" />
          <span>{t('gm.recording', { time: clock(elapsed), max: clock(maxSeconds) })}</span>
          <span className="voice__bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (elapsed / maxSeconds) * 100)}%` }} /></span>
          <button type="button" className="btn btn--primary" onClick={stop}>■ {t('gm.stop')}</button>
        </div>
      ) : current ? (
        <div className="voice__ready">
          {/* key : recharge le lecteur quand le vocal change */}
          <audio key={current.url} controls preload="metadata" src={current.url} />
          <div className="voice__actions">
            {supported && <button type="button" className="btn btn--ghost" onClick={() => { onChange(null); start(); }}>● {t('gm.rerecord')}</button>}
            <button type="button" className="link-btn" onClick={() => { if (value) onChange(null); else onRemoveExisting(true); }}>{t('gm.removeVoice')}</button>
          </div>
        </div>
      ) : (
        <div className="voice__actions">
          {supported && <button type="button" className="btn btn--ghost voice__start" onClick={start}><span className="voice__dot" aria-hidden="true" /> {t('gm.record')}</button>}
          {removeExisting && <p className="voice__note">{t('gm.voiceRemoved')} <button type="button" className="link-btn" onClick={() => onRemoveExisting(false)}>{t('gm.undoRemove')}</button></p>}
        </div>
      )}
      {!recording && (
        <label className="voice__file">
          <span>{supported ? t('gm.fileFallback') : t('gm.micUnsupported')}</span>
          <input type="file" accept="audio/*" onChange={pickFile} />
        </label>
      )}
      {error && <p className="field__error" role="alert">{error}</p>}
    </div>
  );
}
