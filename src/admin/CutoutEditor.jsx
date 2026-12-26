import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { autoMask, contentBox, finalAlpha, suggestTolerance } from './cutout.js';
import { aiProbability, maskFromProbability } from './aiCutout.js';
import { aiSharpen, mix, unsharp } from './aiSharpen.js';
import { Btn, ErrorBox } from './ui.jsx';

// Éditeur de détourage (back-office) : fond retiré automatiquement depuis les bords, réglages (tolérance, contour),
// retouches au pinceau (effacer / garder) avec annulation, aperçu sur damier, clair ou sombre ; export PNG ou WebP
// transparent, recadré en carré autour du galet si voulu. Tout se fait dans le navigateur.
//   source : File/Blob, ou adresse d'une photo déjà envoyée (/uploads/…)
//   onSave(file) : facultatif (fiche produit) ; onClose : facultatif
const WORK_MAX = 1600;
const MAX_UPLOAD = 4.8 * 1024 * 1024;

const webpSupported = (() => {
  try { const c = document.createElement('canvas'); c.width = c.height = 1; return c.toDataURL('image/webp').startsWith('data:image/webp'); } catch { return false; }
})();

async function loadSource(source) {
  const blob = typeof source === 'string' ? await api.uploadFile(source) : source; // GET /api/admin/upload-file?src=… (même origine que l'API)
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image illisible.')); i.src = url; });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export default function CutoutEditor({ source, onSave = null, onClose = null, fileName = 'galet-detoure' }) {
  const view = useRef(null);
  const work = useRef(null); // { w, h, data (pixels d'origine), auto, edits, alpha }
  const undo = useRef([]);
  const stroke = useRef(null);
  const frame = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [tol, setTol] = useState(22);
  const [method, setMethod] = useState('classic'); // 'classic' (fond uni) | 'ai'
  const [aiThreshold, setAiThreshold] = useState(50); // seuil IA en %
  const [aiState, setAiState] = useState(null);       // null | { progress } pendant le chargement / calcul
  const sourceImg = useRef(null);
  const before = useRef(null);                        // calque « avant » pour la comparaison
  const [sharp, setSharp] = useState(0);              // netteté classique en %
  const [aiStrength, setAiStrength] = useState(100);  // part de l'image IA en %
  const [hasAi, setHasAi] = useState(false);          // netteté IA calculée pour cette photo
  const [sharpState, setSharpState] = useState(null); // calcul en cours : { phase, value, gpu }
  const [split, setSplit] = useState(50);             // position du curseur avant / après (%)
  const cancelSharp = useRef(false);
  const [soft, setSoft] = useState(1);
  const [shrink, setShrink] = useState(1);
  const [brush, setBrush] = useState(null); // null | 'erase' | 'keep'
  const [size, setSize] = useState(30);
  const [square, setSquare] = useState(true);
  const [bg, setBg] = useState('checker');
  const [undoCount, setUndoCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Rendu : pixels d'origine + transparence calculée
  const render = useCallback(() => {
    frame.current = 0;
    const W = work.current;
    const c = view.current;
    if (!W || !c) return;
    W.alpha = finalAlpha(W.auto, W.edits, W.w, W.h, W.noCut ? { soft: 0, shrink: 0 } : { soft, shrink }); // sans détourage : bords intacts
    const img = new ImageData(new Uint8ClampedArray(W.data), W.w, W.h);
    for (let p = 0; p < W.w * W.h; p += 1) img.data[p * 4 + 3] = Math.min(W.data[p * 4 + 3], W.alpha[p]);
    c.getContext('2d').putImageData(img, 0, 0);
    if (before.current && W.modified) { // même détourage, pixels d'origine
      const b = new ImageData(new Uint8ClampedArray(W.original), W.w, W.h);
      for (let p = 0; p < W.w * W.h; p += 1) b.data[p * 4 + 3] = Math.min(W.original[p * 4 + 3], W.alpha[p]);
      before.current.getContext('2d').putImageData(b, 0, 0);
    }
  }, [soft, shrink]);
  const schedule = useCallback(() => { if (!frame.current) frame.current = requestAnimationFrame(render); }, [render]);

  // Chargement et mise à l'échelle de travail
  useEffect(() => {
    let alive = true;
    setReady(false); setError(null);
    loadSource(source).then((img) => {
      if (!alive) return;
      const k = Math.min(1, WORK_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k));
      const h = Math.max(1, Math.round(img.naturalHeight * k));
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      const ctx = tmp.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      view.current.width = w; view.current.height = h;
      // tolérance choisie automatiquement sur une version réduite (rapide), puis masque en pleine taille
      const k2 = Math.min(1, 500 / Math.max(w, h));
      const sw = Math.max(1, Math.round(w * k2)); const sh = Math.max(1, Math.round(h * k2));
      const small = document.createElement('canvas'); small.width = sw; small.height = sh;
      const sctx = small.getContext('2d', { willReadFrequently: true }); sctx.drawImage(img, 0, 0, sw, sh);
      const t0 = suggestTolerance(sctx.getImageData(0, 0, sw, sh).data, sw, sh);
      work.current = { w, h, data, original: new Uint8ClampedArray(data), enhanced: null, auto: autoMask(data, w, h, t0), edits: new Uint8Array(w * h), alpha: null, prob: null };
      sourceImg.current = tmp;
      if (before.current) { before.current.width = w; before.current.height = h; }
      setTol(t0); setMethod('classic'); setSharp(0); setHasAi(false); setAiStrength(100);
      undo.current = []; setUndoCount(0);
      setReady(true);
    }).catch((e) => alive && setError(e));
    return () => { alive = false; };
  }, [source]);

  // Tolérance : nouveau masque automatique (léger délai pendant que le curseur bouge)
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => {
      const W = work.current;
      W.noCut = method === 'none';
      W.auto = method === 'none' ? new Uint8Array(W.w * W.h).fill(1)
        : method === 'ai' && W.prob ? maskFromProbability(W.prob, aiThreshold / 100) : autoMask(W.data, W.w, W.h, tol);
      schedule();
    }, method === 'ai' ? 30 : 120);
    return () => clearTimeout(id);
  }, [tol, aiThreshold, method, ready, schedule]);

  // Netteté : image de base (originale, ou mélange avec l'image IA) puis netteté classique
  useEffect(() => {
    if (!ready) return undefined;
    const id = setTimeout(() => {
      const W = work.current;
      const base = W.enhanced ? mix(W.original, W.enhanced, aiStrength / 100) : W.original;
      W.data = sharp > 0 ? unsharp(base, W.w, W.h, sharp / 100) : base;
      W.modified = !!W.enhanced || sharp > 0;
      if (method === 'classic') W.auto = autoMask(W.data, W.w, W.h, tol);
      schedule();
    }, 200);
    return () => clearTimeout(id);
  }, [sharp, aiStrength, hasAi, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const runSharp = async () => {
    const W = work.current;
    setError(null);
    cancelSharp.current = false;
    setSharpState({ phase: 'load', value: 0 });
    try {
      W.enhanced = await aiSharpen(sourceImg.current, W.w, W.h, { onProgress: setSharpState, cancelled: () => cancelSharp.current });
      setHasAi(true);
    } catch (e) { if (!cancelSharp.current) setError(e); }
    setSharpState(null);
  };
  const dropSharp = () => { work.current.enhanced = null; setHasAi(false); };

  // Détourage IA : probabilités calculées une fois par photo, puis seuil réglable
  const runAi = async () => {
    const W = work.current;
    setError(null);
    if (W.prob) { setMethod('ai'); return; }
    setAiState({ progress: 0 });
    try {
      W.prob = await aiProbability(sourceImg.current, W.w, W.h, (p) => setAiState({ progress: p }));
      setMethod('ai');
    } catch (e) { setError(e); }
    setAiState(null);
  };
  useEffect(() => { if (ready) schedule(); }, [soft, shrink, ready, schedule]);

  // Pinceau
  const at = (e) => {
    const r = view.current.getBoundingClientRect();
    const W = work.current;
    return { x: ((e.clientX - r.left) / r.width) * W.w, y: ((e.clientY - r.top) / r.height) * W.h, scale: W.w / r.width };
  };
  const paint = (x, y, scale) => {
    const W = work.current;
    const rad = (size / 2) * scale;
    const val = brush === 'keep' ? 1 : 2;
    const x0 = Math.max(0, Math.floor(x - rad)); const x1 = Math.min(W.w - 1, Math.ceil(x + rad));
    const y0 = Math.max(0, Math.floor(y - rad)); const y1 = Math.min(W.h - 1, Math.ceil(y + rad));
    for (let yy = y0; yy <= y1; yy += 1) for (let xx = x0; xx <= x1; xx += 1) if ((xx - x) ** 2 + (yy - y) ** 2 <= rad * rad) W.edits[yy * W.w + xx] = val;
  };
  const down = (e) => {
    if (!brush || !ready) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
    undo.current.push(new Uint8Array(work.current.edits));
    if (undo.current.length > 25) undo.current.shift();
    setUndoCount(undo.current.length);
    const p = at(e);
    stroke.current = p;
    paint(p.x, p.y, p.scale);
    schedule();
  };
  const move = (e) => {
    if (!stroke.current) return;
    const p = at(e);
    const last = stroke.current;
    const steps = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / ((size / 4) * p.scale)));
    for (let k = 1; k <= steps; k += 1) paint(last.x + ((p.x - last.x) * k) / steps, last.y + ((p.y - last.y) * k) / steps, p.scale);
    stroke.current = p;
    schedule();
  };
  const up = () => { stroke.current = null; };
  const doUndo = () => {
    const prev = undo.current.pop();
    if (!prev) return;
    work.current.edits = prev;
    setUndoCount(undo.current.length);
    schedule();
  };
  const resetEdits = () => {
    undo.current.push(new Uint8Array(work.current.edits));
    setUndoCount(undo.current.length);
    work.current.edits = new Uint8Array(work.current.w * work.current.h);
    schedule();
  };

  // Export : recadrage (carré autour du galet) puis PNG / WebP
  const exportBlob = async (type) => {
    const W = work.current;
    render();
    const box = square && method !== 'none' ? contentBox(W.alpha, W.w, W.h) : { x: 0, y: 0, w: W.w, h: W.h };
    if (!box) throw new Error('Tout a été effacé : baissez la tolérance ou utilisez le pinceau « Garder ».');
    const out = document.createElement('canvas');
    out.width = box.w; out.height = box.h;
    out.getContext('2d').drawImage(view.current, -box.x, -box.y);
    let blob = await toBlob(out, type, 0.92);
    if (blob && blob.size > MAX_UPLOAD && type !== 'image/png') blob = await toBlob(out, type, 0.8);
    if (!blob) throw new Error('Export impossible dans ce navigateur.');
    return blob;
  };
  const download = async (type) => {
    setBusy(true); setMsg(''); setError(null);
    try {
      const blob = await exportBlob(type);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${fileName}.${type === 'image/webp' ? 'webp' : 'png'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setMsg(`Image téléchargée (${Math.round(blob.size / 1024)} Ko).`);
    } catch (e) { setError(e); }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true); setMsg(''); setError(null);
    try {
      const type = webpSupported ? 'image/webp' : 'image/png';
      const blob = await exportBlob(type);
      if (blob.size > MAX_UPLOAD) throw new Error('L’image détourée dépasse 5 Mo : décochez « Recadrer » ou téléchargez-la en WebP.');
      await onSave(new File([blob], `${fileName}.${type === 'image/webp' ? 'webp' : 'png'}`, { type }));
    } catch (e) { setError(e); setBusy(false); }
  };

  const chip = (active) => `rounded-full border px-3 py-1.5 text-sm font-medium ${active ? 'border-black bg-black text-white' : 'border-sand-300 bg-white hover:border-black'}`;
  const bgCls = { checker: 'cutout-checker', light: 'bg-white', dark: 'bg-neutral-800' }[bg];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] [&>*]:min-w-0">
      <div className="min-w-0">
        <div className={`relative grid place-items-center overflow-hidden rounded-xl border border-sand-300 ${bgCls}`} style={{ minHeight: '16rem' }}>
          {!ready && !error && <p className="p-8 text-sm text-black/70">Préparation de la photo…</p>}
          <div className="relative">
            <canvas ref={view} className={`block max-h-[70vh] max-w-full ${ready ? '' : 'hidden'} ${brush ? 'cursor-crosshair touch-none' : ''}`}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Aperçu du détourage" role="img" />
            {/* comparaison : la partie gauche montre la photo d'origine */}
            <canvas ref={before} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${ready && (hasAi || sharp > 0) && !brush ? '' : 'hidden'}`}
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
            {ready && (hasAi || sharp > 0) && !brush && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.4)]" style={{ left: `${split}%` }} />}
          </div>
        </div>
        {ready && (hasAi || sharp > 0) && (
          <label className="mt-2 flex items-center gap-3 text-sm">
            <span className="whitespace-nowrap">Avant</span>
            <input type="range" min="0" max="100" value={split} onChange={(e) => setSplit(Number(e.target.value))} className="flex-1" aria-label="Comparer avant et après" />
            <span className="whitespace-nowrap">Après</span>
          </label>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-black/70">Aperçu :</span>
          {[['checker', 'Damier'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, label]) => <button key={k} type="button" className={chip(bg === k)} aria-pressed={bg === k} onClick={() => setBg(k)}>{label}</button>)}
        </div>
        {error && <div className="mt-3"><ErrorBox error={error} /></div>}
      </div>

      <div className="grid content-start gap-4 text-sm">
        <fieldset className="grid gap-3 rounded-xl border border-sand-300 p-3" disabled={!ready || !!sharpState}>
          <legend className="px-1 font-semibold">Netteté</legend>
          {!hasAi ? (
            <Btn variant="secondary" onClick={runSharp} loading={!!sharpState}>✨ Netteté IA</Btn>
          ) : (
            <>
              <label className="grid gap-1">Intensité de l’IA : {aiStrength} %
                <input type="range" min="0" max="100" value={aiStrength} onChange={(e) => setAiStrength(Number(e.target.value))} />
              </label>
              <button type="button" className="justify-self-start underline" onClick={dropSharp}>Retirer la netteté IA</button>
            </>
          )}
          <label className="grid gap-1">Netteté classique : {sharp} %
            <input type="range" min="0" max="150" step="5" value={sharp} onChange={(e) => setSharp(Number(e.target.value))} />
          </label>
          <span className="text-xs text-black/60">L’IA reconstruit les détails d’une photo un peu floue ou bruitée ; la netteté classique accentue légèrement les contours. Comparez avec le curseur Avant / Après.</span>
        </fieldset>
        {sharpState && (
          <div role="status" className="-mt-2 grid gap-1 text-xs">
            <span>{sharpState.phase === 'load' ? `Chargement de l’IA… ${Math.round(sharpState.value * 100)} %` : `L’IA affine la photo… ${Math.round(sharpState.value * 100)} %${sharpState.gpu === false ? ' (sans carte graphique : un peu de patience)' : ''}`}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-sand-200"><span className="block h-full bg-black transition-[width]" style={{ width: `${Math.round(sharpState.value * 100)}%` }} /></span>
            <button type="button" className="justify-self-start underline" onClick={() => { cancelSharp.current = true; }}>Annuler</button>
          </div>
        )}

        <fieldset className="grid gap-3 rounded-xl border border-sand-300 p-3" disabled={!ready}>
          <legend className="px-1 font-semibold">Détourage automatique</legend>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Méthode">
            <button type="button" className={chip(method === 'classic')} aria-pressed={method === 'classic'} onClick={() => setMethod('classic')}>Fond uni</button>
            <button type="button" className={chip(method === 'ai')} aria-pressed={method === 'ai'} onClick={runAi} disabled={!!aiState}>✨ Détourage IA</button>
            <button type="button" className={chip(method === 'none')} aria-pressed={method === 'none'} onClick={() => setMethod('none')}>Sans détourage</button>
          </div>
          {aiState && <p role="status" className="text-xs">{aiState.progress < 1 ? `Chargement de l’IA… ${Math.round(aiState.progress * 100)} %` : 'L’IA analyse la photo…'}</p>}
          {method === 'none' ? <p className="text-xs text-black/60">Le fond est gardé : seule la netteté est appliquée.</p> : method === 'ai' ? (
            <label className="grid gap-1">Seuil de l’IA : {aiThreshold} %
              <input type="range" min="5" max="95" value={aiThreshold} onChange={(e) => setAiThreshold(Number(e.target.value))} />
              <span className="text-xs text-black/60">L’IA repère le galet quel que soit le fond. Plus haut : contour plus serré ; plus bas : garde davantage autour.</span>
            </label>
          ) : (
          <label className="grid gap-1">Tolérance : {tol}
            <input type="range" min="5" max="80" value={tol} onChange={(e) => setTol(Number(e.target.value))} />
            <span className="text-xs text-black/60">Réglée automatiquement à l’ouverture. Plus haut : efface davantage autour du galet ; plus bas si le galet est pâle et s’efface.</span>
          </label>
          )}
          {method !== 'none' && (
            <>
          <label className="grid gap-1">Rogner le bord : {shrink} px
            <input type="range" min="0" max="4" value={shrink} onChange={(e) => setShrink(Number(e.target.value))} />
          </label>
          <label className="grid gap-1">Adoucir le contour : {soft} px
            <input type="range" min="0" max="6" value={soft} onChange={(e) => setSoft(Number(e.target.value))} />
          </label>
            </>
          )}
        </fieldset>

        <fieldset className="grid gap-3 rounded-xl border border-sand-300 p-3" disabled={!ready}>
          <legend className="px-1 font-semibold">Retouches au pinceau</legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={chip(brush === 'erase')} aria-pressed={brush === 'erase'} onClick={() => setBrush(brush === 'erase' ? null : 'erase')}>Effacer</button>
            <button type="button" className={chip(brush === 'keep')} aria-pressed={brush === 'keep'} onClick={() => setBrush(brush === 'keep' ? null : 'keep')}>Garder</button>
          </div>
          <label className="grid gap-1">Taille du pinceau : {size} px
            <input type="range" min="6" max="120" value={size} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="underline disabled:opacity-40" disabled={undoCount === 0} onClick={doUndo}>↶ Annuler</button>
            <button type="button" className="underline" onClick={resetEdits}>Effacer les retouches</button>
          </div>
          {brush && <p className="text-xs text-black/60">Peignez sur l’aperçu : « Effacer » retire le fond oublié, « Garder » rend ce qui a été effacé à tort.</p>}
        </fieldset>

        <fieldset className="grid gap-3 rounded-xl border border-sand-300 p-3" disabled={!ready || busy}>
          <legend className="px-1 font-semibold">Résultat</legend>
          {method !== 'none' && <label className="flex items-center gap-2"><input type="checkbox" checked={square} onChange={(e) => setSquare(e.target.checked)} /> Recadrer en carré autour du galet</label>}
          {onSave && <Btn onClick={save} loading={busy}>Enregistrer dans la fiche</Btn>}
          <div className="flex flex-wrap gap-2">
            <Btn variant={onSave ? 'secondary' : 'primary'} onClick={() => download('image/png')} disabled={busy}>Télécharger en PNG</Btn>
            {webpSupported && <Btn variant="secondary" onClick={() => download('image/webp')} disabled={busy}>en WebP</Btn>}
          </div>
          {msg && <p role="status" className="text-emerald-800">{msg}</p>}
          {onClose && <button type="button" className="justify-self-start underline" onClick={onClose}>Fermer sans enregistrer</button>}
        </fieldset>
      </div>
    </div>
  );
}
