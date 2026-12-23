import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ProductImage from './ProductImage.jsx';
import Button from './Button.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { cover, useContent } from '../../store/store.js';
import { maxQty } from '../../services/stock.js';
import { customSummary } from '../../services/custom.js';
import useQuery from '../../services/useQuery.js';
import { api } from '../../services/api.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';

// Mini-panier latéral : s'ouvre après « Ajouter au panier » (sauf sur la page du panier), se ferme avec Échap, un clic à côté ou un changement de page.
export default function CartDrawer() {
  const { t, l, loc, money, lang } = useI18n();
  const themes = useContent().mystery?.themes; // libellés des thèmes « galet mystère »
  const { items, total, count, drawer, closeDrawer, setQty, remove } = useCart();
  const { pathname } = useLocation();
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const onCartPage = pathname === l('/panier');
  const open = drawer && !onCartPage;
  // Jauge « livraison offerte » : seuil de la zone France (ou de la première zone qui en a un), si un seuil est réglé
  const [askedShipping, setAskedShipping] = useState(false); // chargé à la première ouverture seulement (aucune requête sinon)
  useEffect(() => { if (open) setAskedShipping(true); }, [open]);
  const shipQ = useQuery(() => (askedShipping ? api.shipping.info() : Promise.resolve(null)), [askedShipping]);
  const freeZone = shipQ.data?.enabled ? (shipQ.data.zones ?? []).filter((z) => Number(z.freeFrom) > 0).sort((a, b) => (b.countries?.includes('FR') ? 1 : 0) - (a.countries?.includes('FR') ? 1 : 0))[0] : null;

  useEffect(() => { closeDrawer(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    closeRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') { closeDrawer(); return; }
      if (e.key !== 'Tab') return;
      // le focus reste dans le panneau
      const f = panelRef.current?.querySelectorAll('a[href], button:not([disabled])');
      if (!f?.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  return (
    <div className="drawer" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDrawer(); }}>
      <aside className="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" ref={panelRef}>
        <header className="drawer__head">
          <h2 id="drawer-title">{t('drawer.title')}{count > 0 && <span className="badge">{count}</span>}</h2>
          <button type="button" className="drawer__close" ref={closeRef} onClick={closeDrawer} aria-label={t('drawer.close')}>×</button>
        </header>
        {items.length === 0 ? (
          <p className="drawer__empty">{t('cart.emptyTitle')}</p>
        ) : (
          <ul className="drawer__list">
            {items.map((raw) => {
              const item = loc(raw);
              const img = cover(item);
              return (
                <li key={raw.key ?? item.id} className="drawer__item">
                  <Link to={l(`/produits/${item.id}`)} className="drawer__thumb" tabIndex={-1} aria-hidden="true"><ProductImage tone={img.tone} src={img.src} label="" sizes="80px" /></Link>
                  <div className="drawer__info">
                    <strong><Link to={l(`/produits/${item.id}`)}>{item.name}</Link></strong>
                    {raw.custom && <small>{customSummary(raw, t, lang, themes)}</small>}
                    <span>{money(item.price)}</span>
                    <div className="drawer__qty">
                      <button type="button" onClick={() => setQty(raw.key, item.qty - 1)} disabled={item.qty <= 1} aria-label={`− ${item.name}`}>−</button>
                      <span aria-live="polite">{item.qty}</span>
                      <button type="button" onClick={() => setQty(raw.key, item.qty + 1)} disabled={item.qty >= maxQty(item)} aria-label={`+ ${item.name}`}>+</button>
                      <button type="button" className="drawer__remove" onClick={() => remove(raw.key)}>{t('cart.remove')}</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <footer className="drawer__foot">
          {freeZone && count > 0 && (() => {
            const goal = Number(freeZone.freeFrom);
            const left = Math.max(0, Math.round((goal - total) * 100) / 100);
            return (
              <div className="free-ship" role="status">
                <p>{left > 0 ? t('drawer.freeLeft', { amount: money(left) }) : t('drawer.freeDone')} <span className="free-ship__zone">{t('drawer.freeZone', { zone: freeZone.name })}</span></p>
                <span className="free-ship__bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} /></span>
              </div>
            );
          })()}
          <p className="drawer__total"><span>{t('cart.total')}</span><strong>{money(total)}</strong></p>
          <Button to={l('/panier')}>{t('drawer.view')}</Button>
          <button type="button" className="drawer__continue" onClick={closeDrawer}>{t('cart.continue')}</button>
        </footer>
      </aside>
    </div>
  );
}
