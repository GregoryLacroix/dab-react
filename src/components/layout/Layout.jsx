import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import ScrollProgress from '../effects/ScrollProgress.jsx';
import WaveDivider from '../effects/WaveDivider.jsx';
import CartDrawer from '../ui/CartDrawer.jsx';
import { rememberReferral } from '../../services/referral.js';
import { trackPageView } from '../../config/consent.js';
import CookieBanner from '../ui/CookieBanner.jsx';
import VacationBanner from '../ui/VacationBanner.jsx';
import SeasonalDecor from '../effects/SeasonalDecor.jsx';
import HiddenPebble from '../HiddenPebble.jsx';
import { usePageTransitions } from '../../services/motion.js';
import { useContent } from '../../store/store.js';
import { PageLoader } from '../ui/Loaders.jsx';
import { ServerErrorView } from '../ui/ErrorPages.jsx';
import { RouteErrorBoundary } from '../ErrorBoundary.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';

export default function Layout() {
  const { pathname, search } = useLocation();
  useEffect(() => { rememberReferral(search); }, [search]); // lien de parrainage : /?parrain=CODE
  const { t } = useI18n();
  const features = useContent().features ?? {};
  usePageTransitions(features.animations !== false); // option « Animations douces »
  const isHome = /^\/(en\/?)?$/.test(pathname); // l'accueil a déjà ses vagues (avant la dernière bande)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  // Mesure d'audience : page vue après la mise à jour du titre de la page (sans effet sans accord du visiteur)
  useEffect(() => {
    const timer = window.setTimeout(trackPageView, 300);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return (
    <>
      <a href="#contenu" className="skip-link">{t('skip')}</a>
      <ScrollProgress />
      <Header />
      <VacationBanner />
      <main id="contenu" tabIndex={-1}>
        <RouteErrorBoundary fallback={(error) => <ServerErrorView error={error} />}>
          <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
        </RouteErrorBoundary>
        <HiddenPebble />
      </main>
      {!isHome && <WaveDivider />}
      <Footer />
      <CartDrawer />
      <CookieBanner />
      {features.seasonal && <SeasonalDecor />}
    </>
  );
}
