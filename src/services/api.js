// Client de l'API REST Symfony (voir dab-api/README.md). Toutes les requêtes du site et du back-office passent ici.
const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');
/** Adresse de l'API (ex. images servies avec les en-têtes CORS) */
export const apiBase = BASE;
const TOKEN_KEY = 'dab-token';

// Langue du site (réglée par I18nProvider) : envoyée à l'API dans l'en-tête Accept-Language, et utilisée pour les messages d'erreur d'ici
let lang = 'fr';
export const setApiLang = (l) => { lang = l; };
const MESSAGES = {
  fr: { generic: 'Une erreur est survenue.', network: 'Serveur injoignable. Vérifiez votre connexion et réessayez.' },
  en: { generic: 'Something went wrong.', network: 'Server unreachable. Check your connection and try again.' },
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? MESSAGES[lang].generic);
    this.status = status;                  // 0 = API injoignable
    this.code = body?.error;               // "validation_failed", "email_not_verified", "invalid_credentials", "conflict"…
    this.violations = body?.violations ?? {}; // { champ: "message" } pour les erreurs de formulaire (HTTP 422)
  }
}

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* stockage indisponible */ } };

/** { "customer.name": "…" } -> { name: "…" } (rename = correspondances de noms de champs) */
export function fieldErrors(err, rename = {}) {
  const out = {};
  for (const [k, v] of Object.entries(err?.violations ?? {})) out[rename[k] ?? k] = v;
  return out;
}

async function send(path, { method = 'GET', body, query, form } = {}) {
  const url = new URL(BASE + path);
  Object.entries(query ?? {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });
  const headers = { Accept: 'application/json', 'Accept-Language': lang };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(url, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError(0, { error: 'network', message: MESSAGES[lang].network });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && data?.error === 'invalid_token') {
      setToken(null); // session expirée : on prévient l'application
      window.dispatchEvent(new Event('dab:auth-expired'));
    }
    throw new ApiError(res.status, data);
  }
  return data;
}

// Téléchargement d'un fichier (facture PDF) : même authentification que le reste de l'API, mais la réponse est un Blob
async function download(path) {
  const headers = { 'Accept-Language': lang };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(BASE + path, { headers });
  } catch {
    throw new ApiError(0, { error: 'network', message: MESSAGES[lang].network });
  }
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return res.blob();
}

// Nombre de requêtes en cours : la barre de chargement (NetworkBar) écoute l'évènement "dab:network"
let pending = 0;
async function request(path, options) {
  pending += 1;
  window.dispatchEvent(new CustomEvent('dab:network', { detail: pending }));
  try {
    return await send(path, options);
  } finally {
    pending -= 1;
    window.dispatchEvent(new CustomEvent('dab:network', { detail: pending }));
  }
}

export const api = {
  // --- Authentification
  register: (d) => request('/api/auth/register', { method: 'POST', body: d }),     // { name, email, password, confirm }
  // --- Devis de fresque : formulaire public (FormData avec photos), page du devis (clé reçue par e-mail), gestion admin
  quotes: {
    create: (form) => request('/api/quotes', { method: 'POST', form }),                                   // { reference, message }
    get: (token) => request(`/api/quotes/${token}`),                                                       // devis + { payable }
    checkout: (token) => request(`/api/quotes/${token}/checkout`, { method: 'POST' }),                     // { checkoutUrl } (acompte, ou solde quand il est demandé)
    publicInvoice: (token, kind) => download(`/api/quotes/${token}/invoice/${kind}`),                       // facture PDF (Blob) : kind = deposit | balance
    list: (q = {}) => request('/api/quotes', { query: q }),                                               // admin
    update: (ref, body) => request(`/api/quotes/${ref}`, { method: 'PATCH', body }),                       // admin : statut, note, montant…
    send: (ref, body) => request(`/api/quotes/${ref}/send`, { method: 'POST', body }),                     // admin : envoie le devis au client
    remove: (ref) => request(`/api/quotes/${ref}`, { method: 'DELETE' }),                                  // admin
    requestBalance: (ref, message) => request(`/api/quotes/${ref}/request-balance`, { method: 'POST', body: { message } }), // admin : fresque terminée
    invoice: (ref, kind) => download(`/api/quotes/${ref}/invoice/${kind}`),                                // admin : facture PDF (Blob), kind = deposit | balance
  },
  forgotPassword: (email) => request('/api/auth/forgot-password', { method: 'POST', body: { email } }),          // lien de réinitialisation par e-mail
  resetPassword: (data) => request('/api/auth/reset-password', { method: 'POST', body: data }),               // { token, password, confirm }
  resendVerification: (email) => request('/api/auth/resend-verification', { method: 'POST', body: { email } }),
  // Renvoie l'utilisateur { id, name, email, roles, isAdmin, verified, twoFactor }, OU { challenge } si la double authentification est
  // activée : aucun jeton n'est remis avant la saisie du code (verifyTwoFactor).
  async login(email, password) {
    const res = await request('/api/auth/login', { method: 'POST', body: { email, password } });
    if (res.challenge) return { challenge: res.challenge };
    setToken(res.token);
    return res.user;
  },
  // 2e étape de la connexion : code à 6 chiffres de l'application, ou code de secours
  async verifyTwoFactor(challenge, code) {
    const res = await request('/api/auth/2fa/verify', { method: 'POST', body: { challenge, code } });
    setToken(res.token);
    return res.user;
  },
  // Gestion de la double authentification (page Mon compte)
  twoFactor: {
    status: () => request('/api/auth/2fa'),                                                          // { enabled, enabledAt, recoveryCodesLeft }
    setup: (password) => request('/api/auth/2fa/setup', { method: 'POST', body: { password } }),      // { secret, otpauthUrl }
    enable: (code) => request('/api/auth/2fa/enable', { method: 'POST', body: { code } }),             // { recoveryCodes }
    disable: (password, code) => request('/api/auth/2fa/disable', { method: 'POST', body: { password, code } }),
    recoveryCodes: (password, code) => request('/api/auth/2fa/recovery-codes', { method: 'POST', body: { password, code } }), // { recoveryCodes }
  },
  async logout() {
    try { await request('/api/auth/logout', { method: 'POST' }); } finally { setToken(null); }
  },
  me: () => request('/api/auth/me'),

  // --- Connexion avec Google / Facebook : le navigateur change de page (pas d'appel AJAX), puis revient sur /connexion/retour#token=…
  oauth: {
    providers: () => request('/api/auth/oauth/providers'),                                   // { providers: [{ id: 'google', label: 'Google' }] } (seulement ceux configurés)
    startUrl: (provider) => `${BASE}/api/auth/oauth/${provider}/start?lang=${lang}`,       // adresse vers laquelle envoyer le navigateur
    async complete(token) {                                                                  // jeton reçu au retour -> profil de la personne
      setToken(token);
      try { return await request('/api/auth/me'); } catch (err) { setToken(null); throw err; }
    },
  },

  // --- Droits RGPD de la personne connectée
  account: {
    favorites: () => request('/api/auth/me/favorites'),                                      // { ids, items: [produit…] }
    addFavorite: (id) => request(`/api/auth/me/favorites/${id}`, { method: 'PUT' }),
    removeFavorite: (id) => request(`/api/auth/me/favorites/${id}`, { method: 'DELETE' }),
    orders: () => request('/api/auth/me/orders'),                                            // mes commandes : { items: [commande…] }
    quotes: () => request('/api/auth/me/quotes'),
    referral: () => request('/api/auth/me/referral'),
    certificates: () => request('/api/auth/me/certificates'),
    progress: () => request('/api/auth/me/progress'),
    collection: () => request('/api/auth/me/collection'),                        // « Ma collection » : { enabled, pebbles, since, items, badges }
    // Rappel des dates importantes : { enabled, max, data: [{ id, label, day, month, daysBefore, next }] }
    reminders: () => request('/api/auth/me/reminders'),
    addReminder: (body) => request('/api/auth/me/reminders', { method: 'POST', body }),
    updateReminder: (id, body) => request(`/api/auth/me/reminders/${id}`, { method: 'PUT', body }),
    removeReminder: (id) => request(`/api/auth/me/reminders/${id}`, { method: 'DELETE' }),                                        // carnets de suivi : { enabled, data }                                // certificats d'authenticité : { enabled, data }                                        // parrainage : { enabled, code, settings, referred, rewards }                                            // mes devis de fresque : { items: [devis… + token] }
    export: () => request('/api/auth/me/export'),                                          // copie de mes données
    remove: (credentials) => request('/api/auth/me', { method: 'DELETE', body: credentials }), // supprimer mon compte : { password } (ou { email } pour un compte Google/Facebook)
  },

  // --- Boutique (listes : { data, meta: { page, perPage, total, pageCount } })
  products: {
    list: (q = {}) => request('/api/products', { query: q }),      // { category, q, page, perPage, published (admin) }
    get: (id) => request(`/api/products/${id}`),
    colors: () => request('/api/products/colors'),                  // pastilles du filtre par couleur : { data: [{ key, count }] }
    related: (id, limit = 4) => request(`/api/products/${id}/related`, { query: { limit } }), // « Vous aimerez aussi » : { data }
    create: (p) => request('/api/products', { method: 'POST', body: p }),
    update: (id, p) => request(`/api/products/${id}`, { method: 'PATCH', body: p }),
    remove: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),
  },
  categories: {
    list: () => request('/api/categories', { query: { perPage: 100 } }),
    create: (name, nameEn = '') => request('/api/categories', { method: 'POST', body: { name, translations: { en: { name: nameEn } } } }),
    rename: (id, name, nameEn = '') => request(`/api/categories/${id}`, { method: 'PATCH', body: { name, translations: { en: { name: nameEn } } } }),
    remove: (id) => request(`/api/categories/${id}`, { method: 'DELETE' }),
  },
  orders: {
    // shippingMethod (colissimo | relay | letter) et relayPoint { id, name, address, postalCode, city, country } : choisis au panier
    create: ({ customer, items, acceptTerms, reminderConsent = false, giftWrap = false, giftMessage = '', codes = [], country, shippingMethod, relayPoint }) => request('/api/orders', { method: 'POST', body: { customer, acceptTerms, reminderConsent, giftWrap, giftMessage, codes, country, shippingMethod, relayPoint, items: items.map((i) => ({ productId: i.id, qty: i.qty, custom: i.custom ?? undefined })) } }),
    list: (q = {}) => request('/api/orders', { query: q }),         // admin : { status, q, page, perPage }
    get: (ref) => request(`/api/orders/${ref}`),
    // extra (« expédiée ») : { tracking: { carrier, number, url }, notify } -> suivi enregistré et e-mail au client
    setStatus: (ref, status, extra = {}) => request(`/api/orders/${ref}/status`, { method: 'PATCH', body: { status, ...extra } }),
    // Paiement Stripe : create() renvoie { …commande, checkoutUrl } ; au retour de Stripe, checkoutStatus() dit où en est le paiement
    checkoutStatus: (sessionId) => request(`/api/payments/checkout/${encodeURIComponent(sessionId)}`), // { id, status, paid, refunded, total, customer: { email } }
    creditNote: (ref, refundId) => download(`/api/orders/${ref}/credit-note${refundId ? `?refund=${refundId}` : ''}`), // avoir PDF (Blob) : commande remboursée, ou remboursement partiel n° refundId
    invoice: (ref) => download(`/api/orders/${ref}/invoice`),                                // facture PDF (Blob) de ma commande (ou de n'importe laquelle pour un admin)
    // admin : sans détail = remboursement total (ou du solde) ; détail { items: [{ index, qty }], other, reason, restock } = remboursement partiel
    refund: (ref, detail) => request(`/api/orders/${ref}/refund`, detail ? { method: 'POST', body: detail } : { method: 'POST' }),
    setNote: (ref, note) => request(`/api/orders/${ref}/note`, { method: 'PUT', body: { note } }),   // admin : note privée sur la commande
  },

  // --- Ateliers de peinture : sessions à venir, réservation (paiement Stripe), liste d'attente, annulation, gestion (admin)
  workshops: {
    list: () => request('/api/workshops'),                                                        // { data: [...] } sessions à venir
    get: (id) => request(`/api/workshops/${id}`),
    book: (id, body) => request(`/api/workshops/${id}/book`, { method: 'POST', body }),           // { customer, adults, children, acceptTerms } -> { …commande, checkoutUrl }
    waitlist: (id, body) => request(`/api/workshops/${id}/waitlist`, { method: 'POST', body }),   // { name, email, seats }
    cancelMine: (ref) => request(`/api/account/workshops/${ref}/cancel`, { method: 'POST' }),      // « Mon compte » : annulation jusqu'à 48 h avant (remboursement)
    adminList: (past = false) => request('/api/admin/workshops', { query: past ? { past: 1 } : {} }),
    create: (body) => request('/api/admin/workshops', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/workshops/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/workshops/${id}`, { method: 'DELETE' }),
    cancelSession: (id) => request(`/api/admin/workshops/${id}/cancel`, { method: 'POST' }),    // -> { refunded, failed: [CMD-…] }
    participants: (id) => request(`/api/admin/workshops/${id}/participants`),                    // { bookings: [...], waitlist: [...] }
  },

  // --- Droit de rétractation : demande de retour (« Mon compte ») et traitement (admin, page Retours)
  returns: {
    // { kind: 'withdrawal' | 'damage', items: [{ index, qty }], reason } ; avec des photos (article abîmé) : envoi en FormData
    request: (ref, body, photos = []) => {
      if (!photos.length) return request(`/api/account/orders/${ref}/return`, { method: 'POST', body });
      const form = new FormData();
      form.append('kind', body.kind);
      form.append('items', JSON.stringify(body.items));
      form.append('reason', body.reason ?? '');
      photos.forEach((file) => form.append('photos[]', file));
      return request(`/api/account/orders/${ref}/return`, { method: 'POST', form });
    },
    refundWithoutReturn: (id, body) => request(`/api/admin/returns/${id}/refund-without-return`, { method: 'POST', body }), // article abîmé : { note, other }
    count: () => request('/api/admin/returns/count'),                                              // { new } : pastille du menu
    list: (open = true) => request('/api/admin/returns', { query: { open: open ? 1 : 0 } }),       // { data, openCount }
    accept: (id, note) => request(`/api/admin/returns/${id}/accept`, { method: 'POST', body: { note } }),
    refuse: (id, note) => request(`/api/admin/returns/${id}/refuse`, { method: 'POST', body: { note } }),
    refund: (id, body) => request(`/api/admin/returns/${id}/refund`, { method: 'POST', body }),     // { restock, other }
  },

  // --- Back-office « Clients » (admin, lecture seule)
  // --- Vote du prochain motif : public (clé du navigateur = un vote) et back-office
  polls: {
    overview: (voter) => request('/api/polls', { query: { voter } }),                              // { enabled, poll, history }
    vote: (id, body) => request(`/api/polls/${id}/vote`, { method: 'POST', body }),               // { option, voter } -> résultats
    subscribe: (id, body) => request(`/api/polls/${id}/subscribe`, { method: 'POST', body }),     // { voter, email, consent }
    adminList: () => request('/api/admin/polls'),                                                 // { enabled, data }
    create: (body) => request('/api/admin/polls', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/polls/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/polls/${id}`, { method: 'DELETE' }),
    announce: (id, productId) => request(`/api/admin/polls/${id}/announce`, { method: 'POST', body: { productId } }), // { sent, data }
  },
  // --- Ma collection (back-office) : nombre de clients par badge, derniers bons offerts
  collection: { stats: () => request('/api/admin/collection') },
  // --- Galet message : rédaction par l'acheteur (lien signé /message/ecrire/{ref}/{clé}), page du destinataire, back-office
  giftMessages: {
    compose: (ref, key) => request(`/api/gift-messages/compose/${ref}/${key}`),                  // { reference, state, settings, defaultFromName, items, message, token }
    save: (ref, key, data) => {                                                                   // { fromName, toName, text, audio (Blob), audioSeconds, removeAudio }
      const form = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v === undefined || v === null) return;
        if (k === 'audio') form.append('audio', v, `message.${(v.type || '').includes('mp4') ? 'm4a' : (v.type || '').includes('ogg') ? 'ogg' : 'webm'}`);
        else form.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
      });
      return request(`/api/gift-messages/compose/${ref}/${key}`, { method: 'POST', form });
    },
    remove: (ref, key) => request(`/api/gift-messages/compose/${ref}/${key}`, { method: 'DELETE' }),
    composeAudioUrl: (ref, key, v = '') => `${BASE}/api/gift-messages/compose/${ref}/${key}/audio${v ? `?v=${encodeURIComponent(v)}` : ''}`,
    get: (token) => request(`/api/gift-messages/${encodeURIComponent(token)}`),                 // public : { fromName, toName, text, audio, createdAt, canThank }
    audioUrl: (token) => `${BASE}/api/gift-messages/${encodeURIComponent(token)}/audio`,
    thank: (token, body) => request(`/api/gift-messages/${encodeURIComponent(token)}/thanks`, { method: 'POST', body }), // { text, name }
    adminList: (q = {}) => request('/api/admin/gift-messages', { query: q }),                    // { enabled, data, meta }
  },
  progress: {
    get: (token) => request(`/api/progress/${encodeURIComponent(token)}`),             // public : carnet (lien secret)
    adminList: (q = {}) => request('/api/admin/progress', { query: q }),                // { enabled, data, meta }
    lookup: (ref) => request('/api/admin/progress/lookup', { query: { ref } }),         // { reference, kind, title, customer, book }
    add: (d) => {                                                                       // { ref, step, message, notify, photo } -> carnet
      const form = new FormData();
      for (const [k, v] of Object.entries(d)) if (v !== null && v !== undefined && v !== '') form.append(k, v instanceof File ? v : String(v));
      return request('/api/admin/progress/entries', { method: 'POST', form });
    },
    update: (id, body) => request(`/api/admin/progress/entries/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/progress/entries/${id}`, { method: 'DELETE' }),
    notify: (id) => request(`/api/admin/progress/entries/${id}/notify`, { method: 'POST' }),
    rename: (id, title) => request(`/api/admin/progress/${id}`, { method: 'PUT', body: { title } }),
  },
  pebbleOfMonth: {
    current: () => request('/api/pebble-of-the-month'),                                    // public : { enabled, data: galet du mois en cours | null }
    adminList: () => request('/api/admin/pebble-of-the-month'),                             // { enabled, currentMonth, data }
    create: (body) => request('/api/admin/pebble-of-the-month', { method: 'POST', body }),  // { month, productId, title, titleEn, story, storyEn }
    update: (id, body) => request(`/api/admin/pebble-of-the-month/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/pebble-of-the-month/${id}`, { method: 'DELETE' }),
  },
  withdrawals: {
    send: (body) => request('/api/withdrawals', { method: 'POST', body }),                  // « Renoncer au contrat ici » -> déclaration enregistrée
    adminList: (q = {}) => request('/api/admin/withdrawals', { query: q }),                 // { data, meta } ; q = { status: new|handled, page }
    setHandled: (id, handled) => request(`/api/admin/withdrawals/${id}`, { method: 'PATCH', body: { handled } }),
  },
  reminders: {
    stats: () => request('/api/admin/reminders'),                        // { enabled, total, users, soon }
    test: () => request('/api/admin/reminders/test', { method: 'POST' }), // e-mail de test à l'admin
  },
  giftFinder: {
    suggest: (body) => request('/api/gift-finder', { method: 'POST', body }), // { picks, budget, personalized } -> { enabled, fallback, data }
  },
  certificates: {
    get: (code) => request(`/api/certificates/${encodeURIComponent(code)}`),          // public : page du certificat
    adminList: (q = {}) => request('/api/admin/certificates', { query: q }),            // { enabled, settings, data, meta }
    update: (id, body) => request(`/api/admin/certificates/${id}`, { method: 'PUT', body }),
    issue: (order) => request('/api/admin/certificates/issue', { method: 'POST', body: { order } }),
  },
  travelers: {
    list: () => request('/api/travelers'),                                             // public : { enabled, data: [galets + points] }
    summary: () => request('/api/travelers/summary'),                                  // accueil : { enabled, pebbles, km, cities, sightings, latest }
    get: (code) => request(`/api/travelers/${encodeURIComponent(code)}`),              // public : galet + découvertes
    found: (code, d) => {                                                              // public : « J'ai trouvé ce galet » (multipart)
      const form = new FormData();
      for (const [k, v] of Object.entries(d)) if (v !== null && v !== undefined && v !== '') form.append(k, v instanceof File ? v : String(v));
      return request(`/api/travelers/${encodeURIComponent(code)}/sightings`, { method: 'POST', form });
    },
    adminList: () => request('/api/admin/travelers'),
    create: (body) => request('/api/admin/travelers', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/travelers/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/travelers/${id}`, { method: 'DELETE' }),
    sightings: (pending = false) => request('/api/admin/travelers/sightings', { query: pending ? { pending: 1 } : {} }),
    moderate: (id, body) => request(`/api/admin/travelers/sightings/${id}`, { method: 'PATCH', body }),
    removeSighting: (id) => request(`/api/admin/travelers/sightings/${id}`, { method: 'DELETE' }),
  },
  ricochet: {
    info: () => request('/api/ricochet'),                                                          // { enabled, month, leaderboard, mine, lastMonth, … }
    throw: (power) => request('/api/ricochet/throw', { method: 'POST', body: { power } }),          // { skips, best, rank, throwsLeft, record }
    admin: () => request('/api/admin/ricochet'),                                                   // { enabled, settings, month, leaderboard, winners }
    resend: (month, rank) => request('/api/admin/ricochet/resend', { method: 'POST', body: { month, rank } }), // { sent, email, error }
  },
  hiddenPebble: {
    info: () => request('/api/hidden-pebble'),                                                     // { enabled, winners, amount, minOrder, remaining, weekEnds, hint, mine }
    here: (page, id) => request('/api/hidden-pebble/here', { query: id ? { page, id } : { page } }), // { here, x, y, token, remaining }
    claim: (token, lang) => request('/api/hidden-pebble/claim', { method: 'POST', body: { token, lang } }), // { code, amount, minOrder, endsAt }
    admin: () => request('/api/admin/hidden-pebble'),                                              // { enabled, settings, pages, current, finds }
    resend: (week, rank) => request('/api/admin/hidden-pebble/resend', { method: 'POST', body: { week, rank } }), // { sent, email, error }
  },
  referral: {
    admin: () => request('/api/admin/referral'),                                          // { enabled, settings, data: [commandes de filleuls] }
  },
  customerPhotos: {
    list: (q = {}) => request('/api/customer-photos', { query: q }),                     // public : { enabled, data, meta } ; q = { page, perPage, productId }
    mine: () => request('/api/customer-photos/mine'),                                    // client : { enabled, eligible, products, data }
    send: ({ photo, caption, productId, consent }) => {
      const form = new FormData();
      form.append('photo', photo);
      form.append('caption', caption ?? '');
      if (productId) form.append('productId', String(productId));
      form.append('consent', consent ? '1' : '0');
      return request('/api/customer-photos', { method: 'POST', form });
    },
    removeOwn: (id) => request(`/api/customer-photos/${id}`, { method: 'DELETE' }),
    adminList: (q = {}) => request('/api/admin/customer-photos', { query: q }),
    moderate: (id, status) => request(`/api/admin/customer-photos/${id}`, { method: 'PATCH', body: { status } }),
    reply: (id, reply) => request(`/api/admin/customer-photos/${id}/reply`, { method: 'PUT', body: { reply } }), // réponse de l'artiste (vide = effacée)
    remove: (id) => request(`/api/admin/customer-photos/${id}`, { method: 'DELETE' }),
  },
  blog: {
    list: (page = 1, perPage = 12) => request('/api/blog', { query: { page, perPage } }),  // public : { enabled, data: [résumés], meta }
    get: (slug) => request(`/api/blog/${encodeURIComponent(slug)}`),                       // public : article + « more »
    adminList: () => request('/api/admin/blog'),
    adminGet: (id) => request(`/api/admin/blog/${id}`),
    create: (body) => request('/api/admin/blog', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/blog/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/blog/${id}`, { method: 'DELETE' }),
  },
  agenda: {
    list: () => request('/api/agenda'),                                                 // public : { enabled, data: [événements à venir] }
    adminList: (past = false) => request('/api/admin/agenda', { query: past ? { past: 1 } : {} }),
    create: (body) => request('/api/admin/agenda', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/agenda/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/agenda/${id}`, { method: 'DELETE' }),
  },
  activity: {
    list: (q = {}) => request('/api/admin/activity', { query: q }),               // journal : { category, q, page, perPage } -> { data, meta }
  },
  customers: {
    summary: () => request('/api/admin/customers/summary'),                       // { total, newThisMonth, withOrders }
    list: (q = {}) => request('/api/admin/customers', { query: q }),               // { q, sort: recent|oldest|name, page, perPage }
    get: (id) => request(`/api/admin/customers/${id}`),                            // fiche : … + orders[]
    saveNote: (email, note) => request('/api/admin/customer-notes', { method: 'PUT', body: { email, note } }), // note privée sur le client (vide = supprimée)
  },

  // --- Contact (public) et messages reçus (admin)
  contact: { send: (f) => request('/api/contact', { method: 'POST', body: f }) },
  messages: {
    list: (q = {}) => request('/api/messages', { query: q }),       // { read: 0|1, q, page, perPage }
    setRead: (id, read) => request(`/api/messages/${id}`, { method: 'PATCH', body: { read } }),
    remove: (id) => request(`/api/messages/${id}`, { method: 'DELETE' }),
  },

  // --- Avis clients : lecture publique, dépôt (acheteur connecté) et modération (admin)
  stockAlert: (productId, email) => request(`/api/products/${productId}/stock-alert`, { method: 'POST', body: { email } }), // « prévenez-moi »
  // Tableau de production (commandes payées à fabriquer)
  production: {
    list: () => request('/api/admin/production'),                                                   // { progress, data: [{ id, customer, items, stage, days… }] }
    move: (ref, stage) => request(`/api/admin/production/${ref}`, { method: 'PATCH', body: { stage } }), // todo | drying | varnish | ready
  },
  // Réponses toutes faites (messages, avis, photos de clients) : jamais visibles du public
  replyTemplates: {
    list: () => request('/api/admin/reply-templates'),                                          // { data: [{ id, title, body, kinds }] }
    save: (items) => request('/api/admin/reply-templates', { method: 'PUT', body: { items } }),  // remplace toute la liste
  },
  // Notifications du back-office sur cet appareil (appli « Atelier »)
  push: {
    info: () => request('/api/admin/push'),                                                                            // { configured, publicKey, topics: [{ key, label }], devices }
    subscribe: (body) => request('/api/admin/push/subscriptions', { method: 'POST', body }),                          // { endpoint, keys, topics?, label? }
    lookup: (endpoint) => request('/api/admin/push/subscriptions/lookup', { method: 'POST', body: { endpoint } }),   // { subscribed, topics }
    unsubscribe: (endpoint) => request('/api/admin/push/subscriptions', { method: 'DELETE', body: { endpoint } }),
    removeDevice: (id) => request(`/api/admin/push/subscriptions/${id}`, { method: 'DELETE' }),
    test: (endpoint) => request('/api/admin/push/test', { method: 'POST', body: { endpoint } }),                     // { ok, status }
  },
  adminBadges: () => request('/api/admin/badges'),                                                                    // admin : { messages, reviews, returns, quotes, stockAlerts }
  stockAlertCounts: () => request('/api/products/stock-alerts'),                                                     // admin
  faq: {
    list: () => request('/api/faq', { query: { perPage: 100 } }),                              // { data }
    adminList: (q = {}) => request('/api/admin/faq', { query: q }),
    create: (body) => request('/api/admin/faq', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/faq/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/faq/${id}`, { method: 'DELETE' }),
  },
  newsletter: {
    subscribe: (email, website = '') => request('/api/newsletter', { method: 'POST', body: { email, website } }),   // public, double confirmation par e-mail
    summary: () => request('/api/newsletter/admin/summary'),                                                       // admin : { confirmed, pending, campaigns }
    subscribers: (q = {}) => request('/api/newsletter/admin/subscribers', { query: q }),                           // admin : { status, q, page, perPage }
    removeSubscriber: (id) => request(`/api/newsletter/admin/subscribers/${id}`, { method: 'DELETE' }),
    send: (body) => request('/api/newsletter/admin/campaigns', { method: 'POST', body }),                          // mode: 'test' | 'send'
    cancel: (id) => request(`/api/newsletter/admin/campaigns/${id}/cancel`, { method: 'POST' }),
  },
  orderTrack: ({ reference, email }) => request('/api/orders/track', { method: 'POST', body: { reference, email } }), // page publique de suivi
  // --- Frais de port (par poids et par zone)
  shipping: {
    info: () => request('/api/shipping'),                                                        // { enabled, zones: [{ name, countries, freeFrom }] }
    quote: ({ country, items, codes }) => request('/api/shipping/quote', { method: 'POST', body: { country, codes, items: items.map((i) => ({ productId: i.id, qty: i.qty })) } }), // { enabled, methods: [{ id, shipping, zone, freeFrom }], … }
    adminGet: () => request('/api/admin/shipping'),
    adminSave: (body) => request('/api/admin/shipping', { method: 'PUT', body }),
  },
  // --- Codes promo, cartes cadeau
  codes: {
    check: ({ codes, items, email }) => request('/api/codes/check', { method: 'POST', body: { codes, email, items: items.map((i) => ({ productId: i.id, qty: i.qty })) } }), // { promo, gift, discount }
  },
  giftCards: {
    buy: (body) => request('/api/gift-cards', { method: 'POST', body }),                         // { checkoutUrl }
    checkoutStatus: (sessionId) => request(`/api/gift-cards/checkout/${sessionId}`),            // { paid, amount, buyerEmail, recipientEmail }
    adminList: (q = {}) => request('/api/admin/gift-cards', { query: q }),                      // admin
    adminUpdate: (id, status) => request(`/api/admin/gift-cards/${id}`, { method: 'PATCH', body: { status } }),
  },
  promos: {
    list: (q = {}) => request('/api/admin/promo-codes', { query: q }),                          // admin
    create: (body) => request('/api/admin/promo-codes', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/promo-codes/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/promo-codes/${id}`, { method: 'DELETE' }),
  },
  // --- Galerie de réalisations
  realisations: {
    list: () => request('/api/realisations', { query: { perPage: 100 } }),                     // { data }
    adminList: (q = {}) => request('/api/admin/realisations', { query: q }),
    create: (body) => request('/api/admin/realisations', { method: 'POST', body }),
    update: (id, body) => request(`/api/admin/realisations/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/api/admin/realisations/${id}`, { method: 'DELETE' }),
  },
  reviews: {
    featured: () => request('/api/reviews/featured'),                                          // accueil : { data: [avis + productId, productName], summary }
    list: (productId, q = {}) => request(`/api/products/${productId}/reviews`, { query: q }),   // { data, meta, summary }
    mine: (productId) => request(`/api/products/${productId}/reviews/mine`),                    // { eligible, reason, review }
    create: (productId, body) => request(`/api/products/${productId}/reviews`, { method: 'POST', body }), // { rating, title, body }
    removeOwn: (id) => request(`/api/reviews/${id}`, { method: 'DELETE' }),
    adminList: (q = {}) => request('/api/admin/reviews', { query: q }),                         // { status, q, page, perPage }
    adminUpdate: (id, body) => request(`/api/admin/reviews/${id}`, { method: 'PATCH', body }),  // { status?, reply? }
    adminRemove: (id) => request(`/api/admin/reviews/${id}`, { method: 'DELETE' }),
  },

  // --- Contenu du site et slider
  content: {
    get: () => request('/api/content'),
    save: (content) => request('/api/content', { method: 'PUT', body: content }),
    reset: () => request('/api/content/reset', { method: 'POST' }),
  },
  slider: {
    get: () => request('/api/slider'),                               // { settings, products }
    save: (settings) => request('/api/slider', { method: 'PUT', body: settings }),
  },

  // --- Photos et tableau de bord (admin)
  staging: {
    scenes: () => request('/api/admin/staging-scenes'),                                           // { data: [{ id, name, src, x, y, size, light, active }] }
    save: (items) => request('/api/admin/staging-scenes', { method: 'PUT', body: { items } }),
  },
  uploadFile: (src) => download(`/api/admin/upload-file?src=${encodeURIComponent(src)}`), // photo déjà envoyée, en Blob (outil de détourage)
  upload: (file) => { const form = new FormData(); form.append('file', file); return request('/api/uploads', { method: 'POST', form }); },
  stats: () => request('/api/admin/stats'),
  adminSearch: (q) => request('/api/admin/search', { query: { q } }),            // recherche rapide : { orders, customers, products, quotes }
  todo: () => request('/api/admin/todo'),                                      // « À faire aujourd'hui » : { items: [{ id, emoji, title, detail, count, to, tone }] }
  accountingCsv: (month) => download(`/api/admin/accounting.csv?month=${encodeURIComponent(month)}`), // export comptable d'un mois (Blob CSV)
  accounting: (year) => request(`/api/admin/accounting${year ? `?year=${year}` : ''}`),       // { year, years, months[], quarters[], total } en euros
  accountingCsvFor: (period) => download(`/api/admin/accounting.csv?${new URLSearchParams(period)}`), // { month: '2026-11' } | { quarter: '2026-T4' } | { year: '2026' }
  analyticsPdf: (period = '30') => download(`/api/admin/analytics/pdf?period=${encodeURIComponent(period)}`), // statistiques en PDF (Blob)
  analytics: (period = '30') => request('/api/admin/analytics', { query: { period } }), // statistiques détaillées (tableau de bord)
};
