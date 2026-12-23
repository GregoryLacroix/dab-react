// Mode vacances côté site (même calcul que SiteContent::vacation() côté API) : dates en heure de Paris, incluses.
// state = off | upcoming (annonce avant la fermeture) | closed ; pause = panier en pause (commandes refusées par l'API)
const parisToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const shift = (ymd, days) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function vacationState(content, today = parisToday()) {
  const v = { from: '', to: '', mode: 'delay', announceDays: 7, message: '', messageEn: '', ...(content?.vacation ?? {}) };
  const off = { state: 'off', ...v, reopens: '', pause: false, lastOrderDay: '' };
  if (!content?.features?.vacation || !v.from || !v.to || v.to < v.from) return off;
  if (today > v.to || today < shift(v.from, -Number(v.announceDays || 0))) return off;
  const closed = today >= v.from;
  return { ...off, state: closed ? 'closed' : 'upcoming', reopens: shift(v.to, 1), lastOrderDay: shift(v.from, -1), pause: closed && v.mode === 'pause' };
}

/** « 1 août », « 16 August » */
export const vacationDate = (ymd, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));
