import { useState } from 'react';
import { api } from '../services/api.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Photos envoyées par le client connecté : statut (en attente, en ligne, non retenue) et suppression
export default function MyPhotos({ photos, onChanged }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(null);
  if (!photos?.length) return null;

  const remove = async (id) => {
    if (!window.confirm(t('photos.confirmDelete'))) return;
    setBusy(id);
    try { await api.customerPhotos.removeOwn(id); await onChanged(); } catch { /* la liste est rechargée au prochain affichage */ }
    setBusy(null);
  };

  return (
    <ul className="my-photos">
      {photos.map((p) => (
        <li key={p.id} className="my-photos__item">
          <img src={p.image} alt="" loading="lazy" />
          <div>
            <span className={`order__status my-photos__status my-photos__status--${p.status}`}>{t(`photos.status.${p.status}`)}</span>
            {p.product && <span className="my-photos__product">{p.product.name}</span>}
            {p.reply && <span className="photo-reply photo-reply--small"><strong>💬</strong> {p.reply}</span>}
            <button type="button" className="link-btn" disabled={busy === p.id} onClick={() => remove(p.id)}>{t('photos.delete')}</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
