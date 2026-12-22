// Clé anonyme du navigateur pour le vote du prochain motif : un vote par navigateur, sans compte ni cookie de suivi.
// Gardée dans le stockage local ; s'il est indisponible (navigation privée stricte), une clé pour la visite seulement.
const KEY = 'dab-voter';
let fallback = null;
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export function voterKey() {
  try {
    let k = localStorage.getItem(KEY);
    if (!/^[a-f0-9]{32}$/.test(k ?? '')) { k = random(); localStorage.setItem(KEY, k); }
    return k;
  } catch {
    fallback ??= random();
    return fallback;
  }
}
