import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import ProductImage from './ui/ProductImage.jsx';
import Button from './ui/Button.jsx';
import FavoriteButton from './FavoriteButton.jsx';
import { soldOut } from '../services/stock.js';
import { plainText } from '../services/markdown.js';
import { isCustomizable, isLetterProduct, isMandalaProduct } from '../services/custom.js';
import { useCart } from '../context/CartContext.jsx';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Aperçu rapide (option « quickView ») : depuis la boutique, les photos, le prix, la description et le bouton d'ajout,
// sans quitter la liste. Fenêtre <dialog> native : Échap ferme, le focus reste dedans puis revient sur la carte.
export default function QuickView({ product: raw, onClose }) {
  const { t, l, loc, money } = useI18n();
  const product = loc(raw);
  const { add } = useCart();
  const siteContent = useContent();
  const dialog = useRef(null);
  const [index, setIndex] = useState(0);
  const images = (product.images ?? []).filter((im) => im.src);
  const image = images[index] ?? product.images?.[0] ?? {};

  useEffect(() => {
    const d = dialog.current;
    const previous = document.activeElement;
    d?.showModal?.();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);

  const addAndClose = () => { add(raw); onClose(); };
  const step = (d) => setIndex((i) => (i + d + images.length) % images.length);

  return createPortal(
    <dialog ref={dialog} className="qv" aria-labelledby="qv-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}
      onKeyDown={(e) => { if (images.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName !== 'INPUT') step(e.key === 'ArrowLeft' ? -1 : 1); }}>
      <div className="qv__inner">
        <button type="button" className="qv__close" onClick={onClose} aria-label={t('qv.close')}>×</button>
        <div className="qv__media">
          <div className="qv__photo"><ProductImage tone={image.tone} src={image.src} label={product.name} sizes="(max-width: 760px) 90vw, 460px" /></div>
          {images.length > 1 && (
            <div className="qv__thumbs">
              {images.map((im, i) => (
                <button key={im.src} type="button" className={i === index ? 'is-active' : ''} onClick={() => setIndex(i)}
                  aria-label={t('qv.photo', { n: i + 1, total: images.length })} aria-current={i === index}>
                  <ProductImage src={im.src} label="" sizes="64px" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="qv__body">
          <h2 id="qv-title">{product.name}</h2>
          <p className="price">{money(product.price)}</p>
          {product.description && <p className="qv__desc">{plainText(product.description)}</p>}
          <div className="qv__actions">
            {soldOut(product)
              ? <span className="pcard__status">{t('product.soldOutNote')}</span>
              : isMandalaProduct(raw, siteContent)

                ? <Button to={l(`/mon-mandala?taille=${product.id}`)} onClick={onClose}>{t('md.create')}</Button>

              : isLetterProduct(raw, siteContent)
                ? <Button to={l(`/mon-prenom-en-galets?taille=${product.id}`)} onClick={onClose}>{t('ns.create')}</Button>

              : isCustomizable(raw)
                ? <Button to={l(`/produits/${product.id}`)} onClick={onClose}>{raw.mystery ? t('mystery.cta') : t('custom.cta')}</Button>
                : <Button onClick={addAndClose}>{t('product.add')}</Button>}
            <FavoriteButton productId={product.id} name={product.name} className="fav--inline" />
          </div>
          <Link to={l(`/produits/${product.id}`)} className="qv__more" onClick={onClose}>{t('qv.more')} →</Link>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
