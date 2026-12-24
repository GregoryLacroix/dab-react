import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useTheme } from '../services/theme.js';

// Mini-jeu de la page 404 (option « ricochet ») : on maintient appuyé (souris, doigt, Espace ou Entrée), une jauge de force
// oscille, on relâche au bon moment et le galet ricoche sur l'eau. Le record reste dans le navigateur du visiteur.
const H = 200;            // hauteur du dessin (px CSS)
const WATER = 128;        // niveau de l'eau
const BEST_KEY = 'dab-ricochet-best';
const DOTS = ['#c1c8e4', '#b2decf', '#dbe9c5', '#f8d4bc', '#f6b2af', '#f4979f'];

const readBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } };

/**
 * Nombre de ricochets selon la force (0 à 1), même formule que le serveur du défi : courbe raide autour de l'idéal (0,8),
 * bonus de précision (+2 à moins de 0,015 du trait, +1 à moins de 0,035), chance ±1, plafond 20 ; trop fort (> 0,97) : plouf.
 */
export const MAX_SKIPS = 20;
/** Force de la jauge après t ms d'appui (aller-retour en 2,2 s) */
const powerAt = (t) => (1 - Math.cos((t / 1100) * Math.PI)) / 2;
export function skipsFor(power, luck = Math.random()) {
  if (power > 0.97 || power < 0) return 0;
  const d = Math.abs(power - 0.8);
  const quality = Math.max(0, 1 - d / 0.75);
  const bonus = d < 0.015 ? 2 : d < 0.035 ? 1 : 0;
  return Math.min(MAX_SKIPS, Math.max(0, Math.round(quality ** 2.2 * 17 + bonus + (luck - 0.5) * 2)));
}

/** Trajectoire : un arc de lancer puis des arcs de plus en plus courts ; renvoie les points de contact et les arcs. */
function buildPath(width, power, skips) {
  const startX = 34;
  const room = width - startX - 30;
  const ratio = 0.74;
  const reach = room * (0.45 + Math.min(power, 0.9) * 0.6);
  const n = skips + 1; // nombre d'arcs (le lancer + un par ricochet)
  const first = (reach * (1 - ratio)) / (1 - ratio ** n);
  const arcs = [];
  let x = startX;
  for (let i = 0; i < n; i += 1) {
    const len = Math.max(6, first * ratio ** i);
    arcs.push({ x0: x, x1: Math.min(x + len, width - 20), h: i === 0 ? 0 : Math.max(3, len * 0.28) });
    x += len;
  }
  return arcs;
}

// Props (toutes facultatives) :
// - onThrow(power) → Promise<{ skips } | null> : lancer calculé par le serveur (défi du mois) ; null ou erreur → lancer libre local
// - onResult(skips, info) : appelé quand le galet a coulé (info = réponse du serveur, ou null en jeu libre)
// - title, hint, footer : textes et contenu propres à la page ; localBest : afficher le record du navigateur (jeu libre)
export default function Ricochets({ onThrow = null, onResult = null, title = null, hint = null, footer = null, localBest = true, headingLevel = 2 } = {}) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const canvas = useRef(null);
  const state = useRef({ phase: 'idle', power: 0, t0: 0, arcs: [], ripples: [], splash: null, pebble: null, arcIndex: 0, arcT: 0, count: 0 });
  const frame = useRef(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const [phase, setPhase] = useState('idle');
  const [result, setResult] = useState(null);
  const [best, setBest] = useState(readBest);
  const [record, setRecord] = useState(false);
  const info = useRef(null);            // réponse du serveur pour le lancer en cours
  const resultCb = useRef(onResult);
  const localBestRef = useRef(localBest);
  localBestRef.current = localBest;
  resultCb.current = onResult;

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const s = state.current;
    c.game = s; // visible pour les tests automatisés
    const dark = themeRef.current === 'dark';
    const w = c.clientWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(H * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, H);
    // ciel et collines au loin
    const sky = g.createLinearGradient(0, 0, 0, WATER);
    sky.addColorStop(0, dark ? '#1b2530' : '#f3e9dc');
    sky.addColorStop(1, dark ? '#2c3d4a' : '#e2eef0');
    g.fillStyle = sky; g.fillRect(0, 0, w, WATER);
    g.fillStyle = dark ? '#263b33' : '#c9dcc4';
    g.beginPath(); g.moveTo(0, WATER);
    for (let x = 0; x <= w + 40; x += 40) g.lineTo(x, WATER - 14 - Math.sin(x / 90) * 9 - Math.sin(x / 37) * 3);
    g.lineTo(w, WATER); g.fill();
    // eau
    const water = g.createLinearGradient(0, WATER, 0, H);
    water.addColorStop(0, dark ? '#3c5a6e' : '#bcd9e4');
    water.addColorStop(1, dark ? '#1d2d38' : '#8fb7c9');
    g.fillStyle = water;
    g.fillRect(0, WATER, w, H - WATER);
    // reflets
    g.strokeStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.55)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 7; i += 1) {
      const y = WATER + 14 + i * 9;
      const off = (performance.now() / 60 + i * 37) % 80;
      g.beginPath();
      for (let x = -80 + off; x < w; x += 80) { g.moveTo(x, y); g.lineTo(x + 26 - i * 2, y); }
      g.stroke();
    }
    // rive
    g.fillStyle = dark ? '#5b4d3c' : '#d9c6a5';
    g.beginPath(); g.moveTo(0, WATER - 6); g.quadraticCurveTo(30, WATER - 8, 46, WATER + 4); g.lineTo(46, H); g.lineTo(0, H); g.fill();
    // ronds dans l'eau
    const now = performance.now();
    s.ripples = s.ripples.filter((r) => now - r.at < 1400);
    for (const r of s.ripples) {
      const k = (now - r.at) / 1400;
      g.strokeStyle = dark ? `rgba(255,255,255,${0.7 * (1 - k)})` : `rgba(40,80,100,${0.6 * (1 - k)})`;
      g.lineWidth = 2;
      for (const f of [1, 0.6]) {
        g.beginPath(); g.ellipse(r.x, WATER + 2, 4 + k * 34 * f * r.size, 1.5 + k * 7 * f * r.size, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    // gerbe d'eau finale
    if (s.splash) {
      const k = (now - s.splash.at) / 700;
      if (k < 1) {
        g.fillStyle = dark ? `rgba(220,235,245,${1 - k})` : `rgba(70,120,145,${1 - k})`;
        for (let i = 0; i < 9; i += 1) {
          const a = Math.PI * (0.15 + (i / 8) * 0.7);
          const d = k * 26;
          g.beginPath(); g.arc(s.splash.x + Math.cos(a) * d, WATER - Math.sin(a) * d * 1.3 + k * k * 30, 2.2, 0, Math.PI * 2); g.fill();
        }
      } else s.splash = null;
    }
    // galet
    const p = s.pebble ?? { x: 34, y: WATER - 34, rot: 0 };
    if (s.phase !== 'sunk') {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = dark ? '#d8cfc2' : '#7c8796';
      g.strokeStyle = '#000'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      DOTS.forEach((col, i) => { const a = (i / DOTS.length) * Math.PI * 2; g.fillStyle = col; g.beginPath(); g.arc(Math.cos(a) * 6, Math.sin(a) * 3.3, 1.4, 0, Math.PI * 2); g.fill(); });
      g.restore();
    }
    // jauge de force
    if (s.phase === 'charging') {
      g.fillStyle = dark ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.08)';
      g.fillRect(14, 14, 120, 10);
      const grad = g.createLinearGradient(14, 0, 134, 0);
      DOTS.forEach((col, i) => grad.addColorStop(i / (DOTS.length - 1), col));
      g.fillStyle = grad; g.fillRect(14, 14, 120 * s.power, 10);
      g.strokeStyle = dark ? '#fff' : '#000'; g.lineWidth = 1; g.strokeRect(14, 14, 120, 10);
      g.fillStyle = dark ? '#fff' : '#000'; g.fillRect(14 + 120 * 0.8 - 1, 11, 2, 16); // repère « idéal »
    }
  }, []);

  const loop = useCallback(() => {
    const s = state.current;
    const now = performance.now();
    if (s.phase === 'charging') {
      s.power = powerAt(now - s.t0); // va-et-vient
    } else if (s.phase === 'flying') {
      const arc = s.arcs[s.arcIndex];
      const speed = 0.0026 * (1 + (s.arcs.length - s.arcIndex) * 0.06);
      s.arcT += speed * Math.max(16, now - s.last) * (90 / Math.max(30, arc.x1 - arc.x0)) ** 0.5;
      const k = Math.min(1, s.arcT);
      const startY = s.arcIndex === 0 ? WATER - 34 : WATER;
      const x = arc.x0 + (arc.x1 - arc.x0) * k;
      const y = s.arcIndex === 0 ? startY + (WATER - startY) * k - Math.sin(k * Math.PI) * 26 : WATER - Math.sin(k * Math.PI) * arc.h;
      s.pebble = { x, y: y - 3, rot: (s.pebble?.rot ?? 0) + 0.35 };
      if (k >= 1) {
        if (s.arcIndex < s.arcs.length - 1) {
          s.count += 1;
          s.ripples.push({ x: arc.x1, at: now, size: 1 });
          s.arcIndex += 1; s.arcT = 0;
        } else {
          s.splash = { x: arc.x1, at: now };
          s.ripples.push({ x: arc.x1, at: now, size: 1.6 });
          s.phase = 'sunk';
          const n = s.count;
          setResult(n);
          setPhase('done');
          if (info.current) setRecord(!!info.current.record); // défi : record du mois, décidé par le serveur
          else if (!localBestRef.current) setRecord(false); // entraînement d'un joueur du défi : pas de « record » local trompeur
          else {
            setRecord(n > readBest());
            if (n > readBest()) { try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* stockage indisponible */ } setBest(n); }
          }
          resultCb.current?.(n, info.current);
        }
      }
    }
    s.last = now;
    draw();
    const busy = s.phase === 'charging' || s.phase === 'flying' || s.ripples.length > 0 || s.splash;
    frame.current = busy ? requestAnimationFrame(loop) : 0;
  }, [draw]);

  const kick = useCallback(() => { if (!frame.current) frame.current = requestAnimationFrame(loop); }, [loop]);

  useEffect(() => {
    draw();
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(frame.current); };
  }, [draw]);
  useEffect(() => { draw(); }, [theme, draw]);

  const press = () => {
    const s = state.current;
    if (s.phase === 'charging' || s.phase === 'flying' || s.phase === 'waiting') return;
    Object.assign(s, { phase: 'charging', t0: performance.now(), power: 0, pebble: null, count: 0 });
    setPhase('charging'); setResult(null); setRecord(false);
    kick();
  };
  const fly = (power, skips) => {
    const s = state.current;
    if (!canvas.current) return; // page quittée pendant la réponse du serveur
    Object.assign(s, { phase: 'flying', arcs: buildPath(canvas.current.clientWidth, power, skips), arcIndex: 0, arcT: 0, last: performance.now() });
    setPhase('flying');
    kick();
  };
  const release = async () => {
    const s = state.current;
    if (s.phase !== 'charging') return;
    const power = powerAt(performance.now() - s.t0); // force au moment exact du lâcher (pas à la dernière image affichée)
    s.power = power;
    info.current = null;
    if (!onThrow) { fly(power, skipsFor(power)); return; }
    s.phase = 'waiting'; // jauge figée le temps de la réponse du serveur
    setPhase('waiting');
    let answer = null;
    try { answer = await onThrow(power); } catch { answer = null; }
    info.current = answer;
    fly(power, answer ? answer.skips : skipsFor(power));
  };
  // Le pointeur est « retenu » par l'élément appuyé : le lâcher compte même si le doigt ou la souris glisse en dehors
  // (avant, un bouton qui rétrécissait sous la souris lançait le galet tout seul).
  const grab = (e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* capture indisponible : pointerup suffit */ } };
  const key = (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) press();
    if (e.type === 'keyup') release();
  };

  const message = result === null ? null : result === 0 ? t('ricochet.plouf') : t('ricochet.result', { count: result });
  return (
    <section className="ricochet" aria-labelledby="ricochet-title">
      {headingLevel === 2 ? <h2 id="ricochet-title">{title ?? t('ricochet.title')}</h2> : <h3 id="ricochet-title">{title ?? t('ricochet.title')}</h3>}
      <p className="ricochet__hint">{hint ?? t('ricochet.hint')}</p>
      <canvas ref={canvas} className="ricochet__lake" height={H} aria-hidden="true"
        onPointerDown={(e) => { if (e.button !== 0) return; grab(e); press(); }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
        onContextMenu={(e) => e.preventDefault()} />
      <div className="ricochet__bar">
        <button type="button" className="btn btn--ghost ricochet__btn"
          onPointerDown={(e) => { if (e.button !== 0) return; grab(e); press(); }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
          onContextMenu={(e) => e.preventDefault()} onKeyDown={key} onKeyUp={key} aria-pressed={phase === 'charging'}>
          {phase === 'charging' ? t('ricochet.release') : phase === 'waiting' ? '…' : t('ricochet.throw')}
        </button>
        <p className="ricochet__score" role="status" aria-live="polite">
          {message && <strong>{message}{record ? ` ${t('ricochet.record')}` : ''}</strong>}
          {localBest && best > 0 && <span>{t('ricochet.best', { count: best })}</span>}
        </p>
      </div>
      {footer}
    </section>
  );
}
