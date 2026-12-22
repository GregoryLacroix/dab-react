import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useInstall } from '../services/pwa.js';
import { currentSubscription, disablePush, enablePush, isStandalone, pushSupport } from './push.js';
import { Btn, Card, ErrorBox, formatDate } from './ui.jsx';

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// « Appli et notifications » (page Options du site) : installer le back-office comme une appli et recevoir les notifications
// sur CET appareil. Chaque téléphone ou ordinateur se règle à part.
export default function AppNotifications() {
  const { canInstall, install } = useInstall();
  const support = pushSupport();
  const [info, setInfo] = useState(null);         // { configured, publicKey, topics, devices }
  const [mine, setMine] = useState(null);         // abonnement de cet appareil côté serveur (null = non abonné)
  const [endpoint, setEndpoint] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);

  const load = async () => {
    try {
      const i = await api.push.info();
      setInfo(i);
      const sub = await currentSubscription();
      setEndpoint(sub?.endpoint ?? null);
      const state = sub ? await api.push.lookup(sub.endpoint) : { subscribed: false };
      setMine(state.subscribed ? state : null);
    } catch (e) { setError(e); }
  };
  useEffect(() => { load(); }, []);

  const run = async (key, fn) => {
    setBusy(key); setError(null); setStatus(null);
    try { await fn(); } catch (e) { setError(e); }
    setBusy(null);
  };

  const toggle = (on) => run('toggle', async () => {
    if (on) {
      await enablePush(info.publicKey, mine?.topics ?? info.topics.map((t) => t.key));
      setStatus('Notifications activées sur cet appareil. Touchez « Essayer » pour vérifier.');
    } else {
      await disablePush();
      setStatus('Notifications désactivées sur cet appareil.');
    }
    await load();
  });

  const setTopic = (key, on) => run('topics', async () => {
    const sub = await currentSubscription();
    const topics = on ? [...mine.topics, key] : mine.topics.filter((t) => t !== key);
    setMine(await api.push.subscribe({ ...sub.toJSON(), topics }));
  });

  const test = () => run('test', async () => {
    const r = await api.push.test(endpoint);
    setStatus(r.ok ? 'Notification d’essai envoyée : elle arrive en quelques secondes.' : `Le service de notification a refusé l’envoi (code ${r.status || 'réseau'}). Désactivez puis réactivez.`);
  });

  const removeDevice = (d) => run(`del-${d.id}`, async () => { await api.push.removeDevice(d.id); await load(); });

  const others = (info?.devices ?? []).filter((d) => d.id !== mine?.id);

  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">📱 Appli et notifications</h2>
      <p className="mb-4 text-sm text-black/70">Réglage propre à <strong>cet appareil</strong> : refaites-le sur chaque téléphone ou ordinateur.</p>
      <p className="mb-2 min-h-[1.25rem] text-sm font-medium text-emerald-800" role="status">{status}</p>
      {error && <div className="mb-3"><ErrorBox error={error} /></div>}

      {/* 1. Installer */}
      <h3 className="font-semibold">1. L’appli « Atelier » sur l’écran d’accueil</h3>
      <div className="mb-5 mt-1 text-sm">
        {isStandalone() ? <p>✅ Vous utilisez l’appli.</p>
          : canInstall ? <Btn className="mt-1" onClick={install}>Installer l’appli Atelier</Btn>
          : isIos() ? (
            <ol className="list-decimal space-y-1 pl-5">
              <li>Dans <strong>Safari</strong>, touchez le bouton <strong>Partager</strong> (carré avec une flèche vers le haut).</li>
              <li>Choisissez <strong>« Sur l’écran d’accueil »</strong>, puis <strong>Ajouter</strong>.</li>
              <li>Ouvrez l’appli <strong>Atelier</strong> depuis l’écran d’accueil et revenez sur cette page pour activer les notifications.</li>
            </ol>
          ) : <p>Ouvrez le menu du navigateur (⋮) et choisissez <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.</p>}
      </div>

      {/* 2. Notifications */}
      <h3 className="font-semibold">2. Notifications</h3>
      <div className="mt-1 text-sm">
        {!info ? <p>Chargement…</p>
          : !info.configured ? <p>Pas encore prêtes sur le serveur : il faut lancer une fois <code>php bin/console app:push:keys</code> (voir l’aide « ? »).</p>
          : support === 'ios-install' ? <p>Sur iPhone et iPad, Apple n’autorise les notifications que dans l’appli : installez-la (étape 1), ouvrez-la, puis revenez ici.</p>
          : support !== 'ok' ? <p>Ce navigateur ne permet pas les notifications (navigation privée, ou version trop ancienne).</p>
          : (
            <>
              <label className="flex cursor-pointer items-center gap-3 py-1">
                <input type="checkbox" className="h-5 w-5" checked={!!mine} disabled={busy !== null} onChange={(e) => toggle(e.target.checked)} />
                <span className="font-medium">{busy === 'toggle' ? 'Un instant…' : 'Recevoir les notifications sur cet appareil'}</span>
              </label>
              {mine && (
                <>
                  <fieldset className="mt-3 rounded-lg border border-sand-200 p-3">
                    <legend className="px-1 text-black/70">Me prévenir pour :</legend>
                    {info.topics.map((t) => (
                      <label key={t.key} className="flex cursor-pointer items-center gap-3 py-1.5">
                        <input type="checkbox" className="h-5 w-5" checked={mine.topics.includes(t.key)} disabled={busy !== null} onChange={(e) => setTopic(t.key, e.target.checked)} />
                        <span>{t.label}</span>
                      </label>
                    ))}
                  </fieldset>
                  <Btn variant="secondary" className="mt-3" loading={busy === 'test'} onClick={test}>Essayer : m’envoyer une notification</Btn>
                </>
              )}
            </>
          )}
      </div>

      {others.length > 0 && (
        <div className="mt-5 text-sm">
          <h3 className="font-semibold">Autres appareils prévenus</h3>
          <ul className="mt-1 divide-y divide-sand-200">
            {others.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{d.label || 'Appareil'}<span className="block text-xs text-black/60">depuis le {formatDate(d.createdAt)}{d.lastSentAt ? ` · dernière notification le ${formatDate(d.lastSentAt)}` : ''}</span></span>
                <Btn variant="ghost" className="text-red-700" loading={busy === `del-${d.id}`} onClick={() => removeDevice(d)}>Retirer</Btn>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
