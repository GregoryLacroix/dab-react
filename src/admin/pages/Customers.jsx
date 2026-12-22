import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import usePaged, { useDebounced } from '../usePaged.js';
import { Card, ErrorBox, Loading, PageHeader, Pagination, StatusBadge, euro, formatDate, inputCls } from '../ui.jsx';
import PrivateNote from '../PrivateNote.jsx';

const td = 'px-4 py-3';
const SORTS = [['recent', 'Inscrits récemment'], ['oldest', 'Inscrits en premier'], ['name', 'Nom (A → Z)']];
const PROVIDER = { google: 'Google', facebook: 'Facebook' };

const Tag = ({ className = 'bg-sand-200 text-black/80', children }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>{children}</span>
);

// Clients : comptes inscrits, commandes payées, total dépensé, newsletter. Un clic sur un nom ouvre sa fiche (toutes ses commandes).
export default function Customers() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') ?? ''); // ?q=… : lien depuis la recherche rapide
  const [sort, setSort] = useState('recent');
  const [open, setOpen] = useState(null);
  const search = useDebounced(q);
  // GET /api/admin/customers?q=…&sort=…&page=…&perPage=…
  const paged = usePaged((params) => api.customers.list(params), { q: search || undefined, sort }, 25);
  // Lien depuis la recherche rapide (?q=…&open=…) : l'élément demandé s'ouvre dès qu'il apparaît dans la liste
  const openParam = params.get('open');
  useEffect(() => {
    const hit = openParam && paged.items.find((x) => String(x.id) === openParam);
    if (hit) setOpen(hit.id);
  }, [openParam, paged.items]);
  const summary = useQuery(() => api.customers.summary(), []);

  return (
    <>
      <PageHeader title="Clients" />

      {summary.data && (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Comptes clients" value={summary.data.total} />
          <Stat label="Nouveaux ce mois-ci" value={summary.data.newThisMonth} />
          <Stat label="Ont déjà commandé" value={summary.data.withOrders} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className={`${inputCls} max-w-xs`} placeholder="Rechercher (nom, e-mail)" aria-label="Rechercher un client"
          value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
        <select className={`${inputCls} w-auto`} aria-label="Trier" value={sort} onChange={(e) => { setSort(e.target.value); paged.resetPage(); }}>
          {SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}

      <Card className={paged.loading && paged.items.length > 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={paged.loading}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Inscrit le</th>
                <th className="px-4 py-3 font-medium">Commandes</th>
                <th className="px-4 py-3 font-medium">Total dépensé</th>
                <th className="px-4 py-3 font-medium">Dernière commande</th>
                <th className="px-4 py-3 font-medium">Newsletter</th>
              </tr>
            </thead>
            <tbody>
              {paged.items.map((c) => (
                <Fragment key={c.id}>
                  <tr className="border-t border-sand-200 align-top">
                    <td className={td}>
                      <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}
                        className="text-left font-semibold text-black hover:underline">{c.name || '(sans nom)'}</button>
                      <span className="block text-xs text-black/70">{c.email}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {c.isAdmin && <Tag className="bg-black text-white">Admin</Tag>}
                        {!c.verified && <Tag className="bg-amber-100 text-amber-800">E-mail non confirmé</Tag>}
                        {c.twoFactor && <Tag className="bg-emerald-100 text-emerald-800">2FA</Tag>}
                        {c.providers.map((p) => <Tag key={p}>{PROVIDER[p] ?? p}</Tag>)}
                        {c.note && <Tag className="bg-amber-100 text-amber-900"><span title={c.note}>🗒️ Note</span></Tag>}
                      </span>
                    </td>
                    <td className={td}>{formatDate(c.createdAt)}</td>
                    <td className={td}>{c.orders}</td>
                    <td className={`${td} font-semibold`}>{c.spent > 0 ? euro(c.spent) : '—'}</td>
                    <td className={td}>{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                    <td className={td}><Newsletter value={c.newsletter} /></td>
                  </tr>
                  {open === c.id && (
                    <tr className="bg-sand-50"><td colSpan={6} className="px-4 py-4"><CustomerCard id={c.id} onNoteChange={paged.reload} /></td></tr>
                  )}
                </Fragment>
              ))}
              {!paged.loading && paged.items.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center">{search ? 'Aucun client ne correspond à cette recherche.' : 'Aucun compte client pour le moment.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {paged.loading && paged.items.length === 0 && <Loading />}
        <Pagination {...paged.pager} />
      </Card>
      <p className="mt-3 text-xs text-black/70">
        « Commandes » et « Total dépensé » comptent les commandes payées, expédiées ou livrées, passées depuis le compte ou avec la même adresse e-mail.
      </p>
    </>
  );
}

const Stat = ({ label, value }) => (
  <Card className="p-4"><p className="text-sm text-black/70">{label}</p><p className="text-2xl font-semibold text-black">{value}</p></Card>
);

const Newsletter = ({ value }) => {
  if (!value) return <span className="text-black/60">Non inscrit</span>;
  return value.status === 'confirmé'
    ? <span>Abonné·e <span className="block text-xs text-black/70">depuis le {formatDate(value.since)}</span></span>
    : <span className="text-amber-800">En attente de confirmation</span>;
};

// Fiche d'un client (chargée à l'ouverture) : compte, connexion, et toutes ses commandes avec un lien vers chacune
function CustomerCard({ id, onNoteChange }) {
  const [state, setState] = useState({ data: null, error: null });
  const load = () => {
    setState({ data: null, error: null });
    api.customers.get(id).then((data) => setState({ data, error: null }), (error) => setState({ data: null, error })); // GET /api/admin/customers/{id}
  };
  useEffect(load, [id]);

  if (state.error) return <ErrorBox error={state.error} onRetry={load} />;
  if (!state.data) return <Loading label="Chargement de la fiche…" />;
  const c = state.data;
  const orders = Array.isArray(c.orders) ? c.orders : []; // liste des commandes (fiche)
  const login = [c.hasPassword && 'mot de passe', ...c.providers.map((p) => PROVIDER[p] ?? p)].filter(Boolean).join(' + ') || '—';

  return (
    <div className="grid gap-6 text-sm md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="grid content-start gap-1">
        <p className="font-semibold">Compte</p>
        <p>Inscrit le {formatDate(c.createdAt)}{c.verified ? '' : ' · e-mail pas encore confirmé'}</p>
        <p>Connexion : {login}</p>
        <p>Double authentification : {c.twoFactor ? 'activée' : 'non'}</p>
        <p>Newsletter : <Newsletter value={c.newsletter} /></p>
        <p className="mt-2"><a className="underline" href={`mailto:${c.email}`}>Écrire à {c.email}</a></p>
        <div className="mt-3">
          <PrivateNote label="Note sur ce client" placeholder="Ex. : préfère le bleu, a déjà commandé un prénom, allergique aux paillettes…" value={c.note}
            onSave={async (t) => { const r = await api.customers.saveNote(c.email, t); setState((st) => ({ ...st, data: { ...st.data, note: r.note } })); onNoteChange?.(); }} />
          <p className="mt-1 text-xs text-black/60">Elle s’affiche aussi dans le détail de chacune de ses commandes.</p>
        </div>
      </div>
      <div>
        <p className="mb-2 font-semibold">Commandes ({orders.length})</p>
        {orders.length === 0 ? <p>Aucune commande.</p> : (
          <ul className="grid gap-2">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sand-200 bg-white px-3 py-2">
                <Link className="font-semibold text-black underline" to={`/admin/commandes?q=${encodeURIComponent(o.id)}`}>{o.id}</Link>
                <span className="text-black/70">{formatDate(o.date)}</span>
                <span className="font-semibold">{euro(o.total)}</span>
                <span>{o.refunded ? <StatusBadge status="annulée" /> : <StatusBadge status={o.status} />}{o.refunded && <span className="ml-1 text-xs text-black/70">(remboursée)</span>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
