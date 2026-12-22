// Notifications du back-office sur cet appareil : abonnement auprès du navigateur (Web Push) et du serveur.
// Le service worker du site (public/sw.js) reçoit les notifications et les affiche.
import { api } from '../services/api.js';

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

/**
 * Ce que permet cet appareil :
 *  - 'ok' : notifications possibles ;
 *  - 'ios-install' : iPhone/iPad hors appli (Apple ne les permet qu'une fois le site ajouté à l'écran d'accueil) ;
 *  - 'unsupported' : navigateur trop ancien ou navigation privée.
 */
export function pushSupport() {
  if (typeof window === 'undefined') return 'unsupported';
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok';
  return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
}

/** Nom lisible de l'appareil (« iPhone – Safari ») pour la liste des appareils abonnés */
export function deviceLabel() {
  const ua = navigator.userAgent;
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (isIos() && !/iPhone/.test(ua)) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'PC Windows' : /Linux/.test(ua) ? 'Linux' : 'Appareil';
  const browser = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'navigateur';
  return `${device} – ${browser}${isStandalone() ? ' (appli)' : ''}`;
}

async function registration() {
  // Le site enregistre déjà /sw.js en production ; on s'en assure ici (enregistrer deux fois est sans effet)
  const reg = (await navigator.serviceWorker.getRegistration('/')) || (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;
  return reg;
}

function keyBytes(base64url) {
  const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '='));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Abonnement du navigateur sur cet appareil (ou null) */
export async function currentSubscription() {
  if (pushSupport() !== 'ok') return null;
  const reg = await navigator.serviceWorker.getRegistration('/');
  return reg ? reg.pushManager.getSubscription() : null;
}

/**
 * Active les notifications ici : demande l'autorisation (fenêtre du navigateur), s'abonne et prévient le serveur.
 * Doit être appelé depuis un geste de l'utilisateur (toucher un bouton), sinon Safari refuse.
 * @returns l'abonnement enregistré par le serveur ({ topics, … })
 */
export async function enablePush(publicKey, topics) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(permission === 'denied'
      ? 'Les notifications sont bloquées pour ce site : autorisez-les dans les réglages du navigateur (ou de l’iPhone), puis réessayez.'
      : 'Autorisation non donnée.');
  }
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  // Clé du serveur changée (app:push:keys --force) : l'ancien abonnement ne peut plus servir
  if (sub && sub.options?.applicationServerKey) {
    const current = new Uint8Array(sub.options.applicationServerKey);
    const wanted = keyBytes(publicKey);
    if (current.length !== wanted.length || current.some((b, i) => b !== wanted[i])) { await sub.unsubscribe(); sub = null; }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  return api.push.subscribe({ ...sub.toJSON(), topics, label: deviceLabel() });
}

/** Désactive les notifications ici (navigateur et serveur) */
export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await api.push.unsubscribe(sub.endpoint).catch(() => {});
  await sub.unsubscribe();
}

/** À l'ouverture du back-office : redonne au serveur l'abonnement de cet appareil (clés renouvelées par le navigateur, compte changé…) */
export async function refreshPush() {
  try {
    if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return;
    const sub = await currentSubscription();
    if (!sub) return;
    const state = await api.push.lookup(sub.endpoint);
    if (state.subscribed) await api.push.subscribe({ ...sub.toJSON(), label: deviceLabel() });
  } catch { /* sans conséquence */ }
}
