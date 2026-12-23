import { useState } from 'react';
import { ADMIN_IDLE_CHOICES, adminIdleLimit, setAdminIdleMinutes } from '../components/IdleLogout.jsx';
import { Card } from './ui.jsx';

const label = (min) => (min < 60 ? `${min} minutes` : min === 60 ? '1 heure' : `${min / 60} heures`);

// « Déconnexion automatique » (page Options du site) : délai d'inactivité avant déconnexion, réglé pour CET appareil
export default function IdleSetting() {
  const [min, setMin] = useState(() => adminIdleLimit() / 60000);
  const change = (value) => { setMin(value); setAdminIdleMinutes(value); };

  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">🔒 Déconnexion automatique</h2>
      <p className="mb-3 text-sm text-black/70">Après combien de temps sans activité le back-office vous déconnecte <strong>sur cet appareil</strong> (avertissement 30 secondes avant). Gardez 12 minutes sur un ordinateur partagé.</p>
      <label className="grid gap-2 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <span className="font-medium">Me déconnecter après</span>
        <select className="min-h-[2.5rem] w-full min-w-0 max-w-full rounded-lg border border-sand-300 bg-white px-3 py-1.5 sm:w-auto" value={min} onChange={(e) => change(Number(e.target.value))}>
          {ADMIN_IDLE_CHOICES.map((m) => <option key={m} value={m}>{label(m)}{m === 12 ? ' (par défaut)' : ''}</option>)}
        </select>
      </label>
      {min >= 240 && <p className="mt-2 text-sm text-amber-800">Choisissez un délai long seulement sur un appareil personnel, protégé par un code de verrouillage.</p>}
    </Card>
  );
}
