import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import usePaged, { useDebounced } from '../usePaged.js';
import { Card, ErrorBox, Loading, PageHeader, Pagination, inputCls } from '../ui.jsx';

// Journal d'activité du back-office : qui a fait quoi, quand (lecture seule, 12 mois conservés)
const CATEGORIES = [
  ['', 'Toutes les rubriques'],
  ['security', 'Connexions et sécurité'],
  ['orders', 'Commandes et retours'],
  ['catalog', 'Catalogue'],
  ['quotes', 'Devis et ateliers'],
  ['marketing', 'Promotions et newsletter'],
  ['content', 'Contenu du site'],
];
const CAT_CLS = {
  security: 'bg-red-100 text-red-900', orders: 'bg-sky-100 text-sky-900', catalog: 'bg-amber-100 text-amber-900',
  quotes: 'bg-violet-100 text-violet-900', marketing: 'bg-pink-100 text-pink-900', content: 'bg-emerald-100 text-emerald-900',
};
const DETAIL_LABELS = {
  status: 'statut', amount: 'montant', other: 'montant en plus', restock: 'remis en stock', reason: 'motif', price: 'prix', stock: 'stock',
  percent: 'remise', depositPercent: 'acompte', published: 'publié', enabled: 'activé', code: 'code', sendAt: 'envoi prévu', subject: 'objet',
  lines: 'articles', method: 'méthode',
};
const METHODS = { password: 'mot de passe', 'password+2fa': 'mot de passe + double authentification', oauth: 'Google / Facebook' };
const UNITS = { amount: ' €', other: ' €', price: ' €', percent: ' %', depositPercent: ' %' };

const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso));

function details(d) {
  if (!d) return null;
  return Object.entries(d).map(([k, v]) => {
    const value = k === 'method' ? (METHODS[v] ?? v) : typeof v === 'boolean' ? (v ? 'oui' : 'non') : `${String(v).replace('.', ',')}${UNITS[k] ?? ''}`;
    return `${DETAIL_LABELS[k] ?? k} : ${value}`;
  }).join(' · ');
}

// Élément concerné : les références de commande mènent à la commande
function Target({ value }) {
  if (!value) return <span className="text-black/50">—</span>;
  if (/^CMD-\d+$/.test(value)) return <Link className="underline" to={`/admin/commandes?q=${value}`}>{value}</Link>;
  return <span>{value}</span>;
}

export default function Activity() {
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  // GET /api/admin/activity?category=…&q=…&page=…&perPage=…
  const paged = usePaged((params) => api.activity.list(params), { category: category || undefined, q: search || undefined }, 50);

  return (
    <>
      <PageHeader title="Journal d’activité" />
      <p className="mb-4 max-w-3xl text-sm text-black/80">
        Les actions faites dans le back-office (remboursements, prix modifiés, devis envoyés…) et les connexions, avec la date,
        l’administrateur et l’adresse IP. Une connexion ou un échec que vous ne reconnaissez pas ? Changez votre mot de passe et activez
        la double authentification. Les lignes sont conservées 12 mois.
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className={`${inputCls} w-auto`} aria-label="Rubrique" value={category} onChange={(e) => { setCategory(e.target.value); paged.resetPage(); }}>
          {CATEGORIES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <input className={`${inputCls} max-w-xs`} placeholder="Rechercher (référence, produit, e-mail, IP)" aria-label="Rechercher dans le journal"
          value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
      </div>
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}

      <Card className={paged.loading && paged.items.length > 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={paged.loading}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Élément</th>
                <th className="px-4 py-3 font-medium">Précisions</th>
                <th className="px-4 py-3 font-medium">Par</th>
                <th className="px-4 py-3 font-medium">Adresse IP</th>
              </tr>
            </thead>
            <tbody>
              {paged.items.map((row) => (
                <tr key={row.id} className={`border-t border-sand-200 align-top ${row.action.endsWith('_failed') ? 'bg-red-50' : ''}`}>
                  <td className="whitespace-nowrap px-4 py-3">{when(row.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${CAT_CLS[row.category] ?? 'bg-sand-200'}`}>
                      {CATEGORIES.find(([v]) => v === row.category)?.[1] ?? 'Autre'}
                    </span>
                    <span className="font-medium">{row.label}</span>
                  </td>
                  <td className="px-4 py-3"><Target value={row.target} /></td>
                  <td className="px-4 py-3 text-black/80">{details(row.details) ?? <span className="text-black/50">—</span>}</td>
                  <td className="px-4 py-3">{row.user}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{row.ip ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {paged.loading && paged.items.length === 0 && <Loading />}
        {!paged.loading && !paged.error && paged.items.length === 0 && (
          <p className="p-6 text-center text-sm text-black/70">
            {category || search ? 'Aucune ligne ne correspond à ces filtres.' : 'Le journal est vide pour l’instant : les prochaines actions du back-office apparaîtront ici.'}
          </p>
        )}
      </Card>
      <div className="mt-4"><Pagination {...paged.pager} /></div>
    </>
  );
}
