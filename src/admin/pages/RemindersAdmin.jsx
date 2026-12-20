import { useEffect, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, PageHeader, inputCls } from '../ui.jsx';

// Rappel des dates importantes : activation, chiffres, petit mot de l'e-mail, e-mail de test, tâche planifiée
export default function RemindersAdmin() {
  const content = useContent();
  const stats = useQuery(() => api.reminders.stats(), []); // GET /api/admin/reminders
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => { if (content?.reminders && !form) setForm({ ...content.reminders }); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key, fn, ok) => {
    setBusy(key);
    setErrors({});
    setError(null);
    setMessage(null);
    try { await fn(); setMessage(ok); } catch (e) {
      const v = fieldErrors(e);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^reminders\./, ''), m])));
      if (!Object.keys(v).length) setError(e);
    }
    setBusy(null);
  };
  const s = stats.data;

  return (
    <>
      <PageHeader title="Rappel des dates" />
      <FeatureToggle feature="reminders" label="Proposer le rappel des dates importantes" onChanged={() => stats.reload()}>
        Activé : dans « Mon compte », onglet « Mes dates », vos clients notent les anniversaires et les fêtes à ne pas oublier. Quelques jours avant, ils reçoivent un e-mail
        avec un lien vers le trouveur de cadeau (ou la boutique) et la carte cadeau. Désactivé : l’onglet disparaît et plus aucun rappel ne part (les dates sont conservées).
      </FeatureToggle>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[['Dates enregistrées', s?.total], ['Clients concernés', s?.users], ['Rappels dans les 30 jours', s?.soon]].map(([label, n]) => (
          <Card key={label} className="p-4"><p className="text-sm text-black/70">{label}</p><p className="text-2xl font-semibold">{n ?? '…'}</p></Card>
        ))}
      </div>
      {stats.error && <div className="mb-4"><ErrorBox error={stats.error} onRetry={stats.reload} /></div>}

      {form && (
        <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Petit mot dans l’e-mail" hint="Affiché sous « … tombe le 12 mars, dans 14 jours »" error={errors.intro}>
            <textarea className={inputCls} rows={4} maxLength={500} value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} />
          </Field>
          <Field label="Petit mot (anglais)" error={errors.introEn}>
            <textarea className={inputCls} rows={4} maxLength={500} value={form.introEn} onChange={(e) => setForm({ ...form, introEn: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Btn loading={busy === 'save'} onClick={() => run('save', async () => setContentCache(await api.content.save({ reminders: form })), 'Petit mot enregistré.')}>Enregistrer</Btn>
            <Btn variant="ghost" loading={busy === 'test'} onClick={() => run('test', async () => {
              const r = await api.reminders.test(); // POST /api/admin/reminders/test
              if (!r.sent) throw new Error('L’e-mail de test n’a pas pu partir.');
            }, 'E-mail de test envoyé à votre adresse (« Anniversaire de Julie », dans 14 jours).')}>M’envoyer un e-mail de test</Btn>
          </div>
        </Card>
      )}
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <Card className="grid gap-2 p-5 text-sm">
        <p className="font-semibold">⚙️ Tâche planifiée indispensable</p>
        <p>Les rappels partent grâce à une tâche cron quotidienne sur le serveur (N0C → Tâches Cron), par exemple chaque matin à 9 h 15 :</p>
        <code className="block overflow-x-auto rounded bg-sand-100 p-2 text-xs">15 9 * * * cd ~/dab.api &amp;&amp; php bin/console app:send-date-reminders --env=prod</code>
        <p className="text-black/70">Adaptez le chemin à votre dossier de l’API. Chaque date reçoit un seul e-mail par an ; un jour manqué est rattrapé le lendemain.</p>
      </Card>
    </>
  );
}
