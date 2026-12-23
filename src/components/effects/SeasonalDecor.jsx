import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../services/motion.js';

// Touche de saison (option « seasonal ») : quelques flocons en hiver, pétales au printemps, feuilles en automne.
// Très discret : peu d'éléments, lents, derrière rien de cliquable ; arrêté si l'onglet est caché ou si le visiteur
// préfère moins d'animations. Rien en été ni hors des périodes.
export function seasonFor(date = new Date()) {
  const md = (date.getMonth() + 1) * 100 + date.getDate(); // 1225 = 25 décembre
  if (md >= 1201 || md <= 110) return 'winter';
  if (md >= 320 && md <= 531) return 'spring';
  if (md >= 1001 && md <= 1120) return 'autumn';
  return null;
}

const STYLE = {
  winter: { colors: ['#ffffff', '#eef4fb', '#dde9f5'], shape: 'flake', speed: [0.35, 0.8] },
  spring: { colors: ['#f7c6d0', '#fbd9e1', '#f3b3c3', '#fff0f3'], shape: 'petal', speed: [0.4, 0.9] },
  autumn: { colors: ['#e0893a', '#c9642b', '#e8b04a', '#b5552a'], shape: 'leaf', speed: [0.5, 1.0] },
};

export default function SeasonalDecor() {
  const canvas = useRef(null);
  useEffect(() => {
    const season = seasonFor();
    if (!season || prefersReducedMotion()) return undefined;
    const c = canvas.current;
    const ctx = c.getContext('2d');
    const style = STYLE[season];
    let w = 0; let h = 0; let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => { w = window.innerWidth; h = window.innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const count = w < 700 ? 14 : 24;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const make = (top) => ({ x: rnd(0, w), y: top ? rnd(-h, 0) : rnd(0, h), r: rnd(3, season === 'winter' ? 5 : 7), vy: rnd(...style.speed), sway: rnd(0, Math.PI * 2),
      rot: rnd(0, Math.PI * 2), vr: rnd(-0.02, 0.02), color: style.colors[Math.floor(Math.random() * style.colors.length)] });
    const items = Array.from({ length: count }, () => make(false));
    const draw = (p) => {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 0.85; ctx.fillStyle = p.color;
      if (style.shape === 'flake') {
        ctx.shadowColor = 'rgba(90,110,140,.35)'; ctx.shadowBlur = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * (style.shape === 'leaf' ? 1.6 : 1.3), p.r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of items) {
        p.y += p.vy; p.sway += 0.012; p.x += Math.sin(p.sway) * 0.45; p.rot += p.vr;
        if (p.y > h + 12) Object.assign(p, make(true), { y: -12 });
        draw(p);
      }
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  return <canvas ref={canvas} className="seasonal-decor" aria-hidden="true" />;
}
