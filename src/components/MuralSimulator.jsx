import { useEffect, useRef, useState } from 'react';
import Button from './ui/Button.jsx';
import { apiBase } from '../services/api.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Simulation de fresque (page Devis) : la photo du mur reste dans le navigateur ; le client y place un motif
// (glisser pour déplacer, curseurs pour la taille, l'inclinaison et la transparence), puis joint l'image composée à sa demande.
const OUT_MAX = 1600; // largeur maximale de l'image jointe

function loadImage(src, cors) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export default function MuralSimulator({ photos, value, onChange }) {
  const { muralSimulator: cfg } = useContent();
  const { t, lang } = useI18n();
  const motifs = cfg?.motifs ?? [];
  const canvas = useRef(null);
  const drag = useRef(null);
  const [wallFile, setWallFile] = useState(null);
  const [wall, setWall] = useState(null);
  const [motifIndex, setMotifIndex] = useState(null);
  const [motif, setMotif] = useState(null);
  const [pos, setPos] = useState({ x: 0.5, y: 0.45, size: 0.45, rotate: 0, opacity: 1 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  // Photo du mur : la première photo jointe au formulaire, ou une autre choisie ici
  const source = wallFile ?? photos[0] ?? null;
  useEffect(() => {
    if (!source) { setWall(null); return undefined; }
    const url = URL.createObjectURL(source);
    loadImage(url).then(setWall, () => setError(t('sim.errWall')));
    return () => URL.revokeObjectURL(url);
  }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (motifIndex === null) { setMotif(null); return; }
    setError('');
    loadImage(`${apiBase}/api/mural-motifs/${motifIndex}`, true).then(setMotif, () => setError(t('sim.errMotif'))); // GET /api/mural-motifs/{i}
  }, [motifIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dessin : le mur à la taille de l'écran, le motif centré sur (x, y), largeur = size × largeur du mur
  const draw = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(wall, 0, 0, w, h);
    if (!motif) return;
    const mw = pos.size * w;
    const mh = mw * (motif.naturalHeight / motif.naturalWidth);
    ctx.save();
    ctx.globalAlpha = pos.opacity;
    ctx.translate(pos.x * w, pos.y * h);
    ctx.rotate((pos.rotate * Math.PI) / 180);
    ctx.drawImage(motif, -mw / 2, -mh / 2, mw, mh);
    ctx.restore();
  };
  useEffect(() => {
    const c = canvas.current;
    if (!c || !wall) return;
    const w = c.clientWidth;
    const h = Math.round(w * (wall.naturalHeight / wall.naturalWidth));
    const dpr = window.devicePixelRatio || 1;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.height = `${h}px`;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, w, h);
  }); // à chaque rendu : léger, et suit le redimensionnement

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const down = (e) => { if (!motif) return; canvas.current.setPointerCapture(e.pointerId); const p = point(e); drag.current = { dx: pos.x - p.x, dy: pos.y - p.y }; };
  const move = (e) => {
    if (!drag.current) return;
    const p = point(e);
    setPos((s) => ({ ...s, x: Math.min(1, Math.max(0, p.x + drag.current.dx)), y: Math.min(1, Math.max(0, p.y + drag.current.dy)) }));
  };
  const up = () => { drag.current = null; };
  const nudge = (e) => { // clavier : flèches pour déplacer le motif
    const step = e.shiftKey ? 0.05 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d || !motif) return;
    e.preventDefault();
    setPos((s) => ({ ...s, x: Math.min(1, Math.max(0, s.x + d[0])), y: Math.min(1, Math.max(0, s.y + d[1])) }));
  };

  const attach = async () => {
    setBusy(true);
    setError('');
    try {
      const w = Math.min(OUT_MAX, wall.naturalWidth);
      const h = Math.round(w * (wall.naturalHeight / wall.naturalWidth));
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      draw(out.getContext('2d'), w, h);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.86));
      if (!blob) throw new Error('export');
      onChange(new File([blob], 'simulation-fresque.jpg', { type: 'image/jpeg' }));
    } catch {
      setError(t('sim.errExport'));
    }
    setBusy(false);
  };
  const slider = (k, min, max, step, label, fmt) => (
    <label className="sim__slider">
      <span>{label} <small>{fmt(pos[k])}</small></span>
      <input type="range" min={min} max={max} step={step} value={pos[k]} onChange={(e) => setPos((s) => ({ ...s, [k]: Number(e.target.value) }))} disabled={!motif} />
    </label>
  );

  if (!motifs.length) return null;
  if (!open) {
    return (
      <div className="sim sim--closed">
        <p><strong>🖼️ {t('sim.title')}</strong> {(lang === 'en' && cfg.introEn) || cfg.intro}</p>
        {value
          ? <p className="sim__attached">✅ {t('sim.attached')} <button type="button" className="link-btn" onClick={() => setOpen(true)}>{t('sim.edit')}</button> · <button type="button" className="link-btn" onClick={() => onChange(null)}>{t('cart.remove')}</button></p>
          : <Button variant="ghost" onClick={() => setOpen(true)}>{t('sim.open')}</Button>}
      </div>
    );
  }
  return (
    <div className="sim">
      <p><strong>🖼️ {t('sim.title')}</strong> {(lang === 'en' && cfg.introEn) || cfg.intro}</p>
      <label className="sim__wall">
        <span>{photos.length ? t('sim.wallOther') : t('sim.wall')}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && setWallFile(e.target.files[0])} />
      </label>
      {wall && (
        <>
          <p className="sim__label">{t('sim.choose')}</p>
          <div className="sim__motifs" role="radiogroup" aria-label={t('sim.choose')}>
            {motifs.map((m, i) => (
              <button key={m.src} type="button" role="radio" aria-checked={motifIndex === i} className={`sim__motif${motifIndex === i ? ' is-selected' : ''}`} onClick={() => setMotifIndex(i)}>
                <img src={m.src} alt="" loading="lazy" /><span>{(lang === 'en' && m.labelEn) || m.label || t('sim.motifN', { n: i + 1 })}</span>
              </button>
            ))}
          </div>
          <canvas ref={canvas} className={`sim__canvas${motif ? ' is-draggable' : ''}`} tabIndex={motif ? 0 : -1} aria-label={t('sim.canvasLabel')}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={nudge} />
          {motif && <p className="note">{t('sim.howto')}</p>}
          <div className="sim__sliders">
            {slider('size', 0.1, 1.2, 0.01, t('sim.size'), (v) => `${Math.round(v * 100)} %`)}
            {slider('rotate', -30, 30, 1, t('sim.rotate'), (v) => `${v}°`)}
            {slider('opacity', 0.4, 1, 0.05, t('sim.opacity'), (v) => `${Math.round(v * 100)} %`)}
          </div>
          <div className="hero__actions">
            <Button onClick={async () => { await attach(); setOpen(false); }} loading={busy} disabled={!motif}>{t('sim.attach')}</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('sim.close')}</Button>
          </div>
        </>
      )}
      {!wall && <p className="note">{t('sim.needWall')}</p>}
      {error && <p className="field__error" role="alert">{error}</p>}
      <p className="note">{t('sim.privacy')}</p>
    </div>
  );
}
