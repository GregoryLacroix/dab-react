import { useState } from 'react';
import { api } from '../services/api.js';
import { setContentCache, useContent } from '../store/store.js';
import { Card, ErrorBox } from './ui.jsx';

// Case « afficher / proposer sur le site » d'une rubrique (features.<key> du contenu du site, PUT /api/content)
export default function FeatureToggle({ feature, label, children, defaultOn = false, onChanged }) {
  const content = useContent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const value = content.features?.[feature];
  const on = value === undefined ? defaultOn : value !== false;

  const toggle = async (next) => {
    setBusy(true);
    setError(null);
    try {
      setContentCache(await api.content.save({ features: { ...content.features, [feature]: next } }));
      setSaved(next);
      onChanged?.(next);
    } catch (err) { setError(err); }
    setBusy(false);
  };

  return (
    <Card className="mb-6 p-5">
      <label className="flex items-center gap-3 text-base font-semibold">
        <input type="checkbox" className="h-5 w-5" checked={on} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
        {label}
      </label>
      <p className="mt-2 text-sm text-black/80">{children}</p>
      {saved !== null && <p className="mt-2 text-sm text-emerald-800" role="status">{saved ? 'Activé : visible sur le site.' : 'Désactivé : plus visible sur le site.'}</p>}
      {error && <div className="mt-2"><ErrorBox error={error} /></div>}
    </Card>
  );
}
