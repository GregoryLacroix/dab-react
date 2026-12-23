import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Reveal from './effects/Reveal.jsx';
import { Stars } from './ProductReviews.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useContent } from '../store/store.js';
import { prefersReducedMotion } from '../services/motion.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

const AUTOPLAY_MS = 6000;
const CAROUSEL_FROM = 4; // en dessous : simple grille (jusqu'à 3 avis)

// Accueil : les derniers avis 4 étoiles et plus (publiés), avec la note moyenne de la boutique. Rien n'est affiché tant qu'il n'y en a pas.
// À partir de 4 avis : ruban qu'on fait glisser (flèches sur ordinateur), qui avance doucement tout seul et s'arrête dès qu'on
// le survole, le touche ou le lit au clavier.
export default function FeaturedReviews() {
  const { t, l, lang } = useI18n();
  const { data } = useQuery(() => api.reviews.featured(), []);
  const all = data?.data ?? [];
  if (all.length === 0) return null;
  const s = data.summary;
  const carousel = all.length >= CAROUSEL_FROM;
  const items = carousel ? all : all.slice(0, 3);
  const card = (r) => (
    <>
      <Stars value={r.rating} label={t('reviews.ratingLabel', { n: r.rating })} />
      {r.title && <h3>{r.title}</h3>}
      <blockquote>{r.body}</blockquote>
      <footer>
        <strong>{r.author}</strong> · {t('reviews.verified')}
        <br />
        <Link to={l(`/produits/${r.productId}`)}>{t('featured.about', { name: (lang === 'en' && r.productNameEn) || r.productName })}</Link>
      </footer>
    </>
  );

  return (
    <section className="section featured" aria-labelledby="featured-title">
      <div className="container">
        <Reveal as="h2" id="featured-title">{t('featured.title')}</Reveal>
        {s?.count > 0 && (
          <p className="featured__summary">
            <Stars value={s.average} label={t('reviews.averageLabel', { avg: s.average, count: s.count })} />
            <span>{t('featured.summary', { avg: s.average.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR'), count: s.count })}</span>
          </p>
        )}
        {carousel ? <ReviewCarousel items={items} render={card} /> : (
          <ul className="featured__grid">
            {items.map((r, i) => <Reveal as="li" key={r.id} delay={i * 120} className="featured__card">{card(r)}</Reveal>)}
          </ul>
        )}
      </div>
    </section>
  );
}

function ReviewCarousel({ items, render }) {
  const { t } = useI18n();
  const autoplayOption = useContent().features?.reviewsAutoplay !== false;
  const track = useRef(null);
  const root = useRef(null);
  const [paused, setPaused] = useState(false);   // bouton Pause (choix du visiteur)
  const [hold, setHold] = useState(false);       // survol, toucher, clavier : arrêt le temps de lire
  const [visible, setVisible] = useState(false); // le ruban est à l'écran
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const autoplay = autoplayOption && !prefersReducedMotion();

  const step = () => {
    const el = track.current;
    const first = el?.querySelector('li');
    return first ? first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0') : 300;
  };
  const go = (dir) => {
    const el = track.current;
    if (!el) return;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (dir > 0 && end) el.scrollTo({ left: 0, behavior: 'smooth' }); // retour au début
    else el.scrollBy({ left: dir * step(), behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  };

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!autoplay || paused || hold || !visible) return undefined;
    const id = setInterval(() => { if (!document.hidden) go(1); }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [autoplay, paused, hold, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Après un toucher, on laisse le temps de lire avant de repartir
  const release = useRef(0);
  const holdFor = (ms) => { setHold(true); clearTimeout(release.current); if (ms) release.current = setTimeout(() => setHold(false), ms); };

  return (
    <div ref={root} className="featured__carousel" role="region" aria-roledescription={t('carousel.role')} aria-label={t('featured.title')}
      onPointerEnter={(e) => e.pointerType === 'mouse' && holdFor(0)} onPointerLeave={(e) => e.pointerType === 'mouse' && setHold(false)}
      onTouchStart={() => holdFor(12000)} onFocus={() => holdFor(0)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHold(false); }}>
      <ul ref={track} className="featured__track" onScroll={onScroll} tabIndex={0} aria-label={t('featured.listLabel', { count: items.length })}>
        {items.map((r, i) => (
          <li key={r.id} className="featured__card" aria-roledescription={t('slide.role')} aria-label={t('slide.of', { n: i + 1, count: items.length })}>{render(r)}</li>
        ))}
      </ul>
      <div className="featured__controls">
        <button type="button" className="featured__nav" onClick={() => go(-1)} disabled={atStart} aria-label={t('featured.prev')}>←</button>
        {autoplay && (
          <button type="button" className="featured__pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? `▶ ${t('featured.play')}` : `❚❚ ${t('featured.pause')}`}
          </button>
        )}
        <button type="button" className="featured__nav" onClick={() => go(1)} aria-label={atEnd ? t('featured.restart') : t('featured.next')}>{atEnd ? '↺' : '→'}</button>
      </div>
    </div>
  );
}
