import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import useQuery from '../../services/useQuery.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, euro, formatDate, inputCls } from '../ui.jsx';

const DEFAULT = { winners: 1, amount: 10, minOrder: 25, validDays: 30, dailyThrows: 10 };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthLabel = (m) => { const [y, n] = String(m).split('-').map(Number); return `${MONTHS[n - 1] ?? m} ${y}`; };

// Défi ricochets du mois : réglages, classement du mois en cours (avec e-mails) et gagnants des mois passés
export default function RicochetAdmin() {
  const content = useContent();
  const q = useQuery(() => api.ricochet.admin(), []);
  const saved = () => [!!content.features?.ricochetChallenge, { ...DEFAULT, ...(content.ricochetChallenge ?? {}) }];
  const [on, setOn] = useState(saved()[0]);
  const [v, setV] = useState(saved()[1]);
  const [baseline, setBaseline] = useState(() => JSON.stringify(saved()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const [resent, setResent] = useState({});
  const dirty = JSON.stringify([on, v]) !== baseline;
  const savedKey = JSON.stringify(saved());
  useEffect(() => {
    if (!dirty && savedKey !== baseline) { const [o, s] = JSON.parse(savedKey); setOn(o); setV(s); setBaseline(savedKey); }
  }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const patch = (k, value) => setV((x) => ({ ...x, [k]: value }));

  const save = async () => {
    setSaving(true); setError(null); setDone('');
    const clean = { winners: Math.round(Number(v.winners)) || 1, amount: Number(v.amount) || 0, minOrder: Number(v.minOrder) || 0,
      validDays: Math.round(Number(v.validDays)) || 30, dailyThrows: Math.round(Number(v.dailyThrows)) || 10 };
    try {
      setContentCache(await api.content.save({ features: { ...content.features, ricochetChallenge: on }, ricochetChallenge: clean })); // PUT /api/content
      setV(clean); setBaseline(JSON.stringify([on, clean]));
      setDone(on ? 'Enregistré : le défi est ouvert.' : 'Défi désactivé : la page et l’encart d’accueil sont masqués.');
      q.reload?.();
    } catch (e) { setError(e); }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });

  const resend = async (w) => {
    const key = `${w.month}-${w.rank}`;
    setResent((r) => ({ ...r, [key]: { busy: true } }));
    try {
      const res = await api.ricochet.resend(w.month, w.rank);
      setResent((r) => ({ ...r, [key]: res.sent
        ? { ok: true, text: `E-mail envoyé à ${res.email}. S’il n’arrive pas, regardez les onglets Promotions et Spam.` }
        : { ok: false, text: `Envoi refusé par le serveur d’e-mail${res.error ? ` : ${res.error}` : '.'}` } }));
    } catch (e) { setResent((r) => ({ ...r, [key]: { ok: false, text: e.message } })); }
  };

  const d = q.data;
  return (
    <>
      <PageHeader title="Défi ricochets">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <p className="mb-2 max-w-3xl text-sm text-black/80">Chaque mois, les clients connectés font des ricochets sur la page « Défi ricochets ». Le serveur calcule chaque lancer (impossible d’envoyer un faux score). Le 1er du mois suivant, les meilleurs reçoivent automatiquement un bon d’achat par e-mail.</p>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <div className="grid max-w-4xl gap-5 [&>*]:min-w-0">
        <Card className="grid gap-4 p-4 sm:p-5">
          <label className="flex cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="h-5 w-5" checked={on} onChange={(e) => setOn(e.target.checked)} /> Activer le défi ricochets du mois
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="grid gap-1 text-sm font-medium">Gagnants par mois
              <input type="number" min={1} max={5} className={inputCls} value={v.winners} onChange={(e) => patch('winners', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Bon d’achat (€)
              <input type="number" min={1} max={100} step="0.5" className={inputCls} value={v.amount} onChange={(e) => patch('amount', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Dès (€ d’articles)
              <input type="number" min={0} max={500} className={inputCls} value={v.minOrder} onChange={(e) => patch('minOrder', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Valable (jours)
              <input type="number" min={7} max={365} className={inputCls} value={v.validDays} onChange={(e) => patch('validDays', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Lancers comptés / jour
              <input type="number" min={1} max={50} className={inputCls} value={v.dailyThrows} onChange={(e) => patch('dailyThrows', e.target.value)} />
            </label>
          </div>
          <p className="text-sm text-black/70">Budget maximal : {euro((Number(v.winners) || 0) * (Number(v.amount) || 0))} par mois, seulement si les bons sont utilisés.</p>
        </Card>

        <Card className="p-4 sm:p-5 text-sm">
          <h2 className="mb-1 text-lg font-semibold">Classement de {d ? monthLabel(d.month) : '…'}</h2>
          {q.loading && !d && <Loading />}
          {q.error && <ErrorBox error={q.error} />}
          {d && (
            <>
              <p className="mb-3 text-black/70">{d.players} joueur{d.players > 1 ? 's' : ''} classé{d.players > 1 ? 's' : ''} · fin du défi le {formatDate(new Date(new Date(d.monthEnds).getTime() - 1000).toISOString())} à minuit
                {!d.enabled && <span className="text-amber-800"> · défi désactivé</span>}</p>
              {d.leaderboard.length === 0 ? <p className="text-black/70">Personne n’a encore joué ce mois-ci.</p> : (
                <ol className="divide-y divide-sand-200">
                  {d.leaderboard.map((r) => (
                    <li key={r.rank} className={`grid grid-cols-[2.2rem_1fr_auto] items-center gap-3 py-2 ${r.rank <= d.settings.winners ? 'font-semibold' : ''}`}>
                      <span className="text-center">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
                      <span className="min-w-0">{r.name} <span className="break-all font-normal text-black/60">{r.email}</span>
                        <span className="block text-xs font-normal text-black/60">{r.throws} lancer{r.throws > 1 ? 's' : ''} ce mois{r.bestAt ? ` · record le ${formatDate(r.bestAt)}` : ''}</span></span>
                      <span className="tabular-nums">{r.best}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </Card>

        <Card className="p-4 sm:p-5 text-sm">
          <h2 className="mb-3 text-lg font-semibold">Gagnants</h2>
          {d && d.winners.length === 0 && <p className="text-black/70">Pas encore de gagnant : les bons sont attribués le 1er du mois suivant.</p>}
          <ul className="divide-y divide-sand-200">
            {d?.winners.map((w) => {
              const key = `${w.month}-${w.rank}`;
              return (
                <li key={key} className="grid gap-1 py-2.5 sm:grid-cols-[9.5rem_1fr_auto] sm:items-center sm:gap-4">
                  <span className="text-black/60">{monthLabel(w.month)} · n° {w.rank}</span>
                  <span className="min-w-0"><strong>{w.name}</strong> <span className="break-all text-black/60">{w.email}</span>
                    <span className="block text-xs text-black/60">{w.score} ricochets</span></span>
                  <span className="flex items-center gap-2"><code className="rounded bg-sand-100 px-2 py-0.5">{w.code}</code>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${w.used ? 'bg-emerald-100 text-emerald-900' : 'bg-sand-200 text-black/70'}`}>{w.used ? 'Utilisé' : 'Pas encore utilisé'}</span></span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-span-3">
                    <Btn variant="ghost" className="!px-3 !py-1 text-xs" loading={resent[key]?.busy} onClick={() => resend(w)}>Renvoyer l’e-mail</Btn>
                    {resent[key]?.text && <span role="status" className={`text-xs ${resent[key].ok ? 'text-emerald-800' : 'text-red-700'}`}>{resent[key].text}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
