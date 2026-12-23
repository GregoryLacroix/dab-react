import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Grille de photos de clients, avec agrandissement au clic (flèches du clavier, Échap pour fermer)
export default function PhotoGallery({ photos, showProduct = true }) {
  const { t, l } = useI18n();
  const signature = useContent().certificate?.signature || 'Ambre'; // prénom de l'artiste (réglage des certificats)
  const [open, setOpen] = useState(null); // index de la photo agrandie
  const current = open === null ? null : photos[open];

  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % photos.length);
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, photos.length]);

  return (
    <>
      <ul className="photo-grid">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="photo-grid__item" onClick={() => setOpen(i)} aria-label={t('photos.enlarge', { name: p.name })}>
              <img src={p.image} alt={p.caption || t('photos.alt', { name: p.name })} loading="lazy" decoding="async" />
              <span className="photo-grid__name">{p.name}{p.reply && <span aria-label={t('photos.hasReply')}> 💬</span>}</span>
            </button>
          </li>
        ))}
      </ul>
      {current && createPortal(
        <div className="lightbox lightbox--photo" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-label={t('photos.alt', { name: current.name })}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={current.image} alt={current.caption || t('photos.alt', { name: current.name })} />
            <figcaption>
              <strong>{current.name}</strong>
              {current.caption && <span> — « {current.caption} »</span>}
              {showProduct && current.product && <> · <Link to={l(`/produits/${current.product.id}`)} onClick={() => setOpen(null)}>{current.product.name}</Link></>}
              {current.reply && <span className="photo-reply"><strong>💬 {t('photos.replyFrom', { name: signature })}</strong> {current.reply}</span>}
            </figcaption>
          </figure>
          {photos.length > 1 && (
            <>
              <button type="button" className="lightbox__nav lightbox__nav--prev" aria-label={t('photos.prev')} onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + photos.length) % photos.length); }}>‹</button>
              <button type="button" className="lightbox__nav lightbox__nav--next" aria-label={t('photos.next')} onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % photos.length); }}>›</button>
            </>
          )}
          <button type="button" className="lightbox__close" aria-label={t('photos.close')} onClick={() => setOpen(null)}>×</button>
        </div>,
        document.body, // hors de la page : rien ne peut le décaler (animations, sections)
      )}
    </>
  );
}
