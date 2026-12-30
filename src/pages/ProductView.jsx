import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Carousel from '../components/ui/Carousel.jsx';
import RichText from '../components/RichText.jsx';
import { plainText } from '../services/markdown.js';
import Button from '../components/ui/Button.jsx';
import { soldOut } from '../services/stock.js';
import { ProductViewSkeleton } from '../components/ui/Loaders.jsx';
import { NotFoundView, ServerErrorView } from '../components/ui/ErrorPages.jsx';
import Trust from '../components/ui/Trust.jsx';
import StockAlertForm from '../components/StockAlertForm.jsx';
import ProductReviews from '../components/ProductReviews.jsx';
import ProductPhotos from '../components/ProductPhotos.jsx';
import RelatedProducts from '../components/RelatedProducts.jsx';
import FavoriteButton from '../components/FavoriteButton.jsx';
import { PebbleOfMonthBadge } from '../components/PebbleOfMonth.jsx';
import CustomizeFields from '../components/CustomizeFields.jsx';
import { isCustomizable, isLetterProduct, isMandalaProduct } from '../services/custom.js';
import { api } from '../services/api.js';
import useSeo, { SITE_URL, absoluteUrl } from '../services/seo.js';
import useQuery from '../services/useQuery.js';
import { cover, useContent } from '../store/store.js';
import { flyToCart, productPreview } from '../services/motion.js';
import RealSize from '../components/RealSize.jsx';
import RecentlyViewed from '../components/RecentlyViewed.jsx';
import StickyBuyBar from '../components/StickyBuyBar.jsx';
import { rememberViewed } from '../services/recent.js';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Caractéristiques renseignées (taille, largeur, hauteur, épaisseur, poids), formatées selon la langue
export function productSpecs(p, t, lang) {
  const n = (v) => Number(v).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 });
  const rows = [];
  if (p.sizeLabel) rows.push([t('pview.size'), p.sizeLabel]);
  if (p.heightCm) rows.push([t('pview.height'), `${n(p.heightCm)} cm`]);
  if (p.widthCm) rows.push([t('pview.width'), `${n(p.widthCm)} cm`]);
  if (p.depthCm) rows.push([t('pview.depth'), `${n(p.depthCm)} cm`]);
  if (p.weightG) rows.push([t('pview.weight'), p.weightG >= 1000 ? `${n(p.weightG / 1000)} kg` : `${n(p.weightG)} g`]);
  return rows;
}

export default function ProductView() {
  const { id } = useParams();
  const { t, l, loc, money, lang } = useI18n();
  const { add } = useCart();
  const [custom, setCustom] = useState({ name: '', color: '', theme: '', note: '' }); // options choisies pour une pièce personnalisable
  const [customErrors, setCustomErrors] = useState({});
  useEffect(() => { setCustom({ name: '', color: '' }); setCustomErrors({}); }, [id]); // autre produit : on repart de zéro
  const { data: fetched, error, loading, reload } = useQuery(() => api.products.get(id), [id]);
  // Déjà vu dans la boutique : affiché tout de suite (transition fluide), remplacé par la réponse de l'API dès qu'elle arrive
  const raw = fetched ?? (error ? null : productPreview(id));
  const product = raw ? loc(raw) : raw; // textes traduits si l'API les fournit
  const buyRef = useRef(null); // vrai bouton « Ajouter au panier » (la barre collante apparaît quand il sort de l'écran)
  useEffect(() => { if (fetched) rememberViewed(fetched); }, [fetched]); // « Vus récemment »
  // Avis publiés (note moyenne pour les moteurs de recherche, liste sous la fiche) : un échec n'empêche pas d'afficher le produit
  const reviewsQ = useQuery(() => api.reviews.list(id), [id]);
  const reviews = reviewsQ.data;
  const photos = (product?.images ?? []).filter((i) => i.src).map((i) => absoluteUrl(i.src));
  const specs = product ? productSpecs(product, t, lang) : [];
  useSeo(product ? {
    title: product.name,
    description: plainText(product.description),
    path: `/produits/${product.id}`,
    image: photos[0],
    type: 'product',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Product', name: product.name, description: plainText(product.description), sku: String(product.id),
          image: photos.length ? photos : undefined,
          width: product.widthCm ? { '@type': 'QuantitativeValue', value: product.widthCm, unitCode: 'CMT' } : undefined,
          height: product.heightCm ? { '@type': 'QuantitativeValue', value: product.heightCm, unitCode: 'CMT' } : undefined,
          depth: product.depthCm ? { '@type': 'QuantitativeValue', value: product.depthCm, unitCode: 'CMT' } : undefined,
          weight: product.weightG ? { '@type': 'QuantitativeValue', value: product.weightG, unitCode: 'GRM' } : undefined,
          aggregateRating: reviews?.summary?.count > 0 ? { '@type': 'AggregateRating', ratingValue: reviews.summary.average, reviewCount: reviews.summary.count, bestRating: 5, worstRating: 1 } : undefined,
          review: reviews?.data?.slice(0, 5).map((r) => ({ '@type': 'Review', author: { '@type': 'Person', name: r.author }, datePublished: r.createdAt.slice(0, 10), name: r.title || undefined, reviewBody: r.body, reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 } })),
          brand: { '@type': 'Brand', name: 'Les galets d’Ambre' },
          offers: { '@type': 'Offer', url: `${SITE_URL}${l(`/produits/${product.id}`)}`, priceCurrency: 'EUR', price: String(product.price), availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition' } },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('crumb.home'), item: `${SITE_URL}${l('/')}` },
          { '@type': 'ListItem', position: 2, name: t('crumb.shop'), item: `${SITE_URL}${l('/produits')}` },
          { '@type': 'ListItem', position: 3, name: product.name, item: `${SITE_URL}${l(`/produits/${product.id}`)}` },
        ] },
      ],
    },
  } : { title: error?.status === 404 ? t('pview.seoNotFound') : t('pview.seoProduct'), noindex: true });

  // Ajout au panier : une pièce personnalisable exige d'abord les options demandées
  const siteContent = useContent();
  const features = siteContent.features ?? {};
  const animations = features.animations !== false;
  const photoEl = () => document.querySelector('.pview .carousel__slide img.pimg');
  const addToCart = async () => {
    if (!isCustomizable(raw)) {
      if (animations) await flyToCart(photoEl());
      return add(raw);
    }
    const errs = {};
    const name = custom.name.trim();
    if (raw.customName && !name) errs.name = t('custom.errName');
    if (raw.customColors?.length > 0 && !custom.color) errs.color = t('custom.errColor');
    if (raw.mystery && !custom.theme) errs.theme = t('mystery.errTheme');
    setCustomErrors(errs);
    if (Object.keys(errs).length) return undefined;
    if (animations) await flyToCart(photoEl());
    return add(raw, {
      name: raw.customName ? name : null, color: raw.customColors?.length > 0 ? custom.color : null,
      ...(raw.mystery ? { theme: custom.theme, note: custom.note.trim() || null } : {}),
    });
  };

  if (loading && !product) return <ProductViewSkeleton />;
  if (error || !product) {
    // 404 : produit supprimé, retiré de la vente ou adresse erronée ; sinon l'API ne répond pas correctement
    if (!error || error.status === 404) {
      return <NotFoundView title={t('pview.notFoundTitle')} text={t('pview.notFoundText')} />;
    }
    return <ServerErrorView error={error} onRetry={reload} />;
  }
  const images = product.images?.length ? product.images : [cover(product)];
  return (
    <section className="section">
      <div className="container pview">
        <Carousel key={product.id} images={images} label={t('carousel.photos', { name: product.name })} />
        <div className="pview__info">
          <Link to={l('/produits')} className="back">{t('pview.back')}</Link>
          <div className="pview__title"><h1>{product.name}</h1><FavoriteButton productId={product.id} name={product.name} className="fav--inline" /></div>
          <p className="price price--lg">{money(product.price)}</p>
          <PebbleOfMonthBadge productId={product.id} />
          {product.description && <RichText source={product.description} className="richtext pview__desc" />}
          {specs.length > 0 && (
            <dl className="specs" aria-label={t('pview.specs')}>
              {specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          {features.realSize !== false && <RealSize product={product} />}
          {soldOut(product)
            ? <>
                <p className="notice" role="status"><strong>{t('product.soldOut')}</strong> — {t('product.soldOutText')}</p>
                <StockAlertForm productId={product.id} />
                <Button to={l('/produits')} variant="ghost">{t('cart.seeShop')}</Button>
              </>
            : <>
                {isCustomizable(raw) && <CustomizeFields product={raw} value={custom} onChange={(v) => { setCustom(v); setCustomErrors({}); }} errors={customErrors} />}
                {isCustomizable(raw) && !raw.mystery && features.mandala !== false && <p className="md-hint"><Link to={l('/mon-mandala')}>✨ {t('md.productHint')}</Link></p>}
                {isMandalaProduct(raw, siteContent)
                  ? <><p className="md-hint">{t('md.productIntro')}</p><span ref={buyRef} className="pview__buy"><Button to={l(`/mon-mandala?taille=${product.id}`)}>{t('md.create')}</Button></span></>
                  : isLetterProduct(raw, siteContent)
                  ? <><p className="md-hint">{t('ns.productIntro', { price: money(product.price) })}</p><span ref={buyRef} className="pview__buy"><Button to={l(`/mon-prenom-en-galets?taille=${product.id}`)}>{t('ns.create')}</Button></span></>
                  : <span ref={buyRef} className="pview__buy"><Button onClick={addToCart}>{t('product.add')}</Button></span>}<Trust variant="list" />
                {features.stickyBuy !== false && !isMandalaProduct(raw, siteContent) && !isLetterProduct(raw, siteContent) && <StickyBuyBar target={buyRef} product={product} image={cover(product).src}
                  onAdd={() => (isCustomizable(raw) ? buyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) : addToCart())}
                  label={isCustomizable(raw) ? t('sticky.choose') : t('product.add')} />}
              </>}
        </div>
      </div>
      <RelatedProducts productId={product.id} />
      <RecentlyViewed excludeId={product.id} />
      {reviews && (
        <div className="container">
          <ProductPhotos productId={product.id} />
          <ProductReviews productId={product.id} first={reviews} onChanged={reviewsQ.reload} />
        </div>
      )}
    </section>
  );
}
