import { useEffect, useState } from 'react';

// « Annuler » à la place de « Êtes-vous sûre ? » : l'action se voit tout de suite, et un bandeau propose de revenir en arrière
// pendant quelques secondes.
// - Suppression : l'élément disparaît de l'écran, mais l'appel au serveur (commit) n'a lieu qu'à la fin du délai ; Annuler le
//   fait réapparaître sans que rien n'ait été supprimé. Quitter le back-office envoie les suppressions en attente tout de suite.
// - Action déjà faite (refuser un avis…) : pas de commit, Annuler lance l'action inverse (onUndo).
const DELAY = 6000;
let toasts = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l(toasts));
let seq = 0;

function finish(id, { undo = false } = {}) {
  const t = toasts.find((x) => x.id === id);
  if (!t) return;
  clearTimeout(t.timer);
  toasts = toasts.filter((x) => x.id !== id);
  emit();
  if (undo) { t.onUndo?.(); return; }
  if (t.commit) {
    Promise.resolve().then(t.commit).catch(() => {
      t.onUndo?.(); // le serveur a refusé : l'élément revient à l'écran
      notify(`${t.message} : échec, rien n’a été modifié.`);
    });
  }
}

/** Programme une action annulable ; renvoie son identifiant */
export function scheduleUndo({ message, commit, onUndo, delay = DELAY }) {
  const id = ++seq;
  toasts = [...toasts, { id, message, commit, onUndo, delay, undoable: true, timer: setTimeout(() => finish(id), delay) }];
  emit();
  return id;
}

/** Simple message (sans Annuler) */
export function notify(message, delay = 5000) {
  const id = ++seq;
  toasts = [...toasts, { id, message, delay, undoable: false, timer: setTimeout(() => finish(id), delay) }];
  emit();
}

/** Envoie tout de suite les actions en attente (départ du back-office, fermeture de l'onglet) */
export function flushUndo() {
  [...toasts].forEach((t) => finish(t.id));
}

// Bandeau en bas de l'écran (au-dessus de la barre du téléphone), monté une fois dans AdminLayout
export function UndoToaster() {
  const [list, setList] = useState(toasts);
  useEffect(() => {
    listeners.add(setList);
    window.addEventListener('pagehide', flushUndo);
    return () => { listeners.delete(setList); window.removeEventListener('pagehide', flushUndo); flushUndo(); };
  }, []);
  if (!list.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-3 md:bottom-6" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="pointer-events-auto relative flex w-full max-w-md items-center gap-3 overflow-hidden rounded-xl bg-black px-4 py-3 text-sm text-white shadow-lg">
          <span className="flex-1">{t.message}</span>
          {t.undoable && <button type="button" className="rounded-md px-2 py-1 font-semibold text-amber-300 hover:bg-white/10" onClick={() => finish(t.id, { undo: true })}>Annuler</button>}
          <button type="button" className="rounded-md px-1.5 text-white/60 hover:text-white" aria-label="Fermer" onClick={() => finish(t.id)}>✕</button>
          <span className="undo-bar absolute bottom-0 left-0 h-0.5 bg-amber-300" style={{ animationDuration: `${t.delay}ms` }} aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}
