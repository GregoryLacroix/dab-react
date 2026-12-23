import { useState } from 'react';
import { api } from '../../services/api.js';
import { saveBlob } from '../../services/download.js';
import useQuery from '../../services/useQuery.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, euro } from '../ui.jsx';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const RHYTHM_KEY = 'dab-urssaf-rythme';
const readRhythm = () => { try { return localStorage.getItem(RHYTHM_KEY) === 'month' ? 'month' : 'quarter'; } catch { return 'quarter'; } };
const amount = (n) => (n ? euro(n) : '—');
const plain = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // pour coller dans le formulaire URSSAF

// Dernière période TERMINÉE (celle qu'on déclare) : mois précédent, ou trimestre précédent
function lastPeriod(rhythm) {
  const now = new Date();
  const m = now.getMonth(); // 0-11 (mois en cours)
  if (rhythm === 'month') {
    const d = new Date(now.getFullYear(), m - 1, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }
  const q = Math.floor(m / 3); // trimestre en cours (0-3)
  return q === 0 ? { year: now.getFullYear() - 1, quarter: 4 } : { year: now.getFullYear(), quarter: q };
}

// Comptabilité : recettes encaissées par mois et trimestre (ventes / prestations), à déclarer à l'URSSAF, et livre des recettes
export default function AccountingAdmin() {
  const [year, setYear] = useState(null);
  const [rhythm, setRhythm] = useState(readRhythm);
  const { data, error, loading, reload } = useQuery(() => api.accounting(year), [year]); // GET /api/admin/accounting?year=
  const [busy, setBusy] = useState(null);
  const [dlError, setDlError] = useState(null);
  const [copied, setCopied] = useState(null);

  const changeRhythm = (r) => { setRhythm(r); try { localStorage.setItem(RHYTHM_KEY, r); } catch { /* indisponible */ } };
  const download = async (period, name) => {
    setBusy(name); setDlError(null);
    try { saveBlob(await api.accountingCsvFor(period), `livre-des-recettes-${name}.csv`); } catch (e) { setDlError(e); }
    setBusy(null);
  };
  const copy = async (key, value) => { try { await navigator.clipboard.writeText(plain(value)); setCopied(key); setTimeout(() => setCopied(null), 1500); } catch { /* refusé */ } };

  if (loading && !data) return <><PageHeader title="Comptabilité" /><Loading /></>;
  if (error && !data) return <><PageHeader title="Comptabilité" /><ErrorBox error={error} onRetry={reload} /></>;

  // Période à déclarer (si elle est dans l'année affichée)
  const due = lastPeriod(rhythm);
  const dueRow = due.year !== data.year ? null : rhythm === 'month' ? data.months[due.month - 1] : data.quarters[due.quarter - 1];
  const dueLabel = rhythm === 'month' ? `${MONTHS[due.month - 1]} ${due.year}` : `${due.quarter}${due.quarter === 1 ? 'er' : 'e'} trimestre ${due.year}`;
  const duePeriod = rhythm === 'month' ? { month: `${due.year}-${String(due.month).padStart(2, '0')}` } : { quarter: `${due.year}-T${due.quarter}` };

  return (
    <>
      <PageHeader title="Comptabilité">
        <select aria-label="Année" className="min-h-[2.5rem] rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-sm" value={data.year} onChange={(e) => setYear(Number(e.target.value))}>
          {data.years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </PageHeader>
      <p className="mb-5 max-w-3xl text-sm text-black/80">
        Les montants sont ceux <strong>encaissés</strong>, à la date du paiement, remboursements déduits à leur date : c’est ce que déclare une
        micro-entreprise. Les <strong>ventes de marchandises</strong> (galets, port, emballage, cartes cadeaux) et les <strong>prestations de services</strong>
        (fresques, ateliers) se déclarent sur deux lignes séparées.
      </p>
      {dlError && <div className="mb-4"><ErrorBox error={dlError} /></div>}

      {/* À déclarer */}
      <Card className="mb-6 grid gap-3 border-amber-200 bg-amber-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">🧾 À déclarer : {dueLabel}</h2>
          <label className="flex items-center gap-2 text-sm">Je déclare
            <select className="min-h-[2.25rem] rounded-lg border border-sand-300 bg-white px-2 py-1" value={rhythm} onChange={(e) => changeRhythm(e.target.value)}>
              <option value="quarter">chaque trimestre</option>
              <option value="month">chaque mois</option>
            </select>
          </label>
        </div>
        {dueRow ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {[['sales', 'Ventes de marchandises'], ['services', 'Prestations de services']].map(([k, label]) => (
                <div key={k} className="flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3">
                  <span><span className="block text-sm text-black/70">{label}</span><span className="text-xl font-semibold">{euro(dueRow[k])}</span></span>
                  <Btn variant="secondary" onClick={() => copy(k, dueRow[k])} aria-label={`Copier le montant ${label}`}>{copied === k ? '✓ Copié' : 'Copier'}</Btn>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Btn variant="secondary" loading={busy === 'due'} onClick={() => download(duePeriod, Object.values(duePeriod)[0])}>⬇️ Livre des recettes de la période</Btn>
              <span className="text-black/70">« Copier » met le montant au format attendu (ex. 1 234,50) pour le coller sur autoentrepreneur.urssaf.fr.</span>
            </div>
          </>
        ) : <p className="text-sm">Cette période est sur l’année {due.year} : choisissez-la en haut de la page.</p>}
      </Card>

      {/* Année */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={`Total encaissé ${data.year}`} value={euro(data.total.total)} strong />
        <Tile label="Ventes de marchandises" value={euro(data.total.sales)} />
        <Tile label="Prestations de services" value={euro(data.total.services)} />
        <Tile label="Remboursements déduits" value={data.total.refunds ? `− ${euro(data.total.refunds)}` : '—'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.quarters.map((q, i) => (
          <Card key={q.quarter} className="p-4 sm:p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{i + 1}{i === 0 ? 'er' : 'e'} trimestre</h2>
              <Btn variant="ghost" loading={busy === `${data.year}-${q.quarter}`} onClick={() => download({ quarter: `${data.year}-${q.quarter}` }, `${data.year}-${q.quarter}`)}>⬇️ CSV</Btn>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-black/60"><th className="py-1 font-medium">Mois</th><th className="py-1 text-right font-medium">Ventes</th><th className="py-1 text-right font-medium">Prestations</th><th className="py-1 text-right font-medium">Total</th></tr></thead>
              <tbody>
                {data.months.slice(i * 3, i * 3 + 3).map((m, k) => (
                  <tr key={m.month} className="border-t border-sand-200">
                    <td className="py-2">
                      <button type="button" className="capitalize underline decoration-sand-400 hover:decoration-black disabled:no-underline" disabled={!m.count && !m.refunds}
                        title="Télécharger le livre des recettes du mois" onClick={() => download({ month: m.month }, m.month)}>{MONTHS[i * 3 + k]}</button>
                      {m.refunds > 0 && <span className="block text-xs text-black/60">dont − {euro(m.refunds)} remb.</span>}
                    </td>
                    <td className="py-2 text-right">{amount(m.sales)}</td>
                    <td className="py-2 text-right">{amount(m.services)}</td>
                    <td className="py-2 text-right font-medium">{amount(m.total)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-black/70 font-semibold">
                  <td className="py-2">Total</td><td className="py-2 text-right">{amount(q.sales)}</td><td className="py-2 text-right">{amount(q.services)}</td><td className="py-2 text-right">{amount(q.total)}</td>
                </tr>
              </tbody>
            </table>
          </Card>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Btn variant="secondary" loading={busy === String(data.year)} onClick={() => download({ year: String(data.year) }, String(data.year))}>⬇️ Livre des recettes {data.year} (CSV)</Btn>
      </div>
      <p className="mt-4 max-w-3xl text-xs text-black/60">
        Le livre des recettes (date, n° de facture, client, montant, mode de paiement, catégorie) s’ouvre dans Excel ou LibreOffice ; des totaux par catégorie
        sont ajoutés en bas. Les frais Stripe ne sont pas déduits (on déclare le montant payé par le client). Ce récapitulatif aide à préparer la
        déclaration mais ne remplace pas l’avis d’un comptable ou de l’URSSAF en cas de doute.
      </p>
    </>
  );
}

const Tile = ({ label, value, strong }) => (
  <div className={`rounded-xl border px-4 py-3 ${strong ? 'border-black bg-black text-white' : 'border-sand-200 bg-white'}`}>
    <p className={`text-xs ${strong ? 'text-white/70' : 'text-black/70'}`}>{label}</p>
    <p className="text-xl font-semibold">{value}</p>
  </div>
);
