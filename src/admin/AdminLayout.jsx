import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogoMark } from '../components/ui/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { RouteErrorBoundary } from '../components/ErrorBoundary.jsx';
import { AdminCrash } from './AdminErrors.jsx';
import { useSiteMode } from '../store/store.js';
import QuickSearch, { SHORTCUT } from './QuickSearch.jsx';
import { refreshPush } from './push.js';
import { UndoToaster } from './undo.jsx';
import { Btn, Loading } from './ui.jsx';

// Menu par thèmes ; chaque groupe se replie (l'état est mémorisé dans ce navigateur)
const GROUPS = [
  { id: 'home', links: [['/admin', 'Tableau de bord', true]] },
  { id: 'sales', title: 'Ventes', links: [
    ['/admin/commandes', 'Commandes'], ['/admin/production', 'Production'], ['/admin/devis', 'Devis'], ['/admin/simulation-fresque', 'Simulation de fresque'], ['/admin/retours', 'Retours'], ['/admin/retractations', 'Rétractations'], ['/admin/clients', 'Clients'], ['/admin/comptabilite', 'Comptabilité'], ['/admin/messages', 'Messages'], ['/admin/reponses', 'Réponses toutes faites'], ['/admin/carnets', 'Carnets de suivi'],
  ] },
  { id: 'shop', title: 'Boutique', links: [
    ['/admin/produits', 'Produits'], ['/admin/categories', 'Catégories'], ['/admin/promos', 'Codes promo & cartes cadeau'], ['/admin/livraison', 'Frais de port'], ['/admin/detourage', 'Retouche de photo'], ['/admin/decors', 'Décors (mises en scène)'], ['/admin/mandala', 'Galets mandala'], ['/admin/prenom-galets', 'Galets prénom'],
    ['/admin/alertes-stock', 'Alertes retour en stock'], ['/admin/bientot', 'Bientôt disponible'], ['/admin/certificats', 'Certificats'], ['/admin/galets-messages', 'Galets messages'], ['/admin/trouveur-cadeau', 'Trouveur de cadeau'], ['/admin/galet-mystere', 'Galet mystère'], ['/admin/galet-du-mois', 'Galet du mois'],
  ] },
  { id: 'workshop', title: 'Atelier', links: [
    ['/admin/ateliers', 'Ateliers'], ['/admin/agenda', 'Agenda des marchés'], ['/admin/realisations', 'Réalisations'],
  ] },
  { id: 'community', title: 'Communauté', links: [
    ['/admin/avis', 'Avis clients'], ['/admin/photos-clients', 'Photos clients'], ['/admin/galets-voyageurs', 'Galets voyageurs'], ['/admin/collection', 'Ma collection'], ['/admin/vote', 'Vote du prochain motif'], ['/admin/galet-cache', 'Galet caché'], ['/admin/ricochets', 'Défi ricochets'], ['/admin/parrainage', 'Parrainage'], ['/admin/rappels', 'Rappel des dates'], ['/admin/newsletter', 'Newsletter'],
  ] },
  { id: 'site', title: 'Site', links: [
    ['/admin/options', 'Options du site'], ['/admin/vacances', 'Mode vacances'], ['/admin/contenu', 'Contenu du site'], ['/admin/accueil', 'Page d’accueil'], ['/admin/slider', 'Slider d’accueil'], ['/admin/blog', 'Blog'], ['/admin/faq', 'FAQ'], ['/admin/journal', 'Journal d’activité'],
  ] },
  // Toujours visible, en bas du menu
  { id: 'help', links: [['/admin/aide', 'Mode d’emploi']] },
];
const NAV_KEY = 'dab-admin-nav';
// Pages du menu pour la recherche rapide : [chemin, libellé, groupe]
const SEARCH_PAGES = GROUPS.flatMap((g) => g.links.map(([to, label]) => [to, label, g.title ?? '']));
const isCurrent = (pathname, [to, , end]) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`));
const readOpen = () => { try { return JSON.parse(window.localStorage.getItem(NAV_KEY)) ?? { sales: true }; } catch { return { sales: true }; } };

// Lien -> [clé renvoyée par GET /api/admin/badges, info-bulle]
const BADGES = {
  '/admin/commandes': ['orders', 'Commandes payées à expédier'],
  '/admin/messages': ['messages', 'Messages non lus'],
  '/admin/devis': ['quotes', 'Nouvelles demandes de devis'],
  '/admin/retours': ['returns', 'Demandes de retour en attente de décision'],
  '/admin/retractations': ['withdrawals', 'Rétractations en ligne à traiter'],
  '/admin/avis': ['reviews', 'Avis à modérer'],
  '/admin/alertes-stock': ['stockAlerts', 'Produits attendus par des clients'],
  '/admin/photos-clients': ['customerPhotos', 'Photos de clients à valider'],
  '/admin/galets-voyageurs': ['travelers', 'Photos de galets voyageurs à valider'],
};

export default function AdminLayout() {
  // Recherche rapide : Ctrl + K (⌘ + K sur Mac) depuis n'importe quelle page du back-office
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();
  const [badges, setBadges] = useState({});
  const { active: soonActive } = useSiteMode();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(readOpen);      // groupes dépliés
  const [menuOpen, setMenuOpen] = useState(false); // téléphone : menu déroulé

  // Le groupe de la page affichée est toujours déplié ; sur téléphone, le menu se referme après un clic
  useEffect(() => {
    const g = GROUPS.find((x) => x.title && x.links.some((link) => isCurrent(pathname, link)));
    if (g) setOpen((o) => (o[g.id] ? o : { ...o, [g.id]: true }));
    setMenuOpen(false);
  }, [pathname]);
  useEffect(() => { try { window.localStorage.setItem(NAV_KEY, JSON.stringify(open)); } catch { /* navigation privée */ } }, [open]);
  const count = (to) => (BADGES[to] ? badges[BADGES[to][0]] ?? 0 : 0);
  const totalBadges = Object.keys(BADGES).reduce((n, to) => n + count(to), 0);

  // Pastilles du menu (messages non lus, devis, retours, avis, alertes stock) : GET /api/admin/badges,
  // au chargement, toutes les 2 minutes, et dès qu'une page signale un changement (événements dab:*)
  useEffect(() => {
    if (!user?.isAdmin) return undefined;
    let alive = true;
    const load = () => api.adminBadges().then((r) => { if (alive) setBadges(r); }, () => {});
    load();
    const timer = window.setInterval(load, 120000);
    const events = ['dab:messages', 'dab:reviews', 'dab:returns', 'dab:quotes', 'dab:stock-alerts', 'dab:orders'];
    events.forEach((e) => window.addEventListener(e, load));
    // Une notification vient d'arriver (service worker) : les pastilles se mettent à jour tout de suite
    const onPush = (e) => { if (e.data?.type === 'dab:push') load(); };
    navigator.serviceWorker?.addEventListener('message', onPush);
    return () => {
      alive = false; window.clearInterval(timer); events.forEach((e) => window.removeEventListener(e, load));
      navigator.serviceWorker?.removeEventListener('message', onPush);
    };
  }, [user]);

  // Appli « Atelier » : manifeste du back-office (arrivée depuis le site sans rechargement), abonnement aux notifications rafraîchi
  useEffect(() => {
    if (!user?.isAdmin) return undefined;
    const link = document.querySelector('link[rel="manifest"]');
    if (link) link.setAttribute('href', '/admin.webmanifest');
    refreshPush();
    return () => { link?.setAttribute('href', '/site.webmanifest'); };
  }, [user]);

  // Pastille sur l'icône de l'appli installée (Android, iPhone, ordinateur) : le total du menu
  useEffect(() => {
    try {
      if (totalBadges > 0) navigator.setAppBadge?.(totalBadges)?.catch?.(() => {});
      else navigator.clearAppBadge?.()?.catch?.(() => {});
    } catch { /* non pris en charge */ }
  }, [totalBadges]);

  const handleLogout = async () => { await logout(); navigate('/admin/login'); };

  if (loading) return <div className="min-h-screen bg-sand-50"><Loading label="Vérification de la session…" /></div>;
  if (!user?.isAdmin) return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-screen bg-sand-50 text-black md:flex">
      <aside className="border-b border-sand-200 bg-sand-100 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2 pr-3 md:pr-0">
          <Link to="/admin" className="flex items-center gap-3 px-4 py-2 md:py-6">
            <LogoMark className="h-10 w-10 md:h-12 md:w-12" />
            {/* Sur petit téléphone, le titre laisse la place aux deux boutons ci-contre */}
            <span className="hidden text-xl font-bold text-black min-[400px]:inline">Back-office</span>
          </Link>
          {/* Téléphone : le menu se déroule depuis ce bouton (la navigation courante est dans la barre du bas) */}
          <button type="button" className="flex shrink-0 items-center gap-2 rounded-lg bg-sand-200 px-3 py-2 text-sm font-semibold md:hidden"
            aria-expanded={menuOpen} aria-controls="admin-nav" onClick={() => setMenuOpen((v) => !v)}>
            {totalBadges > 0 && <span className="rounded-full bg-black px-2 py-0.5 text-xs font-bold text-white">{totalBadges}</span>}
            <span>Menu</span><span aria-hidden="true">{menuOpen ? '▴' : '▾'}</span>
          </button>
        </div>
        <button type="button" onClick={() => setSearchOpen(true)} aria-haspopup="dialog"
          className="mx-3 mb-3 hidden w-[calc(100%-1.5rem)] items-center gap-2 md:flex rounded-lg border border-sand-300 bg-white px-3 py-2 text-left text-sm text-black/70 hover:border-black hover:text-black">
          <span aria-hidden="true">🔍</span><span className="flex-1">Rechercher…</span>
          <kbd className="hidden rounded border border-sand-300 px-1.5 text-xs md:inline">{SHORTCUT}</kbd>
        </button>
        <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} pages={SEARCH_PAGES} />
        <nav id="admin-nav" className={`${menuOpen ? 'flex' : 'hidden'} flex-col gap-1 px-3 pb-3 md:flex md:min-h-0 md:flex-1 md:overflow-y-auto`} aria-label="Administration">
          {GROUPS.map((g) => {
            const expanded = !g.title || !!open[g.id];
            const pending = g.links.reduce((n, [to]) => n + count(to), 0);
            const soon = soonActive && g.links.some(([to]) => to === '/admin/bientot');
            return (
              <div key={g.id} className={g.id === 'help' ? 'mt-3 border-t border-sand-200 pt-3' : g.title ? 'mt-2' : ''}>
                {g.title && (
                  <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.id]: !expanded }))} aria-expanded={expanded} aria-controls={`admin-nav-${g.id}`}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-black/70 hover:bg-sand-200">
                    <span>{g.title}</span>
                    <span className="flex items-center gap-2">
                      {!expanded && pending > 0 && <span className="rounded-full bg-black px-2 py-0.5 text-xs font-bold normal-case tracking-normal text-white" title="Nouveautés dans ce groupe">{pending}</span>}
                      {!expanded && soon && <span className="h-2.5 w-2.5 rounded-full bg-amber-500" title="Mode « Bientôt disponible » actif" />}
                      <span aria-hidden="true" className={`transition-transform ${expanded ? 'rotate-90' : ''}`}>›</span>
                    </span>
                  </button>
                )}
                {expanded && (
                  <div id={`admin-nav-${g.id}`} className="flex flex-col gap-1">
                    {g.links.map(([to, label, end]) => (
                      <NavLink key={to} to={to} end={end}
                        className={({ isActive }) =>
                          `rounded-lg px-3 py-2 text-sm font-medium transition ${g.title ? 'md:pl-5' : ''} ${isActive ? 'bg-black text-white' : 'hover:bg-sand-200'}`}>
                        {({ isActive }) => (
                          <>
                            {label}
                            {count(to) > 0 && (
                              <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${isActive ? 'bg-white text-black' : 'bg-black text-white'}`}
                                title={BADGES[to][1]}>{count(to)}</span>
                            )}
                            {to === '/admin/bientot' && soonActive && (
                              <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-black">actif</span>
                            )}
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className={`${menuOpen ? 'flex' : 'hidden'} flex-col gap-1 border-t border-sand-200 p-3 md:mt-auto md:flex`}>
          <p className="truncate px-3 py-1 text-xs text-black/70">{user.email}</p>
          <Link to="/" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-sand-200">Voir le site</Link>
          <Btn variant="ghost" className="justify-start" onClick={handleLogout}>Se déconnecter</Btn>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 pb-28 md:p-8">
        <RouteErrorBoundary fallback={(error) => <AdminCrash error={error} />}>
          <Outlet />
        </RouteErrorBoundary>
      </main>
      {/* Téléphone : les pages du quotidien à portée de pouce, avec leurs pastilles */}
      <UndoToaster />
      <nav aria-label="Raccourcis" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-sand-200 bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {[
          ['/admin', '🏠', 'Accueil', 0, true],
          ['/admin/commandes', '📦', 'Commandes', badges.orders ?? 0],
          ['/admin/avis', '⭐', 'Avis', (badges.reviews ?? 0) + (badges.customerPhotos ?? 0)],
          ['/admin/messages', '✉️', 'Messages', badges.messages ?? 0],
        ].map(([to, icon, label, n, end]) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `relative flex min-h-[3.5rem] flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold ${isActive ? 'text-black' : 'text-black/60'}`}>
            {({ isActive }) => (
              <>
                <span className={`text-xl leading-none ${isActive ? '' : 'opacity-80'}`} aria-hidden="true">{icon}</span>
                <span>{label}</span>
                {n > 0 && <span className="absolute right-[22%] top-1.5 min-w-[1.25rem] rounded-full bg-black px-1 text-center text-[0.65rem] font-bold leading-5 text-white" aria-label={`${n} en attente`}>{n}</span>}
                {isActive && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-black" aria-hidden="true" />}
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setSearchOpen(true)} aria-haspopup="dialog"
          className="flex min-h-[3.5rem] flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold text-black/60">
          <span className="text-xl leading-none" aria-hidden="true">🔍</span><span>Rechercher</span>
        </button>
      </nav>
    </div>
  );
}
