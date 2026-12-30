import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { coloringPng, coloringSpec, coloringSvg, PRESETS, SIZE, SWATCHES, targets } from '../services/coloring.js';
import useSeo from '../services/seo.js';
import { useContent } from '../store/store.js';
import { NotFoundView } from '../components/ui/ErrorPages.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { saveBlob, wallpaperPng } from '../services/wallpaper.js';

// Coloriage mandala (/coloriage, option « coloring ») : le visiteur choisit un motif et le colorie au doigt ou à la souris.
// Un clic remplit une zone ; en mode symétrie, toutes les zones du même anneau. Annuler, gomme, couleur libre,
// image PNG, impression (en couleur ou vierge, à colorier aux crayons). Les couleurs sont gardées dans le navigateur.
export default function ColoringPage() {
  const { features } = useContent();
  return features?.coloring === false ? <NotFoundView /> : <Coloring />;
}

const STORE = 'dab-coloring';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const save = (data) => { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch { /* stockage indisponible : on colorie sans mémoire */ } };

// « fleur » (motif proposé) ou « easy-1234 » / « detailed-1234 » (motif surprise)
const parseMotif = (m) => {
  const preset = PRESETS.find((p) => p.id === m);
  if (preset) return { key: preset.id, seed: preset.seed, level: preset.level };
  const r = /^(easy|detailed)-(\d{1,6})$/.exec(m || '');
  return r ? { key: m, seed: Number(r[2]), level: r[1] } : null;
};

function Coloring() {
  const { t, l } = useI18n();
  const [params, setParams] = useSearchParams();
  const stored = useMemo(load, []);
  const [motif, setMotif] = useState(() => parseMotif(params.get('motif')) || parseMotif(stored.current) || parseMotif('fleur'));
  const spec = useMemo(() => coloringSpec(motif.seed, motif.level), [motif]);
  const [fills, setFills] = useState(() => stored.fills?.[motif.key] || {});
  const [color, setColor] = useState(SWATCHES[0]);
  const [eraser, setEraser] = useState(false);
  const [symmetric, setSymmetric] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [printing, setPrinting] = useState(null); // 'color' | 'blank'
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);

  useSeo({ title: t('cl.seoTitle'), description: t('cl.seoDesc'), path: '/coloriage' });

  // motif dans l'adresse (lien partageable) et mémoire du navigateur
  useEffect(() => { setParams((p) => { const n = new URLSearchParams(p); n.set('motif', motif.key); return n; }, { replace: true }); }, [motif.key, setParams]);
  useEffect(() => { const data = load(); save({ current: motif.key, fills: { ...(data.fills || {}), [motif.key]: fills } }); }, [motif.key, fills]);

  const choose = (m) => {
    if (m.key === motif.key) return;
    setMotif(m);
    setFills(load().fills?.[m.key] || {});
    history.current = []; setCanUndo(false); setConfirmReset(false);
  };
  const surprise = (level) => choose(parseMotif(`${level}-${Math.floor(Math.random() * 99800) + 100}`));

  const paint = useCallback((id) => {
    setFills((cur) => {
      const ids = targets(spec, id, symmetric && id !== 'bg');
      const next = { ...cur };
      ids.forEach((z) => { if (eraser) delete next[z]; else next[z] = color; });
      if (ids.every((z) => cur[z] === next[z])) return cur;
      history.current = [...history.current.slice(-49), cur];
      setCanUndo(true);
      return next;
    });
    setConfirmReset(false);
  }, [spec, symmetric, eraser, color]);

  const undo = () => {
    const prev = history.current.pop();
    if (prev) setFills(prev);
    setCanUndo(history.current.length > 0);
  };
  const reset = () => {
    if (!confirmReset) { setConfirmReset(true); return; }
    history.current = [...history.current.slice(-49), fills]; setCanUndo(true);
    setFills({}); setConfirmReset(false);
  };

  const download = async () => {
    const blob = await coloringPng(spec, fills);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `coloriage-mandala-${motif.key}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  // fond d'écran : le coloriage en entier, sur la couleur de son fond (prolongée en haut et en bas)
  const wallpaper = async () => {
    const back = fills.bg || '#ffffff';
    const n = parseInt(back.slice(1), 16);
    const light = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150;
    saveBlob(await wallpaperPng({ svg: coloringSvg(spec, fills), ratio: 1, top: back, bottom: back, ink: light ? '#2f2b28' : '#ffffff', width: 1, shadow: false }), `fond-ecran-coloriage-${motif.key}.png`);
  };
  const print = (mode) => setPrinting(mode);
  useEffect(() => {
    if (!printing) return undefined;
    document.body.classList.add('cl-printing');
    const done = () => { document.body.classList.remove('cl-printing'); setPrinting(null); };
    window.addEventListener('afterprint', done, { once: true });
    const id = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(id); window.removeEventListener('afterprint', done); document.body.classList.remove('cl-printing'); };
  }, [printing]);

  const onPick = (e) => {
    const id = e.target.closest?.('[data-id]')?.getAttribute('data-id');
    if (id) paint(id);
  };
  const colored = Object.keys(fills).length;

  return (
    <section className="section">
    <div className="container cl-page">
      <h1>{t('cl.title')}</h1>
      <p className="lead">{t('cl.lead')}</p>

      <div className="cl-layout">
        <div className="cl-board">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t('cl.boardLabel')} onClick={onPick} className={eraser ? 'is-eraser' : ''}>
            <g stroke="#222" strokeWidth="3" strokeLinejoin="round">
              {spec.regions.map((r) => (
                <path key={r.id} data-id={r.id} d={r.d} fillRule={r.evenodd ? 'evenodd' : undefined} fill={fills[r.id] || '#fff'} className={r.id === 'bg' ? 'cl-bg' : undefined} />
              ))}
              {spec.lines.map((d, i) => <path key={i} d={d} fill="none" pointerEvents="none" />)}
            </g>
          </svg>
        </div>

        <fieldset className="cl-group cl-palette">
          <legend>{t('cl.colors')}</legend>
          <div className="cl-swatches">
            {SWATCHES.map((c) => (
              <button key={c} type="button" className={`cl-swatch${!eraser && color === c ? ' is-on' : ''}`} style={{ background: c }}
                aria-label={c} aria-pressed={!eraser && color === c} onClick={() => { setColor(c); setEraser(false); }} />
            ))}
            <label className={`cl-swatch cl-custom${!eraser && !SWATCHES.includes(color) ? ' is-on' : ''}`} style={{ background: SWATCHES.includes(color) ? undefined : color }} title={t('cl.custom')}>
              <span aria-hidden="true">+</span>
              <input type="color" value={color} aria-label={t('cl.custom')} onChange={(e) => { setColor(e.target.value); setEraser(false); }} />
            </label>
          </div>
        </fieldset>

        <div className="cl-tools">

          <div className="cl-row">
            <button type="button" className={`btn btn--ghost btn--sm${eraser ? ' is-on' : ''}`} aria-pressed={eraser} onClick={() => setEraser((v) => !v)}>🧽 {t('cl.eraser')}</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={undo} disabled={!canUndo}>↶ {t('cl.undo')}</button>
            <button type="button" className={`btn btn--ghost btn--sm${confirmReset ? ' is-danger' : ''}`} onClick={reset} disabled={!colored && !confirmReset}>{confirmReset ? t('cl.resetConfirm') : t('cl.reset')}</button>
          </div>
          <label className="cl-toggle">
            <input type="checkbox" checked={symmetric} onChange={(e) => setSymmetric(e.target.checked)} />
            <span><strong>{t('cl.symmetric')}</strong> {t('cl.symmetricHint')}</span>
          </label>

          <fieldset className="cl-group">
            <legend>{t('cl.motifs')}</legend>
            <div className="cl-motifs">
              {PRESETS.map((p) => (
                <button key={p.id} type="button" className={`cl-motif${motif.key === p.id ? ' is-on' : ''}`} aria-pressed={motif.key === p.id} onClick={() => choose({ key: p.id, seed: p.seed, level: p.level })}>
                  <MotifThumb seed={p.seed} level={p.level} fills={motif.key === p.id ? fills : load().fills?.[p.id]} />
                  <span>{t(`cl.m.${p.id}`)}<small>{t(p.level === 'easy' ? 'cl.easy' : 'cl.detailed')}</small></span>
                </button>
              ))}
            </div>
            <div className="cl-row">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => surprise('easy')}>🎲 {t('cl.surpriseEasy')}</button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => surprise('detailed')}>🎲 {t('cl.surpriseDetailed')}</button>
            </div>
          </fieldset>

          <div className="cl-actions">
            <button type="button" className="btn btn--primary" onClick={download}>⬇ {t('cl.download')}</button>
            <button type="button" className="btn btn--ghost" onClick={wallpaper} disabled={!colored}>📱 {t('wall.button')}</button>
            <button type="button" className="btn btn--ghost" onClick={() => print('color')} disabled={!colored}>🖨 {t('cl.printColor')}</button>
            <button type="button" className="btn btn--ghost" onClick={() => print('blank')}>✏️ {t('cl.printBlank')}</button>
          </div>
          <p className="cl-note">{t('cl.note')}</p>
        </div>
      </div>

      <div className="cl-more">
        <h2>{t('cl.moreTitle')}</h2>
        <p>{t('cl.moreText')}</p>
        <p className="cl-row">
          <Link className="btn btn--ghost" to={l('/mon-mandala')}>✨ {t('cl.moreMandala')}</Link>
          <Link className="btn btn--ghost" to={l('/produits')}>{t('cl.moreShop')}</Link>
        </p>
      </div>

      {printing && createPortal(
        <div className="cl-print" aria-hidden="true">
          <p className="cl-print__title">{t('cl.printTitle')}</p>
          <div dangerouslySetInnerHTML={{ __html: coloringSvg(spec, fills, { blank: printing === 'blank', stroke: 2.5 }) }} />
          <p className="cl-print__foot">lesgaletsdambre.com</p>
        </div>,
        document.body,
      )}
    </div>
    </section>
  );
}

function MotifThumb({ seed, level, fills }) {
  const svg = useMemo(() => coloringSvg(coloringSpec(seed, level), fills || {}, { stroke: 4 }), [seed, level, fills]);
  return <span className="cl-thumb" dangerouslySetInnerHTML={{ __html: svg }} />;
}
