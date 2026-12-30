import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './admin.css';
import AdminLayout from './AdminLayout.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ProductsAdmin from './pages/ProductsAdmin.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Categories from './pages/Categories.jsx';
import Orders from './pages/Orders.jsx';
import Customers from './pages/Customers.jsx';
import WorkshopsAdmin from './pages/WorkshopsAdmin.jsx';
import Returns from './pages/Returns.jsx';
import Content from './pages/Content.jsx';
import Activity from './pages/Activity.jsx';
import AgendaAdmin from './pages/AgendaAdmin.jsx';
import BlogAdmin from './pages/BlogAdmin.jsx';
import CustomerPhotosAdmin from './pages/CustomerPhotosAdmin.jsx';
import ReferralAdmin from './pages/ReferralAdmin.jsx';
import TravelersAdmin from './pages/TravelersAdmin.jsx';
import CertificatesAdmin from './pages/CertificatesAdmin.jsx';
import GiftFinderAdmin from './pages/GiftFinderAdmin.jsx';
import ProgressAdmin from './pages/ProgressAdmin.jsx';
import MysteryAdmin from './pages/MysteryAdmin.jsx';
import RemindersAdmin from './pages/RemindersAdmin.jsx';
import WithdrawalsAdmin from './pages/WithdrawalsAdmin.jsx';
import MonthlyPebbleAdmin from './pages/MonthlyPebbleAdmin.jsx';
import HomeSectionsAdmin from './pages/HomeSectionsAdmin.jsx';
import MuralSimulatorAdmin from './pages/MuralSimulatorAdmin.jsx';
import Messages from './pages/Messages.jsx';
import Quotes from './pages/Quotes.jsx';
import Faq from './pages/Faq.jsx';
import StockAlerts from './pages/StockAlerts.jsx';
import Newsletter from './pages/Newsletter.jsx';
import Shipping from './pages/Shipping.jsx';
import Promos from './pages/Promos.jsx';
import Realisations from './pages/Realisations.jsx';
import Reviews from './pages/Reviews.jsx';
import ComingSoonAdmin from './pages/ComingSoon.jsx';
import { AdminNotFound } from './AdminErrors.jsx';
import SliderAdmin from './pages/SliderAdmin.jsx';
import Help from './pages/Help.jsx';
import GiftMessagesAdmin from './pages/GiftMessagesAdmin.jsx';
import CollectionAdmin from './pages/CollectionAdmin.jsx';
import PollsAdmin from './pages/PollsAdmin.jsx';
import OptionsAdmin from './pages/OptionsAdmin.jsx';
import ReplyTemplatesAdmin from './pages/ReplyTemplatesAdmin.jsx';
import AccountingAdmin from './pages/AccountingAdmin.jsx';
import ProductionBoard from './pages/ProductionBoard.jsx';
import VacationAdmin from './pages/VacationAdmin.jsx';
import HiddenPebbleAdmin from './pages/HiddenPebbleAdmin.jsx';
import RicochetAdmin from './pages/RicochetAdmin.jsx';
import CutoutTool from './pages/CutoutTool.jsx';
import StagingScenesAdmin from './pages/StagingScenesAdmin.jsx';
import MandalaAdmin from './pages/MandalaAdmin.jsx';
import LettersAdmin from './pages/LettersAdmin.jsx';

export default function AdminRoutes() {
  // Le back-office reste toujours en thème clair
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.theme;
    root.dataset.theme = 'light';
    return () => { if (previous === undefined) delete root.dataset.theme; else root.dataset.theme = previous; };
  }, []);
  return (
    <div className="admin-root font-sans">
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="produits" element={<ProductsAdmin />} />
          <Route path="produits/nouveau" element={<ProductForm />} />
          <Route path="produits/:id" element={<ProductForm />} />
          <Route path="categories" element={<Categories />} />
          <Route path="commandes" element={<Orders />} />
          <Route path="clients" element={<Customers />} />
          <Route path="ateliers" element={<WorkshopsAdmin />} />
          <Route path="agenda" element={<AgendaAdmin />} />
          <Route path="blog" element={<BlogAdmin />} />
          <Route path="photos-clients" element={<CustomerPhotosAdmin />} />
          <Route path="parrainage" element={<ReferralAdmin />} />
          <Route path="galets-voyageurs" element={<TravelersAdmin />} />
          <Route path="certificats" element={<CertificatesAdmin />} />
          <Route path="galets-messages" element={<GiftMessagesAdmin />} />
          <Route path="collection" element={<CollectionAdmin />} />
          <Route path="vote" element={<PollsAdmin />} />
          <Route path="options" element={<OptionsAdmin />} />
          <Route path="reponses" element={<ReplyTemplatesAdmin />} />
          <Route path="comptabilite" element={<AccountingAdmin />} />
          <Route path="production" element={<ProductionBoard />} />
          <Route path="vacances" element={<VacationAdmin />} />
          <Route path="galet-cache" element={<HiddenPebbleAdmin />} />
          <Route path="ricochets" element={<RicochetAdmin />} />
          <Route path="detourage" element={<CutoutTool />} />
          <Route path="decors" element={<StagingScenesAdmin />} />
          <Route path="mandala" element={<MandalaAdmin />} />
          <Route path="prenom-galets" element={<LettersAdmin />} />
          <Route path="trouveur-cadeau" element={<GiftFinderAdmin />} />
          <Route path="carnets" element={<ProgressAdmin />} />
          <Route path="galet-mystere" element={<MysteryAdmin />} />
          <Route path="rappels" element={<RemindersAdmin />} />
          <Route path="retractations" element={<WithdrawalsAdmin />} />
          <Route path="galet-du-mois" element={<MonthlyPebbleAdmin />} />
          <Route path="accueil" element={<HomeSectionsAdmin />} />
          <Route path="simulation-fresque" element={<MuralSimulatorAdmin />} />
          <Route path="retours" element={<Returns />} />
          <Route path="devis" element={<Quotes />} />
          <Route path="messages" element={<Messages />} />
          <Route path="faq" element={<Faq />} />
          <Route path="alertes-stock" element={<StockAlerts />} />
          <Route path="newsletter" element={<Newsletter />} />
          <Route path="livraison" element={<Shipping />} />
          <Route path="promos" element={<Promos />} />
          <Route path="realisations" element={<Realisations />} />
          <Route path="avis" element={<Reviews />} />
          <Route path="bientot" element={<ComingSoonAdmin />} />
          <Route path="slider" element={<SliderAdmin />} />
          <Route path="contenu" element={<Content />} />
          <Route path="journal" element={<Activity />} />
          <Route path="aide" element={<Help />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
      </Routes>
    </div>
  );
}
