import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import { routeOf, toFrench } from '../i18n/routes.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Galet caché (option « hiddenPebble ») : à chaque page vue, on demande au serveur si le galet de la semaine est ici.
// Si oui, un mini galet peint se pose dans la zone de contenu, à la position tirée par le serveur. Un clic : confettis,
// puis le bon d'achat (client connecté) ou une invitation à se connecter. Réponses gardées 5 minutes par adresse.
const cache = new Map();
const TTL = 5 * 60 * 1000;
// Pages où le galet peut se cacher (mêmes clés que le serveur) : pas de requête ailleurs
const PAGES = new Set(['home', 'shop', 'product', 'faq', 'contact', 'giftCard', 'gallery', 'workshops', 'about', 'blog', 'agenda', 'customerPhotos', 'travelers']);
const COLORS = ['#c1c8e4', '#b2decf', '#dbe9c5', '#f8d4bc', '#f6b2af', '#f4979f', '#e5a32e', '#3f9a8a'];

export function Pebble() {
  return (
    <svg viewBox="0 0 40 30" aria-hidden="true">
      <ellipse cx="20" cy="16" rx="17" ry="12" fill="#3f9a8a" stroke="#000" strokeWidth="1.6" />
      <ellipse cx="14" cy="11" rx="5" ry="2.4" fill="rgba(255,255,255,.35)" />
      {[[20, 16, 2.4], [12, 16, 1.6], [28, 16, 1.6], [20, 9.5, 1.6], [20, 22.5, 1.6], [14.5, 11, 1.1], [25.5, 21, 1.1], [25.5, 11, 1.1], [14.5, 21, 1.1]]
        .map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" />)}
    </svg>
  );
}

function Confetti({ x, y }) {
  return createPortal(
    <div className="hp-confetti" style={{ left: x, top: y }} aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => {
        const a = (i / 26) * Math.PI * 2;
        const d = 60 + (i % 5) * 18;
        return <span key={i} style={{ '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d - 40}px`, '--r': `${(i * 47) % 360}deg`, background: COLORS[i % COLORS.length], animationDelay: `${(i % 4) * 25}ms` }} />;
      })}
    </div>,
    document.body,
  );
}

export default function HiddenPebble() {
  const { pathname } = useLocation();
  const { t, l, lang, money } = useI18n();
  const { user } = useAuth();
  const enabled = !!useContent().features?.hiddenPebble;
  const [spot, setSpot] = useState(null);
  const [dialog, setDialog] = useState(null); // { state: 'login' | 'loading' | 'won' | 'error', … }
  const [burst, setBurst] = useState(null);
  const [copied, setCopied] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    setSpot(null);
    const route = enabled && !pathname.startsWith('/admin') ? routeOf(pathname) : null;
    if (!route || !PAGES.has(route.key)) return undefined;
    const key = `${route.key}|${route.param ?? ''}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) { setSpot(hit.value); return undefined; }
    let alive = true;
    api.hiddenPebble.here(route.key, route.param).then((r) => {
      const value = r?.here ? r : null;
      cache.set(key, { at: Date.now(), value });
      if (alive) setSpot(value);
    }).catch(() => {});
    return () => { alive = false; };
  }, [pathname, enabled]);

  useEffect(() => {
    if (!dialog) return undefined;
    const d = box.current;
    if (d && !d.open) d.showModal?.();
    return undefined;
  }, [dialog]);

  if (!spot) return null;

  const claim = async () => {
    setDialog({ state: 'loading' });
    try {
      const r = await api.hiddenPebble.claim(spot.token, lang);
      setDialog({ state: 'won', ...r });
      cache.forEach((v) => { if (v.value) v.value.remaining = Math.max(0, (v.value.remaining ?? 1) - 1); });
    } catch (e) {
      setDialog({ state: 'error', message: e.message });
    }
  };
  const found = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2, at: Date.now() });
    window.setTimeout(() => setBurst(null), 1300);
    if (spot.remaining <= 0) setDialog({ state: 'error', message: t('hp.full') });
    else if (!user) setDialog({ state: 'login' });
    else claim();
  };
  const close = () => { box.current?.close?.(); setDialog(null); setCopied(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(dialog.code); setCopied(true); } catch { /* copie impossible : le code reste affiché */ } };
  const back = encodeURIComponent(toFrench(pathname));
  const until = dialog?.endsAt ? new Date(dialog.endsAt).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return (
    <>
      <button type="button" className="hidden-pebble" style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={found} aria-label={t('hp.pebbleLabel')}>
        <Pebble />
      </button>
      {burst && <Confetti key={burst.at} x={burst.x} y={burst.y} />}
      {dialog && createPortal(
        <dialog ref={box} className="hp-dialog" aria-labelledby="hp-title" onCancel={(e) => { e.preventDefault(); close(); }}
          onClick={(e) => { if (e.target === box.current) close(); }}>
          <button type="button" className="qv__close" onClick={close} aria-label={t('hp.close')}>×</button>
          <div className="hp-dialog__art" aria-hidden="true"><Pebble /></div>
          {dialog.state === 'login' && (
            <>
              <h2 id="hp-title">{t('hp.foundTitle')}</h2>
              <p>{t('hp.loginText', { amount: money(spot.amount ?? 5) })}</p>
              <div className="hp-dialog__actions">
                <Link className="btn btn--primary" to={`${l('/connexion')}?retour=${back}`} onClick={close}>{t('hp.login')}</Link>
                <Link className="btn btn--ghost" to={l('/inscription')} onClick={close}>{t('hp.register')}</Link>
              </div>
              <p className="note">{t('hp.waits')}</p>
            </>
          )}
          {dialog.state === 'loading' && <><h2 id="hp-title">{t('hp.foundTitle')}</h2><p role="status">{t('hp.loading')}</p></>}
          {dialog.state === 'won' && (
            <>
              <h2 id="hp-title">{t('hp.wonTitle')}</h2>
              <p>{t('hp.wonText', { amount: money(dialog.amount) })}</p>
              <p className="hp-dialog__code">{dialog.code}</p>
              <button type="button" className="btn btn--ghost" onClick={copy}>{copied ? t('hp.copied') : t('hp.copy')}</button>
              <p className="note">{dialog.minOrder > 0 ? t('hp.termsMin', { min: money(dialog.minOrder), date: until }) : t('hp.terms', { date: until })}</p>
            </>
          )}
          {dialog.state === 'error' && (
            <>
              <h2 id="hp-title">{t('hp.foundTitle')}</h2>
              <p>{dialog.message}</p>
              <Link to={l('/galet-cache')} onClick={close}>{t('hp.rules')} →</Link>
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}
