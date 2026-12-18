import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { LogoMark } from '../components/ui/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { RouteErrorBoundary } from '../components/ErrorBoundary.jsx';
import { AdminCrash } from './AdminErrors.jsx';
import { useSiteMode } from '../store/store.js';
import { Btn, Loading } from './ui.jsx';

const links = [
  ['/admin', 'Tableau de bord', true],
  ['/admin/produits', 'Produits'],
  ['/admin/categories', 'Catégories'],
  ['/admin/commandes', 'Commandes'],
  ['/admin/clients', 'Clients'],
  ['/admin/retours', 'Retours'],
  ['/admin/ateliers', 'Ateliers'],
  ['/admin/agenda', 'Agenda des marchés'],
  ['/admin/blog', 'Blog'],
  ['/admin/photos-clients', 'Photos clients'],
  ['/admin/parrainage', 'Parrainage'],
  ['/admin/galets-voyageurs', 'Galets voyageurs'],
  ['/admin/certificats', 'Certificats'],
  ['/admin/trouveur-cadeau', 'Trouveur de cadeau'],
  ['/admin/devis', 'Devis'],
  ['/admin/alertes-stock', 'Alertes retour en stock'],
  ['/admin/newsletter', 'Newsletter'],
  ['/admin/faq', 'FAQ'],
  ['/admin/livraison', 'Frais de port'],
  ['/admin/promos', 'Codes promo & cartes cadeau'],
  ['/admin/realisations', 'Réalisations'],
  ['/admin/messages', 'Messages'],
  ['/admin/avis', 'Avis clients'],
  ['/admin/slider', 'Slider d’accueil'],
  ['/admin/contenu', 'Contenu du site'],
  ['/admin/bientot', 'Bientôt disponible'],
  ['/admin/journal', 'Journal d’activité'],
];

// Lien -> [clé renvoyée par GET /api/admin/badges, info-bulle]
const BADGES = {
  '/admin/messages': ['messages', 'Messages non lus'],
  '/admin/devis': ['quotes', 'Nouvelles demandes de devis'],
  '/admin/retours': ['returns', 'Demandes de retour en attente de décision'],
  '/admin/avis': ['reviews', 'Avis à modérer'],
  '/admin/alertes-stock': ['stockAlerts', 'Produits attendus par des clients'],
  '/admin/photos-clients': ['customerPhotos', 'Photos de clients à valider'],
  '/admin/galets-voyageurs': ['travelers', 'Photos de galets voyageurs à valider'],
};

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();
  const [badges, setBadges] = useState({});
  const { active: soonActive } = useSiteMode();

  // Pastilles du menu (messages non lus, devis, retours, avis, alertes stock) : GET /api/admin/badges,
  // au chargement, toutes les 2 minutes, et dès qu'une page signale un changement (événements dab:*)
  useEffect(() => {
    if (!user?.isAdmin) return undefined;
    let alive = true;
    const load = () => api.adminBadges().then((r) => { if (alive) setBadges(r); }, () => {});
    load();
    const timer = window.setInterval(load, 120000);
    const events = ['dab:messages', 'dab:reviews', 'dab:returns', 'dab:quotes', 'dab:stock-alerts'];
    events.forEach((e) => window.addEventListener(e, load));
    return () => { alive = false; window.clearInterval(timer); events.forEach((e) => window.removeEventListener(e, load)); };
  }, [user]);

  const handleLogout = async () => { await logout(); navigate('/admin/login'); };

  if (loading) return <div className="min-h-screen bg-sand-50"><Loading label="Vérification de la session…" /></div>;
  if (!user?.isAdmin) return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-screen bg-sand-50 text-black md:flex">
      <aside className="border-b border-sand-200 bg-sand-100 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 pr-3 md:pr-0">
          <Link to="/admin" className="flex items-center gap-3 px-4 py-3 md:py-6">
            <LogoMark className="h-12 w-12" />
            {/* Sur petit téléphone, le titre laisse la place aux deux boutons ci-contre */}
            <span className="hidden text-xl font-bold text-black min-[400px]:inline">Back-office</span>
          </Link>
          {/* Mobile : « Voir le site » et « Se déconnecter » en haut (sur ordinateur, ils sont en bas de la colonne) */}
          <div className="flex shrink-0 items-center gap-1 md:hidden">
            <Link to="/" className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-sand-200">Voir le site</Link>
            <Btn variant="ghost" className="whitespace-nowrap" onClick={handleLogout}>Se déconnecter</Btn>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0" aria-label="Administration">
          {links.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-black text-white' : 'hover:bg-sand-200'}`}>
              {({ isActive }) => (
                <>
                  {label}
                  {BADGES[to] && badges[BADGES[to][0]] > 0 && (
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-white text-black' : 'bg-black text-white'}`}
                      title={BADGES[to][1]}>{badges[BADGES[to][0]]}</span>
                  )}
                  {to === '/admin/bientot' && soonActive && (
                    <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-black">actif</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden flex-col gap-1 border-t border-sand-200 p-3 md:mt-auto md:flex">
          <p className="truncate px-3 py-1 text-xs text-black/70">{user.email}</p>
          <Link to="/" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-sand-200">Voir le site</Link>
          <Btn variant="ghost" className="justify-start" onClick={handleLogout}>Se déconnecter</Btn>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <RouteErrorBoundary fallback={(error) => <AdminCrash error={error} />}>
          <Outlet />
        </RouteErrorBoundary>
      </main>
    </div>
  );
}
