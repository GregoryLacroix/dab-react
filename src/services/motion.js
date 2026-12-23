// Animations douces (option « animations ») : transitions entre les pages et galet qui « vole » jusqu'au panier.
// Rien ne bouge si le visiteur a demandé moins d'animations à son système, ou si le navigateur ne sait pas faire.
import { useEffect } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Produits déjà affichés (boutique, suggestions) : la fiche peut s'afficher tout de suite pendant la transition,
// sans attendre la réponse de l'API (les données de la liste sont celles de la fiche)
const previews = new Map();
export const rememberProduct = (p) => { if (p?.id) previews.set(String(p.id), p); };
export const productPreview = (id) => previews.get(String(id)) ?? null;

/**
 * Transitions entre les pages (View Transitions du navigateur) : fondu léger, et la photo d'un galet s'agrandit de sa carte
 * jusqu'à la fiche produit. Intercepte les clics sur les liens internes du site public (pas le back-office).
 */
export function usePageTransitions(enabled) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!enabled || typeof document.startViewTransition !== 'function' || prefersReducedMotion()) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith('/admin')) return;
      if (url.pathname === window.location.pathname) return; // même page (ancre, filtre) : navigation normale
      e.preventDefault(); // le lien React Router voit le clic « déjà traité » et ne navigue pas une deuxième fois
      // (depuis une fiche produit, sa grande photo porte déjà ce nom : pas de second élément du même nom)
      const photo = document.querySelector('.pview') ? null : a.closest('.pcard')?.querySelector('.pcard__media img');
      if (photo) photo.style.viewTransitionName = 'product-photo';
      const transition = document.startViewTransition(() => {
        flushSync(() => navigate(url.pathname + url.search + url.hash));
        window.scrollTo(0, 0);
      });
      transition.finished.finally(() => { if (photo) photo.style.viewTransitionName = ''; });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled, navigate]);
}

/**
 * Une miniature du galet glisse de sa photo jusqu'à l'icône du panier, qui fait un petit rebond.
 * @returns une promesse résolue à la fin de l'animation (tout de suite si elle n'a pas lieu)
 */
export function flyToCart(fromImg) {
  if (!fromImg || prefersReducedMotion() || typeof fromImg.animate !== 'function') return Promise.resolve();
  const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const target = [document.querySelector('.header__cart'), document.querySelector('.header__toggle')].find(visible);
  if (!target) return Promise.resolve();
  const from = fromImg.getBoundingClientRect();
  if (from.bottom < 0 || from.top > window.innerHeight) return Promise.resolve(); // photo hors de l'écran : pas d'envol
  const to = target.getBoundingClientRect();
  const size = Math.min(from.width, from.height, 220);
  const clone = document.createElement('img');
  clone.src = fromImg.currentSrc || fromImg.src;
  clone.alt = '';
  clone.className = 'fly-pebble';
  Object.assign(clone.style, { left: `${from.left + from.width / 2 - size / 2}px`, top: `${from.top + from.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  document.body.appendChild(clone);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const anim = clone.animate([
    { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 60}px) scale(.55) rotate(180deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(340deg)`, opacity: 0.6 },
  ], { duration: 650, easing: 'cubic-bezier(.45,.05,.4,1)' });
  return anim.finished.catch(() => {}).then(() => {
    clone.remove();
    target.classList.remove('is-bump');
    void target.offsetWidth; // relance l'animation de rebond
    target.classList.add('is-bump');
    setTimeout(() => target.classList.remove('is-bump'), 500);
  });
}
