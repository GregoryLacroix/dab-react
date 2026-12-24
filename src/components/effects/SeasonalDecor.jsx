import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../services/motion.js';
import { useTheme } from '../../services/theme.js';
import { useContent } from '../../store/store.js';

// Touche de saison (option « seasonal ») : cristaux de neige et petites touches de Noël (étoiles dorées, houx, mini galets
// peints) en hiver ; pétales, fleurs de cerisier, pâquerettes et papillons au printemps ; feuilles (érable, chêne, ginkgo)
// et glands en automne ; quelques mini galets peints à chaque saison. Couleurs adaptées au thème : bien visibles sur le sable clair
// comme sur le fond sombre.
// Très discret : peu d'éléments, lents, derrière rien de cliquable ; arrêté si l'onglet est caché ou si le visiteur
// préfère moins d'animations. Rien en été ni hors des périodes.
// Le souffle de la souris (ou du doigt) pousse les flocons, pétales et feuilles qu'elle frôle, dans le sens du geste.
// mode : « auto » (selon la date) ou une saison imposée depuis Options du site (winter, spring, autumn).
export function seasonFor(date = new Date(), mode = 'auto') {
  if (['winter', 'spring', 'autumn'].includes(mode)) return mode;
  const md = (date.getMonth() + 1) * 100 + date.getDate(); // 1225 = 25 décembre
  if (md >= 1201 || md <= 110) return 'winter';
  if (md >= 320 && md <= 531) return 'spring';
  if (md >= 1001 && md <= 1120) return 'autumn';
  return null;
}

// Mélange par saison : [type, proportion]. Couleurs : [thème clair, thème sombre]
const MIX = {
  winter: [['crystal', 0.74], ['star', 0.1], ['holly', 0.08], ['pebble', 0.08]],
  spring: [['petal', 0.4], ['blossom', 0.24], ['daisy', 0.16], ['butterfly', 0.12], ['pebble', 0.08]],
  autumn: [['leaf', 0.28], ['maple', 0.26], ['oak', 0.2], ['ginkgo', 0.12], ['acorn', 0.08], ['pebble', 0.06]],
};
const SPEED = { winter: [0.35, 0.8], spring: [0.4, 0.9], autumn: [0.5, 1.0] };
const COLORS = {
  crystal: [['#8fb0cf', '#a7c1da', '#7d9fc2'], ['#ffffff', '#eef4fb', '#dde9f5']],   // bleu glacier sur le sable, blanc sur le sombre
  petal: [['#ec9db2', '#e7889f', '#f2b2c2'], ['#f7c6d0', '#fbd9e1', '#f3b3c3']],
  leaf: [['#d9772a', '#c45a22', '#dca13a', '#a94b23'], ['#e0893a', '#c9642b', '#e8b04a', '#b5552a']],
  blossom: [['#f2a7bb', '#ffffff', '#f6c1cf', '#e98aa5'], ['#f7c6d0', '#ffffff', '#fbd9e1', '#f2a7bb']],
  butterfly: [['#5b8fd6', '#e5a32e', '#e07a4f', '#9a6fd0'], ['#7aa8ea', '#f0b84a', '#ee9068', '#b38ce0']],
  maple: [['#c8361f', '#e0612a', '#b52a24', '#e88a2c'], ['#e0533a', '#f07a3c', '#d9473c', '#f4a03e']],
  oak: [['#a8692c', '#8c5a2b', '#c58a35', '#7d6a2e'], ['#c4843f', '#a8723a', '#dba44a', '#9c8540']],
  ginkgo: [['#e3b52a', '#d9a21f', '#efc94a'], ['#f2c94c', '#e9b83a', '#f7d86a']],
  pebble: [['#3f9a8a', '#2f66c4', '#d23a32', '#8a4fc0', '#e5a32e'], ['#4fb8a6', '#5a8ee6', '#e0574f', '#a874d8', '#f0b84a']],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const typeFor = (season) => { let r = Math.random(); for (const [t, share] of MIX[season]) { if ((r -= share) <= 0) return t; } return MIX[season][0][0]; };

// Dessins (centrés sur 0,0 ; p.r = taille)
function drawCrystal(ctx, p, dark) {
  const r = p.r;
  ctx.strokeStyle = p.color || (dark ? '#ffffff' : '#8fb0cf');
  ctx.lineWidth = Math.max(1.1, r / 6); ctx.lineCap = 'round';
  if (!dark) { ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 2; }
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    const cx = Math.cos(a); const sy = Math.sin(a);
    ctx.moveTo(0, 0); ctx.lineTo(cx * r, sy * r);
    // petites branches en V aux deux tiers
    const bx = cx * r * 0.6; const by = sy * r * 0.6;
    for (const side of [-1, 1]) {
      const b = a + side * 0.7;
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(b) * r * 0.32, by + Math.sin(b) * r * 0.32);
    }
  }
  ctx.stroke();
}
function drawStar(ctx, p, dark, t) {
  const r = p.r; const twinkle = 0.7 + 0.3 * Math.sin(t / 260 + p.sway * 3);
  ctx.globalAlpha = twinkle; ctx.fillStyle = dark ? '#f2cf6a' : '#d9a62e';
  ctx.shadowColor = dark ? 'rgba(255,220,120,.8)' : 'rgba(217,166,46,.45)'; ctx.shadowBlur = dark ? 8 : 4;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 ? r * 0.45 : r; const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}
function drawHolly(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = dark ? '#4f9a5c' : '#2f7a3e';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * r * 0.75, -r * 0.25, r * 0.85, r * 0.38, side * 0.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = dark ? '#e0574f' : '#c62f2b';
  for (const [x, y] of [[-r * 0.22, r * 0.18], [r * 0.24, r * 0.2], [0, -r * 0.12]]) { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill(); }
}
function drawPebble(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = p.color || '#3f9a8a';
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = dark ? '#fdfaf3' : '#ffffff';
  for (const [x, y] of [[0, 0], [-r * 0.55, 0], [r * 0.55, 0], [0, -r * 0.45], [0, r * 0.45]]) { ctx.beginPath(); ctx.arc(x, y, r * 0.14, 0, Math.PI * 2); ctx.fill(); }
}
function drawPetal(ctx, p, dark) {
  ctx.fillStyle = p.color; ctx.globalAlpha = dark ? 0.85 : 0.95;
  ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.3, p.r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-p.r * 0.35, -p.r * 0.15, p.r * 0.45, p.r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
}
function drawLeaf(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = p.color; ctx.globalAlpha = dark ? 0.85 : 0.95;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.quadraticCurveTo(0, -r * 1.1, r * 1.6, 0); ctx.quadraticCurveTo(0, r * 1.1, -r * 1.6, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r * 1.5, 0); ctx.lineTo(r * 1.5, 0); ctx.stroke();
}
// Printemps : fleur de cerisier à 5 pétales, pâquerette, papillon qui bat des ailes
function drawBlossom(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = p.color;
  if (!dark) { ctx.shadowColor = 'rgba(170,90,110,.35)'; ctx.shadowBlur = 2; }
  for (let i = 0; i < 5; i += 1) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.62, r * 0.42, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = dark ? '#f2cf6a' : '#d9a62e';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
}
function drawDaisy(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = dark ? 'transparent' : 'rgba(120,110,95,.55)'; ctx.lineWidth = 0.8; // contour discret : visible sur le sable clair
  for (let i = 0; i < 11; i += 1) {
    const a = (i * Math.PI * 2) / 11;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, r * 0.55, r * 0.2, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#efb734'; ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2); ctx.fill();
}
function drawButterfly(ctx, p, dark, t) {
  const r = p.r; const flap = 0.25 + 0.75 * Math.abs(Math.sin(t / 140 + p.sway * 5)); // ailes qui battent
  ctx.rotate(-p.rot * 0.85); // reste presque droit au lieu de tournoyer
  ctx.fillStyle = p.color;
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side * flap, 1);
    ctx.beginPath(); ctx.ellipse(r * 0.75, -r * 0.45, r * 0.8, r * 0.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.6, r * 0.5, r * 0.55, r * 0.42, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.55, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = p.color;
  }
  ctx.fillStyle = dark ? '#e8dfd2' : '#2b2420';
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(-r * 0.35, -r * 1.3); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.35, -r * 1.3); ctx.stroke();
}
// Automne : feuille d'érable, de chêne, de ginkgo, gland
const VEIN = 'rgba(80,35,10,.45)';
function drawMaple(ctx, p, dark) {
  const r = p.r * 1.35;
  ctx.fillStyle = p.color; ctx.globalAlpha = dark ? 0.88 : 0.95;
  ctx.beginPath();
  for (let i = 0; i <= 60; i += 1) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const lobes = 0.5 + 0.5 * Math.abs(Math.cos(2.5 * (a + Math.PI / 2))) ** 0.7; // 5 pointes
    const teeth = i % 3 === 0 ? 1.08 : 0.97;                                     // petites dents
    const base = a > Math.PI * 0.35 && a < Math.PI * 0.65 ? 0.35 : 1;            // creux vers la tige
    const rr = r * lobes * teeth * base;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = VEIN; ctx.lineWidth = 0.9; ctx.beginPath();
  for (const a of [-Math.PI / 2, -Math.PI / 2 + 1.26, -Math.PI / 2 - 1.26]) { ctx.moveTo(0, r * 0.15); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); }
  ctx.moveTo(0, r * 0.15); ctx.lineTo(0, r * 0.75); ctx.stroke();
}
function drawOak(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = p.color; ctx.globalAlpha = dark ? 0.88 : 0.95;
  ctx.beginPath();
  for (let i = 0; i <= 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.abs(Math.cos(a * 4.5)) ** 0.6; // lobes arrondis bien marqués du chêne
    const taper = 0.55 + 0.45 * Math.abs(Math.sin(a));             // plus étroite vers la pointe et la tige
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.05 * wave * taper);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = VEIN; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-r * 2.1, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
}
function drawGinkgo(ctx, p, dark) {
  const r = p.r * 1.3;
  ctx.fillStyle = p.color; ctx.globalAlpha = dark ? 0.88 : 0.95;
  ctx.beginPath(); ctx.moveTo(0, r * 0.55);
  ctx.arc(0, r * 0.55, r * 1.15, -Math.PI * 0.82, -Math.PI * 0.53);
  ctx.lineTo(0, -r * 0.25); // échancrure au milieu
  ctx.arc(0, r * 0.55, r * 1.15, -Math.PI * 0.47, -Math.PI * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = VEIN; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0, r * 0.55); ctx.lineTo(0, r * 1.05); ctx.stroke();
}
function drawAcorn(ctx, p, dark) {
  const r = p.r;
  ctx.fillStyle = dark ? '#c99a5e' : '#b07a3c';
  ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.62, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.2, r * 0.25, r * 0.15, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark ? '#8c6a45' : '#6b4a2b';
  ctx.beginPath(); ctx.ellipse(0, -r * 0.35, r * 0.78, r * 0.45, 0, Math.PI, Math.PI * 2); ctx.lineTo(r * 0.78, -r * 0.3); ctx.lineTo(-r * 0.78, -r * 0.3); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(r * 0.15, -r * 1.1); ctx.stroke();
}
const DRAW = { crystal: drawCrystal, star: drawStar, holly: drawHolly, pebble: drawPebble, petal: drawPetal, leaf: drawLeaf,
  blossom: drawBlossom, daisy: drawDaisy, butterfly: drawButterfly, maple: drawMaple, oak: drawOak, ginkgo: drawGinkgo, acorn: drawAcorn };
const SIZE = { crystal: [5, 9], star: [4, 6.5], holly: [5, 7], pebble: [4.5, 6.5], petal: [3.5, 6.5], leaf: [4, 7],
  blossom: [5, 7.5], daisy: [5, 7.5], butterfly: [5, 7], maple: [5, 8], oak: [4.5, 6.5], ginkgo: [5, 7.5], acorn: [4, 5.5] };

export default function SeasonalDecor() {
  const canvas = useRef(null);
  const { theme } = useTheme();
  const mode = useContent().seasonMode ?? 'auto';
  const dark = useRef(theme === 'dark');
  dark.current = theme === 'dark'; // lu à chaque image : changer de thème recolore sans tout relancer
  useEffect(() => {
    const season = seasonFor(new Date(), mode);
    if (!season || prefersReducedMotion()) return undefined;
    const c = canvas.current;
    const ctx = c.getContext('2d');
    let w = 0; let h = 0; let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => { w = window.innerWidth; h = window.innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const count = w < 700 ? 16 : 28;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const make = (top) => {
      const type = typeFor(season);
      const palette = COLORS[type];
      return { type, x: rnd(0, w), y: top ? rnd(-h, 0) : rnd(0, h), r: rnd(...SIZE[type]), vy: rnd(...SPEED[season]) * (type === 'star' ? 0.8 : type === 'butterfly' ? 0.55 : type === 'acorn' ? 1.35 : 1),
        sway: rnd(0, Math.PI * 2), rot: rnd(0, Math.PI * 2), vr: rnd(-0.02, 0.02) * (type === 'crystal' ? 0.6 : 1), vx: 0, wy: 0,
        colors: palette ? [pick(palette[0]), pick(palette[1])] : null, color: null };
    };
    const items = Array.from({ length: count }, () => make(false));
    c.particles = items; // (lecture seule, pour les tests)
    const draw = (p, t) => {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 0.9;
      if (p.colors) p.color = dark.current ? p.colors[1] : p.colors[0];
      DRAW[p.type](ctx, p, dark.current, t);
      ctx.restore();
    };
    // Vent de la souris : position et vitesse du pointeur (lissées), le souffle faiblit avec la distance
    const wind = { x: -9999, y: -9999, vx: 0, vy: 0, last: 0 };
    const RADIUS = 140;
    const onMove = (e) => {
      const now = performance.now();
      const dt = Math.max(16, now - wind.last);
      if (wind.last && now - wind.last < 120) {
        wind.vx = wind.vx * 0.5 + ((e.clientX - wind.x) / dt) * 16 * 0.5; // px par image (~16 ms)
        wind.vy = wind.vy * 0.5 + ((e.clientY - wind.y) / dt) * 16 * 0.5;
      }
      wind.x = e.clientX; wind.y = e.clientY; wind.last = now;
    };
    const tick = (t) => {
      ctx.clearRect(0, 0, w, h);
      wind.vx *= 0.9; wind.vy *= 0.9; // le souffle retombe quand la souris s'arrête
      const gust = Math.hypot(wind.vx, wind.vy);
      for (const p of items) {
        if (gust > 0.4) {
          const d = Math.hypot(p.x - wind.x, p.y - wind.y);
          if (d < RADIUS) {
            const f = (1 - d / RADIUS) ** 2 * (season === 'winter' ? 0.12 : 0.09); // flocons plus légers que les feuilles
            p.vx += wind.vx * f; p.wy += wind.vy * f;
            p.vr += (wind.vx > 0 ? 1 : -1) * f * 0.06; // ça tourbillonne un peu
          }
        }
        p.vx *= 0.96; p.wy *= 0.94; p.vr = p.vr * 0.98 + (p.vr > 0 ? 0.0004 : -0.0004);
        p.vx = Math.max(-10, Math.min(10, p.vx)); p.wy = Math.max(-7, Math.min(7, p.wy));
        p.y += p.vy + p.wy; p.sway += 0.012; p.x += Math.sin(p.sway) * 0.45 + p.vx; p.rot += p.vr;
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20; // sorti sur un côté : revient de l'autre
        if (p.y > h + 12) Object.assign(p, make(true), { y: -12 });
        else if (p.y < -60) p.y = -60;
        draw(p, t);
      }
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis); };
  }, [mode]); // relancé si la saison choisie change
  return <canvas ref={canvas} className="seasonal-decor" aria-hidden="true" />;
}
