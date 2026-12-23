import { useEffect, useState } from 'react';
import ProductImage from './ui/ProductImage.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Barre d'achat collante (téléphone, option « stickyBuy ») : apparaît quand le vrai bouton « Ajouter au panier » est sorti de
// l'écran, et disparaît quand il revient (ou près du pied de page).
export default function StickyBuyBar({ target, product, image, onAdd, label }) {
  const { money } = useI18n();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return undefined;
    let buttonVisible = true;
    let footerVisible = false;
    const update = () => setShow(!buttonVisible && !footerVisible && el.getBoundingClientRect().top < 0); // bouton passé au-dessus
    const io = new IntersectionObserver(([e]) => { buttonVisible = e.isIntersecting; update(); });
    io.observe(el);
    const footer = document.querySelector('.footer');
    const fo = footer ? new IntersectionObserver(([e]) => { footerVisible = e.isIntersecting; update(); }) : null;
    if (footer) fo.observe(footer);
    window.addEventListener('scroll', update, { passive: true });
    return () => { io.disconnect(); fo?.disconnect(); window.removeEventListener('scroll', update); };
  }, [target]);
  return (
    <div className={`sticky-buy ${show ? 'is-visible' : ''}`} aria-hidden={!show}>
      <span className="sticky-buy__img"><ProductImage src={image} label="" sizes="56px" /></span>
      <span className="sticky-buy__text"><strong>{product.name}</strong><span>{money(product.price)}</span></span>
      <button type="button" className="btn btn--primary sticky-buy__btn" onClick={onAdd} tabIndex={show ? 0 : -1}>{label}</button>
    </div>
  );
}
