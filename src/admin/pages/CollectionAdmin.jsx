import { useEffect, useState } from 'react';
import fr from '../../i18n/fr.js';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, euro, formatDate, inputCls } from '../ui.jsx';

// Options du site dont dépendent certains badges (libellé pour le back-office)
const FEATURE_LABEL = {
  mystery: 'Galet mystère', monthlyPebble: 'Galet du mois', customerPhotos: 'Vos galets chez vous', referral: 'Parrainage', workshops: 'Ateliers', quotes: 'Devis de fresques', polls: 'Vote du prochain motif',
};
const name = (id) => fr[`collection.badge.${id}.name`] ?? id;
const desc = (id) => fr[`collection.badge.${id}.desc`] ?? '';

// « Ma collection » : activation, bons d'achat aux paliers, badges proposés, statistiques
export default function CollectionAdmin() {
  const content = useContent();
  const stats = useQuery(() => api.collection.stats(), []); // GET /api/admin/collection
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (content?.collection && !form) setForm({ rewards: { ...content.collection.rewards }, disabled: [...(content.collection.disabled ?? [])] });
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    setErrors({});
    setError(null);
    setNotice(null);
    try {
      const rewards = Object.fromEntries(Object.entries(form.rewards).map(([k, v]) => [k, Number(String(v).replace(',', '.')) || 0]));
      setContentCache(await api.content.save({ collection: { rewards, disabled: form.disabled } }));
      setNotice('Réglages enregistrés.');
      stats.reload();
    } catch (e) {
      const v = fieldErrors(e);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^collection\./, ''), m])));
      if (!Object.keys(v).length) setError(e);
    }
    setBusy(false);
  };

  const toggleBadge = (id, on) => setForm({ ...form, disabled: on ? form.disabled.filter((x) => x !== id) : [...form.disabled, id] });
  const s = stats.data;

  return (
    <>
      <PageHeader title="Ma collection" />
      <FeatureToggle feature="collection" label="Proposer « Ma collection » dans Mon compte" onChanged={() => stats.reload()}>
        Activé : un onglet « Ma collection » apparaît dans Mon compte. Le client y retrouve tous ses galets (photo, certificat, carnet de suivi) et gagne des badges
        au fil de ses achats et de sa participation (avis, photos, parrainage…). Tout se calcule à partir des commandes : aucune donnée nouvelle n’est demandée.
        Désactivé : l’onglet disparaît (les badges déjà obtenus sont conservés).
      </FeatureToggle>

      {form && (
        <Card className="mb-6 p-5">
          <h2 className="text-lg font-semibold">Bons d’achat aux paliers</h2>
          <p className="mb-4 mt-1 text-sm text-black/70">
            Offert automatiquement par e-mail au paiement de la commande qui fait atteindre le palier (valable un an, comme les cartes cadeau). 0 = pas de bon.
            Les clients qui avaient déjà atteint le palier avant l’activation ne reçoivent rien.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {[['collector', 'Collectionneur (5 galets)'], ['bigCollector', 'Grand collectionneur (10 galets)']].map(([id, label]) => (
              <Field key={id} label={`🎁 ${label}`} hint="Montant en euros" error={errors[`rewards.${id}`]}>
                <input className={inputCls} type="number" min="0" max="100" step="1" value={form.rewards[id]}
                  onChange={(e) => setForm({ ...form, rewards: { ...form.rewards, [id]: e.target.value } })} />
              </Field>
            ))}
          </div>

          <h2 className="mt-6 text-lg font-semibold">Badges proposés</h2>
          <p className="mb-3 mt-1 text-sm text-black/70">Décochez un badge pour le retirer de la collection des clients. Un badge lié à une option désactivée est masqué automatiquement.</p>
          {stats.loading && !s && <Loading />}
          {stats.error && <ErrorBox error={stats.error} onRetry={stats.reload} />}
          {s && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="text-left text-black/70">
                  <tr className="border-b border-sand-200">
                    <th className="px-2 py-2 font-medium">Proposé</th>
                    <th className="px-2 py-2 font-medium">Badge</th>
                    <th className="px-2 py-2 font-medium">Comment l’obtenir</th>
                    <th className="px-2 py-2 text-right font-medium">Clients</th>
                  </tr>
                </thead>
                <tbody>
                  {s.badges.map((b) => {
                    const featureOff = b.feature && content.features?.[b.feature] === false;
                    return (
                      <tr key={b.id} className="border-b border-sand-100 align-top last:border-0">
                        <td className="px-2 py-2">
                          <input type="checkbox" className="h-4 w-4" aria-label={`Proposer le badge ${name(b.id)}`}
                            checked={!form.disabled.includes(b.id)} onChange={(e) => toggleBadge(b.id, e.target.checked)} />
                        </td>
                        <td className="px-2 py-2 font-medium"><span aria-hidden="true">{b.emoji}</span> {name(b.id)}</td>
                        <td className="px-2 py-2">
                          {desc(b.id)}
                          {b.feature && <span className={`block text-xs ${featureOff ? 'text-amber-800' : 'text-black/60'}`}>
                            Option « {FEATURE_LABEL[b.feature] ?? b.feature} »{featureOff ? ' désactivée : badge masqué' : ''}</span>}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{b.count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Btn loading={busy} onClick={save}>Enregistrer</Btn>
            {notice && <p className="text-sm text-emerald-800" role="status">{notice}</p>}
          </div>
          {error && <div className="mt-3"><ErrorBox error={error} /></div>}
          <p className="mt-4 text-xs text-black/60">
            Les compteurs « Clients » se remplissent quand un client ouvre sa collection ou paie une commande. Pour compter tout de suite les clients existants,
            lancez une fois sur le serveur : <code className="rounded bg-sand-100 px-1">php bin/console app:collection:sync --env=prod</code> (aucun bon ni e-mail).
          </p>
        </Card>
      )}

      <h2 className="mb-3 mt-8 text-lg font-semibold">Derniers bons offerts</h2>
      {s && s.rewards.length === 0 && <p className="text-sm text-black/70">Aucun bon offert pour le moment.</p>}
      {s?.rewards.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="text-left text-black/70">
              <tr className="border-b border-sand-200">
                <th className="px-3 py-2 font-medium">Client</th><th className="px-3 py-2 font-medium">Badge</th>
                <th className="px-3 py-2 font-medium">Bon</th><th className="px-3 py-2 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {s.rewards.map((r) => (
                <tr key={r.code} className="border-b border-sand-100 last:border-0">
                  <td className="px-3 py-2">{r.customer}<span className="block text-xs text-black/60">{r.email}</span></td>
                  <td className="px-3 py-2">{name(r.badge)}</td>
                  <td className="px-3 py-2"><code>{r.code}</code> · {euro(r.amount)}</td>
                  <td className="px-3 py-2">{formatDate(r.earnedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
