import { useEffect, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const euro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n ?? 0);
const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));

// Parrainage : activation (case à cocher), réglages, commandes des filleuls
export default function ReferralAdmin() {
  const content = useContent();
  const query = useQuery(() => api.referral.admin(), []); // GET /api/admin/referral
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const enabled = query.data?.enabled ?? !!content.features?.referral;

  useEffect(() => {
    if (query.data && !form) setForm({ percent: String(query.data.settings.percent), minOrder: String(query.data.settings.minOrder), reward: String(query.data.settings.reward) });
  }, [query.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Enregistre les réglages et/ou l'activation dans le contenu du site (PUT /api/content)
  const save = async (patch, okText) => {
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const num = (v) => Number(String(v).replace(',', '.'));
      const saved = await api.content.save({
        features: { ...content.features, referral: patch.enabled ?? enabled },
        referral: { percent: Math.round(num(form.percent)), minOrder: num(form.minOrder), reward: num(form.reward) },
      });
      setContentCache(saved);
      setMessage(okText);
      query.reload();
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^referral\./, ''), m])));
      if (!Object.keys(v).length) setError(err);
    }
    setBusy(false);
  };

  if (!form) return query.error ? <ErrorBox error={query.error} onRetry={query.reload} /> : <Loading />;
  const rows = query.data?.data ?? [];

  return (
    <>
      <PageHeader title="Parrainage" />
      <Card className="mb-6 p-5">
        <label className="flex items-center gap-3 text-base font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={enabled} disabled={busy}
            onChange={(e) => save({ enabled: e.target.checked }, e.target.checked ? 'Parrainage activé : chaque client voit son code dans « Mon compte ».' : 'Parrainage désactivé : les codes ne fonctionnent plus.')} />
          Proposer le parrainage aux clients
        </label>
        <p className="mt-2 text-sm text-black/80">
          Chaque client connecté a son code personnel dans « Mon compte », avec un lien à partager. Son filleul profite d’une réduction
          sur sa première commande ; quand celle-ci est payée, le parrain reçoit automatiquement une carte cadeau par e-mail.
        </p>
      </Card>

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-3">
        <Field label="Réduction du filleul (%)" error={errors.percent}><input className={inputCls} inputMode="numeric" value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} /></Field>
        <Field label="Commande minimum du filleul (€)" error={errors.minOrder}><input className={inputCls} inputMode="decimal" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></Field>
        <Field label="Bon d’achat du parrain (€)" hint="Carte cadeau valable 1 an" error={errors.reward}><input className={inputCls} inputMode="decimal" value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} /></Field>
        <div className="sm:col-span-3"><Btn onClick={() => save({}, 'Réglages enregistrés.')} loading={busy}>Enregistrer les réglages</Btn></div>
      </Card>

      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <h2 className="mb-2 text-lg font-semibold">Commandes des filleuls ({rows.length})</h2>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Commande du filleul</th>
                <th className="px-4 py-3 font-medium">Parrain</th>
                <th className="px-4 py-3 font-medium">Réduction</th>
                <th className="px-4 py-3 font-medium">Bon offert</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.order} className="border-t border-sand-200">
                  <td className="whitespace-nowrap px-4 py-3">{r.paidAt ? when(r.paidAt) : '—'}</td>
                  <td className="px-4 py-3"><a className="underline" href={`/admin/commandes?q=${r.order}`}>{r.order}</a> · {r.customer}</td>
                  <td className="px-4 py-3">{r.referrer ? <>{r.referrer.name}<span className="block text-xs text-black/70">{r.referrer.email} · {r.code}</span></> : r.code}</td>
                  <td className="px-4 py-3">{euro(r.discount)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.reward ?? '—'}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center">Aucune commande de filleul pour le moment.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
