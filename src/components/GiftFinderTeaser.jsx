import { Link } from 'react-router-dom';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Accueil : encart « Vous cherchez un cadeau ? » vers le trouveur de cadeau (si activé)
export default function GiftFinderTeaser() {
  const { features, giftFinder } = useContent();
  const { t, l, lang } = useI18n();
  if (!features?.giftFinder || !giftFinder?.questions?.length) return null;
  return (
    <section className="section gift-teaser" aria-labelledby="gift-teaser-title">
      <div className="container gift-teaser__inner">
        <span className="gift-teaser__icon" aria-hidden="true">🎁</span>
        <div className="gift-teaser__text">
          <h2 id="gift-teaser-title">{t('gift.teaserTitle')}</h2>
          <p>{(lang === 'en' && giftFinder.introEn) || giftFinder.intro || t('gift.teaserText')}</p>
        </div>
        <Link className="btn btn--primary" to={l('/trouver-un-cadeau')}>{t('gift.teaserCta')}</Link>
      </div>
    </section>
  );
}
