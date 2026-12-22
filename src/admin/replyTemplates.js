// Réponses toutes faites : chargées une fois par visite du back-office, partagées par toutes les pages
import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

let cache = null;
let pending = null;
const listeners = new Set();

export function setReplyTemplates(list) {
  cache = list;
  listeners.forEach((l) => l(list));
}

/** Réponses proposées pour un endroit : 'messages' | 'reviews' | 'photos' (null = chargement) */
export function useReplyTemplates(kind) {
  const [list, setList] = useState(cache);
  useEffect(() => {
    listeners.add(setList);
    if (!cache && !pending) {
      pending = api.replyTemplates.list().then((r) => setReplyTemplates(r.data), () => setReplyTemplates([])).finally(() => { pending = null; });
    }
    return () => listeners.delete(setList);
  }, []);
  return list === null ? null : kind ? list.filter((t) => t.kinds.includes(kind)) : list;
}

/** Prénom pour {prenom} : « Marie Durand » → « Marie », « Julie D. » → « Julie » */
export const firstName = (name) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Remplace les repères {prenom}, {produit}, {boutique} ; un repère sans valeur disparaît proprement */
export function fillTemplate(body, vars = {}) {
  const values = { boutique: 'Les galets d’Ambre', ...vars };
  // « Merci {prenom} ! » sans prénom connu → « Merci ! » (l'espace devant le repère part avec lui)
  return body.replace(/( ?)\{(prenom|produit|boutique)\}/g, (_, space, k) => (values[k] ? space + values[k] : ''));
}
