import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductImage from './ProductImage.jsx';
import Button from './Button.jsx';
import { soldOut } from '../../services/stock.js';
import { useCart } from '../../context/CartContext.jsx';
import { cover } from '../../store/store.js';
import FavoriteButton from '../FavoriteButton.jsx';
import { isCustomizable, isLetterProduct, isMandalaProduct } from '../../services/custom.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { useContent } from '../../store/store.js';
import { flyToCart, rememberProduct } from '../../services/motion.js';
import QuickView from '../QuickView.jsx';

export default function ProductCard({ product: raw }) {
  const { t, l, loc, money } = useI18n();
  const product = loc(raw); // nom traduit si l'API le fournit
  const { add } = useCart();
  const ref = useRef(null);
  const img = cover(product);
  const second = product.images?.[1]?.src; // 2e photo : apparaît au survol (souris uniquement), chargée seulement au premier survol
  const [peek, setPeek] = useState(false);
  const siteContent = useContent();
  const features = siteContent.features ?? {};
  const animations = features.animations !== false;
  const [quick, setQuick] = useState(false); // aperçu rapide ouvert
  rememberProduct(raw); // la fiche pourra s'afficher tout de suite au clic
  const addWithFlight = async () => {
    if (animations) await flyToCart(ref.current?.querySelector('.pcard__media img'));
    add(raw);
  };

  // Inclinaison 3D qui suit la souris (souris uniquement, pas au toucher)
  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
    ref.current.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
  };
  const leave = () => {
    ref.current.style.setProperty('--rx', '0deg');
    ref.current.style.setProperty('--ry', '0deg');
  };

  return (
    <article className="pcard" ref={ref} onPointerMove={move} onPointerEnter={(e) => { if (second && e.pointerType === 'mouse') setPeek(true); }} onPointerLeave={leave}>
      <Link to={l(`/produits/${product.id}`)} className="pcard__media">
        <ProductImage tone={img.tone} src={img.src} label={product.name} />
        {peek && second && <span className="pcard__alt" aria-hidden="true"><ProductImage src={second} label="" /></span>}
        {soldOut(product) && <span className="sold-badge">{t('product.soldOut')}</span>}
        {!soldOut(product) && raw.mystery && <span className="sold-badge mystery-badge">🎁 {t('mystery.badge')}</span>}
      </Link>
      <FavoriteButton productId={product.id} name={product.name} />
      {features.quickView !== false && (
        <button type="button" className="pcard__quick" onClick={() => setQuick(true)} aria-haspopup="dialog">{t('qv.open')}<span className="sr-only"> : {product.name}</span></button>
      )}
      {quick && <QuickView product={raw} onClose={() => setQuick(false)} />}
      <div className="pcard__body">
        <h3><Link to={l(`/produits/${product.id}`)}>{product.name}</Link></h3>
        <p className="price">{money(product.price)}</p>
        {soldOut(product)
          ? <span className="pcard__status">{t('product.soldOutNote')}</span>
          : isMandalaProduct(raw, siteContent)

            ? <Button variant="ghost" to={l(`/mon-mandala?taille=${product.id}`)}>{t('md.create')}</Button>

          : isLetterProduct(raw, siteContent)
            ? <Button variant="ghost" to={l(`/mon-prenom-en-galets?taille=${product.id}`)}>{t('ns.create')}</Button>

          : isCustomizable(raw)
            ? <Button variant="ghost" to={l(`/produits/${product.id}`)}>{raw.mystery ? t('mystery.cta') : t('custom.cta')}</Button>
            : <Button variant="ghost" onClick={addWithFlight}>{t('product.add')}</Button>}
      </div>
    </article>
  );
}
