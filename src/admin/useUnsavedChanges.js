import { useEffect, useRef } from 'react';

const MESSAGE = 'Vous avez des modifications non enregistrées. Quitter la page sans les enregistrer ?';
// Partagé avec la recherche rapide (qui change de page sans passer par un lien)
const state = { dirty: false };

/** true si l'on peut quitter la page (rien à enregistrer, ou la personne confirme) */
export function confirmLeave() {
  return !state.dirty || window.confirm(MESSAGE);
}

/**
 * Formulaires longs du back-office : prévient avant de quitter la page avec des modifications non enregistrées
 * (clic sur un lien du site, recherche rapide, fermeture ou rechargement de l'onglet) et enregistre avec Ctrl + S (⌘ + S).
 * Le bouton « précédent » du navigateur n'est pas intercepté (le routeur du site ne le permet pas).
 */
export default function useUnsavedChanges(dirty, onSave) {
  const save = useRef(onSave);
  save.current = onSave;

  useEffect(() => {
    state.dirty = dirty;
    return () => { state.dirty = false; };
  }, [dirty]);

  // Fermeture / rechargement de l'onglet : le navigateur affiche sa propre question
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  // Clic sur un lien interne vers une autre page : on demande avant (écouteur en capture, avant le routeur)
  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.getAttribute('href'), window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // ancre sur la même page
      if (!window.confirm(MESSAGE)) { e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [dirty]);

  // Ctrl + S / ⌘ + S : enregistrer au lieu de « Enregistrer la page sous… »
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); save.current?.(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
