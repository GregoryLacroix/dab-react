import { useEffect, useRef } from 'react';
import logo from '../assets/logo.svg';
import logoSvg from '../assets/logo.svg?raw';
import { useContent } from '../store/store.js';

// Logo de l'accueil. Option « heroInteractive » (souris uniquement, et pas si le visiteur a demandé moins d'animations) :
// le logo est inséré en SVG et ses points colorés s'écartent doucement au passage du pointeur, puis reviennent.
// Sinon : simple image, comme avant.
const RADIUS = 130; // zone d'influence, en unités du dessin (le logo fait 800 de côté)
const PUSH = 34;    // écart maximal

const canPlay = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function HeroLogo({ alt, area }) {
  const enabled = useContent().features?.heroInteractive !== false && canPlay();
  const box = useRef(null);

  useEffect(() => {
    if (!enabled || !box.current) return undefined;
    const svg = box.current.querySelector('svg');
    if (!svg) return undefined;
    svg.removeAttribute('width'); svg.removeAttribute('height');
    const dots = [...svg.querySelectorAll('circle[r="15"]')].map((el) => ({ el, x: +el.getAttribute('cx'), y: +el.getAttribute('cy') }));
    const zone = area?.current ?? box.current;
    let frame = 0;
    let last = null;
    const apply = () => {
      frame = 0;
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const px = last ? ((last.x - r.left) / r.width) * 800 : -9999;
      const py = last ? ((last.y - r.top) / r.height) * 800 : -9999;
      for (const d of dots) {
        const dx = d.x - px;
        const dy = d.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < RADIUS && dist > 0.01) {
          const f = (1 - dist / RADIUS) ** 2 * PUSH;
          d.el.style.transform = `translate(${(dx / dist) * f}px, ${(dy / dist) * f}px)`;
        } else if (d.el.style.transform) d.el.style.transform = '';
      }
    };
    const move = (e) => { if (e.pointerType !== 'mouse') return; last = { x: e.clientX, y: e.clientY }; if (!frame) frame = requestAnimationFrame(apply); };
    const leave = () => { last = null; if (!frame) frame = requestAnimationFrame(apply); };
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerleave', leave);
    return () => { zone.removeEventListener('pointermove', move); zone.removeEventListener('pointerleave', leave); cancelAnimationFrame(frame); };
  }, [enabled, area]);

  if (!enabled) return <img className="hero__logo" src={logo} alt={alt} width="500" height="500" decoding="async" />;
  return <div ref={box} className="hero__logo hero__logo--live" role="img" aria-label={alt}
    dangerouslySetInnerHTML={{ __html: logoSvg.replace(/<title[^>]*>.*?<\/title>/s, '').replace(/ role="img" aria-labelledby="t"/, ' aria-hidden="true" focusable="false"') }} />;
}
