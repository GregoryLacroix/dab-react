import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useContent } from '../store/store.js';
import useSeo, { SITE_URL } from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

const DELAY = 7000; // une photo toutes les 7 secondes

// Mode vitrine (/vitrine) : diaporama plein écran pour une tablette posée sur le stand d'un marché.
// Créations disponibles (et fresques réalisées), grand QR code vers le site, écran gardé allumé.
// ?prix=0 masque les prix ; ?fresques=0 n'affiche que les galets.
export default function Showcase() {
  const { money } = useI18n();
  const content = useContent();
  const enabled = content.features?.vitrine !== false;
  const params = new URLSearchParams(window.location.search);
  const showPrices = params.get('prix') !== '0';
  const withMurals = params.get('fresques') !== '0' && content.features?.realisations !== false;
  const [slides, setSlides] = useState(null);
  const [index, setIndex] = useState(0);
  const [qr, setQr] = useState('');
  const [controls, setControls] = useState(true);
  const hideTimer = useRef(0);
  useSeo({ title: 'Vitrine', noindex: true });

  // Diapositives : galets disponibles avec photo, puis fresques, mélangés pour varier
  useEffect(() => {
    if (!enabled) return;
    Promise.all([
      api.products.list({ available: 1, perPage: 48 }).then((r) => r.data, () => []),
      withMurals ? api.realisations.list().then((r) => r.data ?? [], () => []) : Promise.resolve([]),
    ]).then(([products, murals]) => {
      const list = [
        ...products.filter((p) => p.images?.[0]?.src).map((p) => ({ key: `p${p.id}`, src: p.images[0].src, title: p.name, price: p.price })),
        ...murals.filter((m) => m.images?.[0]).map((m) => ({ key: `m${m.id}`, src: m.images[0], title: m.title, tag: m.location || 'Fresque murale' })),
      ];
      for (let i = list.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      setSlides(list);
    });
  }, [enabled, withMurals]);

  // QR code vers l'accueil du site
  useEffect(() => {
    import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(`${SITE_URL}/?source=vitrine`, { width: 360, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1f1b16', light: '#ffffff' } })).then(setQr, () => {});
  }, []);

  const go = useCallback((d) => setIndex((i) => (slides?.length ? (i + d + slides.length) % slides.length : 0)), [slides]);
  useEffect(() => {
    if (!slides?.length) return undefined;
    const id = setInterval(() => go(1), DELAY);
    return () => clearInterval(id);
  }, [slides, go, index]);

  // Écran gardé allumé (tablette sur secteur), repris quand la page redevient visible
  useEffect(() => {
    let lock = null;
    const request = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* refusé : sans gravité */ } };
    request();
    const onVis = () => { if (!document.hidden) request(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); lock?.release?.(); };
  }, []);

  // Boutons visibles quelques secondes après un toucher, puis masqués
  const poke = () => { setControls(true); clearTimeout(hideTimer.current); hideTimer.current = setTimeout(() => setControls(false), 3500); };
  useEffect(() => { poke(); const onKey = (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});

  if (!enabled) return <main className="vitrine vitrine--off"><p>Le mode vitrine est désactivé (back-office → Options du site).</p></main>;
  const host = SITE_URL.replace(/^https?:\/\//, '');
  return (
    <main className={`vitrine ${controls ? '' : 'is-idle'}`} onPointerDown={poke} onPointerMove={poke}>
      {slides === null && <p className="vitrine__empty">Chargement…</p>}
      {slides?.length === 0 && <p className="vitrine__empty">Aucune création disponible à montrer pour le moment.</p>}
      {slides?.map((s, i) => (
        <figure key={s.key} className={`vitrine__slide ${i === index ? 'is-active' : ''}`} aria-hidden={i !== index}>
          <img src={s.src} alt="" className="vitrine__bg" />
          <img src={s.src} alt={s.title} className="vitrine__img" loading={Math.abs(i - index) <= 1 ? 'eager' : 'lazy'} />
          <figcaption className="vitrine__caption">
            <span className="vitrine__title">{s.title}</span>
            {s.price != null && showPrices ? <span className="vitrine__price">{money(s.price)}</span> : s.tag ? <span className="vitrine__tag">{s.tag}</span> : null}
          </figcaption>
        </figure>
      ))}
      <aside className="vitrine__qr">
        {qr && <img src={qr} alt={`QR code vers ${host}`} />}
        <p><strong>Retrouvez-moi en ligne</strong><span>{host}</span></p>
      </aside>
      <div className="vitrine__brand">Les galets d’Ambre</div>
      <div className="vitrine__controls">
        <button type="button" onClick={() => go(-1)} aria-label="Photo précédente">←</button>
        <button type="button" onClick={fullscreen}>Plein écran</button>
        <button type="button" onClick={() => go(1)} aria-label="Photo suivante">→</button>
      </div>
    </main>
  );
}
