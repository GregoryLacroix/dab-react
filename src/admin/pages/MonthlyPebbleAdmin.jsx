import { useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const monthLabel = (m) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${m}-15T12:00:00`));
const nextMonth = (m) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
const EMPTY = { month: '', productId: '', title: '', titleEn: '', story: '', storyEn: '' };

// Galet du mois : une pièce mise en avant sur l'accueil chaque mois, programmable à l'avance
export default function MonthlyPebbleAdmin() {
  const query = useQuery(() => api.pebbleOfMonth.adminList(), []);           // GET /api/admin/pebble-of-the-month
  const products = useQuery(() => api.products.list({ perPage: 100 }), []);   // tous les produits (publiés ou non)
  const [form, setForm] = useState(null); // null = formulaire fermé ; { id?, … }
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);
  const current = query.data?.currentMonth;
  const list = query.data?.data ?? [];
  const productList = products.data?.data ?? [];

  const open = (p) => {
    setErrors({});
    setMessage(null);
    if (p) setForm({ id: p.id, month: p.month, productId: String(p.product.id), title: p.title ?? '', titleEn: p.titleEn ?? '', story: p.story ?? '', storyEn: p.storyEn ?? '' });
    else {
      // Premier mois libre à partir du mois en cours
      let m = current ?? new Date().toISOString().slice(0, 7);
      while (list.some((x) => x.month === m)) m = nextMonth(m);
      setForm({ ...EMPTY, month: m });
    }
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const body = { ...form, productId: Number(form.productId) || null };
      if (form.id) await api.pebbleOfMonth.update(form.id, body); else await api.pebbleOfMonth.create(body);
      setMessage(`Galet de ${monthLabel(form.month)} enregistré.`);
      setForm(null);
      query.reload();
    } catch (err) {
      const v = fieldErrors(err);
      if (Object.keys(v).length) setErrors(v); else setError(err);
    }
    setBusy(false);
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader title="Galet du mois">{!form && <Btn onClick={() => open(null)}>+ Programmer un mois</Btn>}</PageHeader>
      <FeatureToggle feature="monthlyPebble" label="Afficher le galet du mois" onChanged={() => query.reload()}>
        Activé : chaque mois, la pièce choisie est mise en avant sur l’accueil avec son histoire et un compte à rebours jusqu’à la fin du mois, et un bandeau apparaît sur sa fiche.
        Le mois suivant, elle laisse automatiquement la place au galet programmé. Astuce : pour une vraie édition limitée, donnez-lui un stock réduit.
      </FeatureToggle>
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {(error || query.error) && <div className="mb-4"><ErrorBox error={error ?? query.error} onRetry={query.error ? query.reload : undefined} /></div>}
      {removing && (
        <ConfirmDialog title={`Supprimer le galet de ${monthLabel(removing.month)} ?`} confirmLabel="Supprimer" message="Le produit n’est pas supprimé : il n’est simplement plus mis en avant ce mois-là."
          onCancel={() => setRemoving(null)}
          onConfirm={async () => { try { await api.pebbleOfMonth.remove(removing.id); setMessage('Galet du mois supprimé.'); query.reload(); } catch (e) { setError(e); } setRemoving(null); }} />
      )}

      {form && (
        <Card className="mb-6 p-5">
          <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
            <h2 className="text-lg font-semibold sm:col-span-2">{form.id ? 'Modifier' : 'Programmer'} le galet de {form.month ? monthLabel(form.month) : '…'}</h2>
            <Field label="Mois" error={errors.month}><input type="month" className={inputCls} value={form.month} onChange={set('month')} /></Field>
            <Field label="Galet mis en avant" error={errors.productId}>
              <select className={inputCls} value={form.productId} onChange={set('productId')}>
                <option value="">— Choisir un produit —</option>
                {productList.map((p) => <option key={p.id} value={p.id}>{p.name}{p.published === false ? ' (brouillon)' : ''}{p.stock <= 0 ? ' (épuisé)' : ''}</option>)}
              </select>
            </Field>
            <Field label="Titre (facultatif)" hint="Par défaut : le nom du produit" error={errors.title}><input className={inputCls} maxLength={120} value={form.title} onChange={set('title')} placeholder="Le renard des neiges" /></Field>
            <Field label="Titre (anglais)" error={errors.titleEn}><input className={inputCls} maxLength={120} value={form.titleEn} onChange={set('titleEn')} /></Field>
            <Field label="Son histoire" hint="Inspiration, technique, anecdote… affichée sur l’accueil et sur la fiche" error={errors.story}>
              <textarea className={inputCls} rows={5} maxLength={2000} value={form.story} onChange={set('story')} placeholder="Ce mois-ci, la neige m’a inspiré ce petit renard tout en douceur…" />
            </Field>
            <Field label="Son histoire (anglais)" error={errors.storyEn}><textarea className={inputCls} rows={5} maxLength={2000} value={form.storyEn} onChange={set('storyEn')} /></Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Btn type="submit" loading={busy}>Enregistrer</Btn>
              <Btn variant="ghost" onClick={() => setForm(null)} disabled={busy}>Annuler</Btn>
            </div>
          </form>
        </Card>
      )}

      {query.loading && list.length === 0 && <Loading />}
      {!query.loading && list.length === 0 && !form && <Card className="p-8 text-center text-sm">Aucun galet du mois programmé : cliquez sur « Programmer un mois ».</Card>}
      <div className="grid gap-3">
        {list.map((p) => {
          const state = p.month === current ? 'current' : p.month > current ? 'future' : 'past';
          return (
            <Card key={p.id} className={`flex flex-wrap items-center gap-4 p-4 ${state === 'past' ? 'opacity-60' : ''} ${state === 'current' ? 'ring-2 ring-black' : ''}`}>
              {p.product.images?.[0]?.src ? <img src={p.product.images[0].src} alt="" className="h-16 w-16 rounded-lg object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-lg bg-sand-100 text-2xl">🌟</span>}
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold capitalize">{monthLabel(p.month)}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold normal-case ${state === 'current' ? 'bg-black text-white' : state === 'future' ? 'bg-sand-200' : 'bg-sand-100'}`}>
                    {state === 'current' ? 'en ce moment' : state === 'future' ? 'programmé' : 'passé'}
                  </span>
                </p>
                <p>{p.title || p.product.name}{p.title && <span className="text-black/60"> · {p.product.name}</span>}</p>
                {(!p.product.published || p.product.stock <= 0) && <p className="text-xs text-amber-800">{!p.product.published ? '⚠️ Produit en brouillon : il ne sera pas affiché.' : 'Épuisé : affiché « déjà adopté ».'}</p>}
              </div>
              <div className="flex gap-2">
                <Btn variant="ghost" onClick={() => open(p)}>Modifier</Btn>
                <Btn variant="danger" onClick={() => setRemoving(p)}>Supprimer</Btn>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
