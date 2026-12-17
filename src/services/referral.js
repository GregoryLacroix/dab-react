// Lien de parrainage (/?parrain=CODE) : le code est gardé dans ce navigateur pour être proposé dans le panier.
// Stockage facultatif : s'il est indisponible (navigation privée stricte…), le client saisit le code à la main.
const KEY = 'dab.referral';

export function rememberReferral(search) {
  const code = new URLSearchParams(search).get('parrain') ?? new URLSearchParams(search).get('ref');
  if (!code || !/^[A-Za-z]{1,10}-[A-Za-z0-9]{4}$/.test(code)) return;
  try { localStorage.setItem(KEY, code.toUpperCase()); } catch { /* stockage indisponible */ }
}

export function storedReferral() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function forgetReferral() {
  try { localStorage.removeItem(KEY); } catch { /* stockage indisponible */ }
}
