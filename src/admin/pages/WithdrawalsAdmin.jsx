import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, Pagination } from '../ui.jsx';

const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso));
const TABS = [['new', 'À traiter'], ['handled', 'Traitées'], ['', 'Toutes']];

// Rétractations envoyées en ligne (« Renoncer au contrat ici ») : le client a déjà reçu son accusé de réception.
// Traitez-les comme un retour (adresse de retour, remboursement), puis marquez-les « traitées ».
export default function WithdrawalsAdmin() {
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(() => api.withdrawals.adminList({ status: status || undefined, page }), [status, page]); // GET /api/admin/withdrawals
  const list = query.data?.data ?? [];
  const meta = query.data?.meta;

  const toggle = async (w) => {
    setBusy(w.id);
    setError(null);
    try {
      await api.withdrawals.setHandled(w.id, w.status !== 'handled'); // PATCH /api/admin/withdrawals/{id}
      query.reload();
      window.dispatchEvent(new Event('dab:returns')); // rafraîchit les pastilles du menu
    } catch (e) { setError(e); }
    setBusy(null);
  };

  return (
    <>
      <PageHeader title="Rétractations" />
      <Card className="mb-6 p-5 text-sm">
        <p>Les clients se rétractent en ligne avec le lien <strong>« Renoncer au contrat ici »</strong> du pied de page (obligatoire depuis le 19 juin 2026), avec ou sans compte.
          Ils reçoivent aussitôt un accusé de réception par e-mail, et vous une alerte. Envoyez-leur l’adresse de retour si besoin, remboursez la commande
          (articles + livraison initiale au tarif standard) dans les 14 jours, puis marquez la rétractation comme traitée.</p>
      </Card>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={status === v} onClick={() => { setStatus(v); setPage(1); }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${status === v ? 'bg-black text-white' : 'bg-sand-200 hover:bg-sand-300'}`}>{label}</button>
        ))}
      </div>
      {(error || query.error) && <div className="mb-4"><ErrorBox error={error ?? query.error} onRetry={query.error ? query.reload : undefined} /></div>}
      {query.loading && list.length === 0 && <Loading />}
      {!query.loading && list.length === 0 && <Card className="p-8 text-center text-sm">{status === 'new' ? 'Aucune rétractation à traiter.' : 'Aucune rétractation.'}</Card>}

      <div className="grid gap-4">
        {list.map((w) => (
          <Card key={w.id} className={`p-5 text-sm ${w.status === 'handled' ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold">{w.firstName} {w.lastName} · {w.orderRef}</p>
                <p className="text-black/70">{w.reference} · envoyée le {when(w.submittedAt)} · {w.email}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {w.orderFound && <Link className="self-center underline" to={`/admin/commandes?q=${w.orderRef}`}>Voir la commande</Link>}
                <Btn variant={w.status === 'handled' ? 'ghost' : 'primary'} loading={busy === w.id} onClick={() => toggle(w)}>{w.status === 'handled' ? 'Remettre à traiter' : 'Marquer traitée'}</Btn>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {!w.orderFound && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">⚠️ Commande non retrouvée avec ce numéro et cet e-mail : vérifiez avec le client</span>}
              {w.withinPeriod === false && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Envoyée après le délai de 14 jours</span>}
              {w.withinPeriod === true && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Dans le délai</span>}
              {!w.ackSent && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-900">Accusé de réception non parti : écrivez au client</span>}
            </div>
            <dl className="mt-3 grid gap-1 sm:grid-cols-[10rem_1fr]">
              <dt className="text-black/70">Articles</dt><dd className="whitespace-pre-line">{w.items || 'Toute la commande'}</dd>
              {w.message && <><dt className="text-black/70">Message</dt><dd className="whitespace-pre-line">{w.message}</dd></>}
            </dl>
          </Card>
        ))}
      </div>
      {meta && meta.pageCount > 1 && <div className="mt-4"><Pagination page={meta.page} pageCount={meta.pageCount} size={meta.perPage} total={meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>}
    </>
  );
}
