import { Fragment, useRef } from 'react';
import Button from '../components/ui/Button.jsx';
import ProductCard from '../components/ui/ProductCard.jsx';
import { ProductSkeleton, SliderSkeleton } from '../components/ui/Loaders.jsx';
import ProductSlider from '../components/ui/ProductSlider.jsx';
import Reveal from '../components/effects/Reveal.jsx';
import SplitWords from '../components/effects/SplitWords.jsx';
import FeaturedReviews from '../components/FeaturedReviews.jsx';
import Trust from '../components/ui/Trust.jsx';
import Announcement from '../components/ui/Announcement.jsx';
import NextMarket from '../components/NextMarket.jsx';
import PollTeaser from '../components/PollTeaser.jsx';
import HiddenPebbleTeaser from '../components/HiddenPebbleTeaser.jsx';
import RicochetTeaser from '../components/RicochetTeaser.jsx';
import GiftFinderTeaser from '../components/GiftFinderTeaser.jsx';
import PebbleOfMonth from '../components/PebbleOfMonth.jsx';
import { homeSections } from '../services/defaultContent.js';
import TravelersTeaser from '../components/TravelersTeaser.jsx';
import HomePhotos from '../components/HomePhotos.jsx';
import Marquee from '../components/effects/Marquee.jsx';
import PaintStory from '../components/effects/PaintStory.jsx';
import WaveDivider from '../components/effects/WaveDivider.jsx';
import useScrollVar from '../hooks/useScrollVar.js';
import HeroLogo from '../components/HeroLogo.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo, { SITE_NAME, SITE_URL } from '../services/seo.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

export default function Home() {
  const { t, l, lang } = useI18n();
  const { hero, marquee, story, storyView, latest, blocks: allBlocks, contact, features, homeSections: savedSections, seo } = useContent();
  // Demandes de devis désactivées dans le back-office : on retire les boutons qui mènent à /devis
  const quotesOff = features?.quotes === false;
  const toQuote = (to) => /^\/devis\/?$/.test(to ?? '');
  const blocks = quotesOff ? allBlocks.filter((b) => !toQuote(b.to)) : allBlocks;
  useSeo({
    // Description pour Google (Contenu du site → Référencement), sinon texte par défaut : courte, l'essentiel en premier
    description: (lang === 'en' ? seo?.descriptionEn : seo?.description) || t('seo.defaultDescription'),
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization', '@id': `${SITE_URL}/#organisation`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/logo.png`,
          email: contact.email || undefined, sameAs: contact.instagram ? [contact.instagram] : undefined },
        { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: `${SITE_URL}${l('/')}`, inLanguage: lang === 'en' ? 'en-GB' : 'fr-FR', publisher: { '@id': `${SITE_URL}/#organisation` } },
      ],
    },
  });
  // Slider : GET /api/slider (réglages + produits déjà choisis) ; créations : GET /api/products
  const sliderQ = useQuery(() => api.slider.get(), []);
  const latestQ = useQuery(() => api.products.list({ page: 1, perPage: latest.count }), [latest.count]);
  const sliderProducts = sliderQ.data?.products ?? [];
  const products = latestQ.data?.data ?? [];
  const heroRef = useRef(null);
  useScrollVar(heroRef, 'leave'); // le logo tourne et s'éloigne, le texte s'efface

  // Ordre enregistré complété des blocs ajoutés depuis (ex. galets voyageurs), à leur place par défaut
  const shown = homeSections(savedSections).filter((x) => x.visible);
  // Les blocs de l'accueil, par identifiant (même liste que HOME_SECTION_IDS)
  const sections = {
    pebbleOfMonth: <PebbleOfMonth />,
    latest: (
      <section className="section">
        <div className="container">
          <Reveal as="h2">{latest.title}</Reveal>
          <div className="product-grid" aria-busy={latestQ.loading}>
            {latestQ.loading && !latestQ.data && <ProductSkeleton count={latest.count} />}
            {products.map((p, i) => (
              <Reveal key={p.id} delay={i * 120}><ProductCard product={p} /></Reveal>
            ))}
          </div>
        </div>
      </section>
    ),
    poll: <PollTeaser />,
    hiddenPebble: <HiddenPebbleTeaser />,
    ricochet: <RicochetTeaser />,
    giftFinder: <GiftFinderTeaser />,
    paintStory: <PaintStory steps={story} view={storyView} />,
    photos: <HomePhotos />,
    reviews: <FeaturedReviews />,
    travelers: <TravelersTeaser />,
    trust: <Trust />,
    nextMarket: <NextMarket />,
    band: (
      <>
        <WaveDivider />
        <section className="section section--band">
          <div className="container two-col">
            {blocks.map((b, i) => (
              <Reveal key={i} delay={i * 150}>
                <h2>{b.title}</h2>
                <p>{b.text}</p>
                <Button to={l(b.to)} variant="ghost">{b.cta}</Button>
              </Reveal>
            ))}
          </div>
        </section>
      </>
    ),
  };

  return (
    <>
      <Announcement />
      {sliderQ.loading && !sliderQ.data && <SliderSkeleton />}
      {sliderProducts.length > 0 && <ProductSlider key={sliderProducts.map((p) => p.id).join('-')} products={sliderProducts} delay={sliderQ.data?.settings.delay ?? 5} />}

      <section className="hero" ref={heroRef}>
        <div className="hero__inner">
          <div className="hero__text">
            <SplitWords key={hero.title} text={hero.title} />
            <p>{hero.text}</p>
            <div className="hero__actions">
              <Button to={l(hero.primaryTo)}>{hero.primaryLabel}</Button>
              {!(quotesOff && toQuote(hero.secondaryTo)) && <Button to={l(hero.secondaryTo)} variant="ghost">{hero.secondaryLabel}</Button>}
            </div>
          </div>
          <div className="hero__art">
            <HeroLogo alt={t('home.logoAlt')} area={heroRef} />
          </div>
        </div>
      </section>

      <Marquee words={marquee} />

      {/* Blocs suivants : ordre et affichage réglables dans le back-office (Site → Page d'accueil) */}
      {shown.map(({ id }) => <Fragment key={id}>{sections[id] ?? null}</Fragment>)}
      {/* La bande du bas apporte ses vagues ; si elle n'est pas en dernier (ou masquée), les vagues restent au-dessus du pied de page */}
      {shown[shown.length - 1]?.id !== 'band' && <WaveDivider />}
    </>
  );
}
