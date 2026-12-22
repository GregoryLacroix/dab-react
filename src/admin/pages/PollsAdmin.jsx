import { useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import { shrinkImage } from '../../services/imageResize.js';
import useQuery from '../../services/useQuery.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, formatDate, inputCls } from '../ui.jsx';

const STATE = { upcoming: ['à venir', 'bg-sand-200'], open: ['en cours', 'bg-emerald-100 text-emerald-900'], closed: ['terminé', 'bg-black text-white'] };
// datetime-local attend « 2027-01-15T18:00 » (heure de Paris)
const local = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const blank = () => ({ title: '', titleEn: '', intro: '', introEn: '', startsAt: local(new Date().toISOString()), endsAt: local(new Date(Date.now() + 14 * 86400000).toISOString()),
  options: [{ label: '', labelEn: '', image: '' }, { label: '', labelEn: '', image: '' }, { label: '', labelEn: '', image: '' }] });

// Vote du prochain motif : créer un vote (2 à 4 esquisses), suivre les résultats, annoncer le galet gagnant
export default function PollsAdmin() {
  const list = useQuery(() => api.polls.adminList(), []); // GET /api/admin/polls
  const [editing, setEditing] = useState(null);           // { id?, ...form } en cours de modification
  const [toDelete, setToDelete] = useState(null);
  const [error, setError] = useState(null);
  const polls = list.data?.data ?? [];

  const startEdit = (p) => setEditing({
    id: p.id, title: p.title, titleEn: p.titleEn ?? '', intro: p.intro ?? '', introEn: p.introEn ?? '', startsAt: local(p.startsAt), endsAt: local(p.endsAt),
    options: p.options.map((o) => ({ id: o.id, label: o.label, labelEn: o.labelEn ?? '', image: o.image, votes: p.results.find((r) => r.id === o.id)?.votes ?? 0 })),
  });

  return (
    <>
      <PageHeader title="Vote du prochain motif">
        {!editing && <Btn onClick={() => setEditing(blank())}>Nouveau vote</Btn>}
      </PageHeader>
      <FeatureToggle feature="polls" label="Proposer le vote du prochain motif" onChanged={() => list.reload()}>
        Activé : une page « Votez pour le prochain galet » (lien en pied de page) et un encadré sur l’accueil présentent vos esquisses ; les visiteurs votent en un clic
        et voient ensuite les résultats. Quand le galet gagnant est peint, vous le reliez à son produit et les votants qui l’ont demandé reçoivent un e-mail.
        Désactivé : la page et l’encadré disparaissent (les votes sont conservés).
      </FeatureToggle>

      {editing && <PollForm initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data && polls.length === 0 && !editing && <p className="text-sm text-black/70">Aucun vote pour le moment : cliquez sur « Nouveau vote » et ajoutez 2 à 4 photos d’esquisses.</p>}
      <div className="grid gap-4">
        {polls.map((p) => <PollCard key={p.id} poll={p} onEdit={() => startEdit(p)} onDelete={() => setToDelete(p)} onChanged={list.reload} />)}
      </div>

      {toDelete && (
        <ConfirmDialog title="Supprimer ce vote ?" message={`« ${toDelete.title} » et ses ${toDelete.votes} vote(s) seront supprimés.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => { try { await api.polls.remove(toDelete.id); list.reload(); } catch (e) { setError(e); } setToDelete(null); }} />
      )}
    </>
  );
}

function PollCard({ poll, onEdit, onDelete, onChanged }) {
  const [state, cls] = STATE[poll.state] ?? STATE.closed;
  const max = Math.max(0, ...poll.results.map((r) => r.votes));
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{poll.title}</h2>
          <p className="text-sm text-black/70">
            <span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{state}</span>
            du {formatDate(poll.startsAt)} au {formatDate(poll.endsAt)} · {poll.votes} vote{poll.votes > 1 ? 's' : ''}
            {poll.subscribers > 0 && ` · ${poll.subscribers} à prévenir`}
          </p>
        </div>
        <div className="flex gap-2">
          <Btn variant="ghost" onClick={onEdit}>Modifier</Btn>
          <Btn variant="ghost" className="text-red-700" onClick={onDelete}>Supprimer</Btn>
        </div>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {poll.options.map((o) => {
          const votes = poll.results.find((r) => r.id === o.id)?.votes ?? 0;
          const pct = poll.votes > 0 ? Math.round((votes * 100) / poll.votes) : 0;
          return (
            <li key={o.id} className={`rounded-lg border p-2 ${votes === max && votes > 0 ? 'border-amber-500' : 'border-sand-200'}`}>
              <img src={o.image} alt="" className="aspect-square w-full rounded-md object-cover" />
              <p className="mt-1 text-sm font-semibold">{votes === max && votes > 0 && '🏆 '}{o.label}</p>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand-200"><div className="h-full bg-black" style={{ width: `${pct}%` }} /></div>
              <p className="text-xs text-black/70">{votes} vote{votes > 1 ? 's' : ''} · {pct} %</p>
            </li>
          );
        })}
      </ul>
      {poll.state === 'closed' && <Announce poll={poll} onChanged={onChanged} />}
    </Card>
  );
}

// Galet gagnant peint : choisir son produit -> lien sur la page du vote + e-mail aux votants inscrits (une fois)
function Announce({ poll, onChanged }) {
  const products = useQuery(() => api.products.list({ perPage: 100 }), []);
  const [productId, setProductId] = useState(poll.productId ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.polls.announce(poll.id, Number(productId));
      setMsg(poll.notifiedAt ? 'Produit relié au vote.' : `Produit relié. ${r.sent} votant${r.sent > 1 ? 's' : ''} prévenu${r.sent > 1 ? 's' : ''} par e-mail.`);
      onChanged();
    } catch (e) { setError(e); }
    setBusy(false);
  };
  return (
    <div className="mt-4 rounded-lg border border-dashed border-sand-400 p-3">
      <p className="text-sm font-semibold">Le galet gagnant est en vente ?</p>
      <p className="mb-2 text-xs text-black/70">
        {poll.notifiedAt ? `Votants prévenus le ${formatDate(poll.notifiedAt)}. Vous pouvez encore changer le produit affiché sur la page du vote.`
          : `Choisissez son produit : il apparaîtra sur la page du vote, et ${poll.subscribers} votant${poll.subscribers > 1 ? 's' : ''} recevr${poll.subscribers > 1 ? 'ont' : 'a'} un e-mail (une seule fois).`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${inputCls} max-w-sm`} value={productId} onChange={(e) => setProductId(e.target.value)} aria-label="Produit du galet gagnant">
          <option value="">Choisir le produit…</option>
          {(products.data?.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}{p.published === false ? ' (brouillon)' : ''}</option>)}
        </select>
        <Btn loading={busy} disabled={!productId} onClick={run}>{poll.notifiedAt ? 'Enregistrer' : 'Relier et prévenir les votants'}</Btn>
      </div>
      {msg && <p className="mt-2 text-sm text-emerald-800" role="status">{msg}</p>}
      {error && <div className="mt-2"><ErrorBox error={error} /></div>}
    </div>
  );
}

function PollForm({ initial, onCancel, onSaved }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null);
  const set = (k, v) => setForm({ ...form, [k]: v });
  const setOpt = (i, k, v) => setForm({ ...form, options: form.options.map((o, j) => (j === i ? { ...o, [k]: v } : o)) });

  const upload = async (i, file) => {
    if (!file) return;
    setUploading(i);
    setError(null);
    try { setOpt(i, 'image', (await api.upload(await shrinkImage(file, 1200))).src); } catch (e) { setError(e); } // POST /api/uploads
    setUploading(null);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { ...form, options: form.options.filter((o) => o.id || o.label.trim() || o.image).map(({ votes, ...o }) => o) };
    try {
      if (form.id) await api.polls.update(form.id, body); else await api.polls.create(body);
      onSaved();
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(v);
      if (!Object.keys(v).length) setError(err);
    }
    setBusy(false);
  };

  return (
    <Card className="mb-6 p-5">
      <form onSubmit={save} className="grid gap-4" noValidate>
        <h2 className="text-lg font-semibold">{form.id ? 'Modifier le vote' : 'Nouveau vote'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Question" hint="Ex. « Quel sera le galet de février ? »" error={errors.title}>
            <input className={inputCls} maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="Question (anglais, facultatif)" error={errors.titleEn}>
            <input className={inputCls} maxLength={120} value={form.titleEn} onChange={(e) => set('titleEn', e.target.value)} />
          </Field>
          <Field label="Petit texte (facultatif)" error={errors.intro}>
            <textarea className={inputCls} rows={2} maxLength={400} value={form.intro} onChange={(e) => set('intro', e.target.value)} />
          </Field>
          <Field label="Petit texte (anglais)" error={errors.introEn}>
            <textarea className={inputCls} rows={2} maxLength={400} value={form.introEn} onChange={(e) => set('introEn', e.target.value)} />
          </Field>
          <Field label="Début du vote" error={errors.startsAt}>
            <input type="datetime-local" className={inputCls} value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
          </Field>
          <Field label="Fin du vote" hint="Le gagnant est annoncé automatiquement à cette date." error={errors.endsAt}>
            <input type="datetime-local" className={inputCls} value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
          </Field>
        </div>

        <div>
          <p className="text-sm font-medium">Esquisses (2 à 4)</p>
          {errors.options && <p role="alert" className="mt-1 text-xs text-red-700">{errors.options}</p>}
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {form.options.map((o, i) => (
              <div key={o.id ?? `new-${i}`} className="grid gap-2 rounded-lg border border-sand-200 bg-white p-3">
                {o.image ? <img src={o.image} alt="" className="aspect-square w-full rounded-md object-cover" />
                  : <div className="grid aspect-square w-full place-items-center rounded-md bg-sand-100 text-3xl">✏️</div>}
                <label className="text-xs font-medium">
                  {o.image ? 'Changer la photo' : 'Photo de l’esquisse'}
                  <input type="file" accept="image/*" className="mt-1 block w-full text-xs" disabled={uploading !== null} onChange={(e) => upload(i, e.target.files?.[0])} />
                </label>
                {uploading === i && <p className="text-xs">Envoi…</p>}
                {errors[`options.${i}.image`] && <p role="alert" className="text-xs text-red-700">{errors[`options.${i}.image`]}</p>}
                <input className={inputCls} placeholder="Nom (ex. Renard d’hiver)" maxLength={80} value={o.label} onChange={(e) => setOpt(i, 'label', e.target.value)} aria-label={`Nom de l’esquisse ${i + 1}`} />
                {errors[`options.${i}.label`] && <p role="alert" className="text-xs text-red-700">{errors[`options.${i}.label`]}</p>}
                <input className={inputCls} placeholder="Nom en anglais (facultatif)" maxLength={80} value={o.labelEn} onChange={(e) => setOpt(i, 'labelEn', e.target.value)} aria-label={`Nom anglais de l’esquisse ${i + 1}`} />
                {o.votes > 0
                  ? <p className="text-xs text-black/60">{o.votes} vote{o.votes > 1 ? 's' : ''} : ne peut plus être retirée</p>
                  : form.options.length > 2 && <button type="button" className="justify-self-start text-xs text-red-700 underline" onClick={() => set('options', form.options.filter((_, j) => j !== i))}>Retirer</button>}
              </div>
            ))}
            {form.options.length < 4 && (
              <button type="button" className="grid min-h-40 place-items-center rounded-lg border-2 border-dashed border-sand-400 text-sm font-medium hover:bg-sand-100"
                onClick={() => set('options', [...form.options, { label: '', labelEn: '', image: '' }])}>+ Ajouter une esquisse</button>
            )}
          </div>
        </div>
        {error && <ErrorBox error={error} />}
        <div className="flex flex-wrap gap-2">
          <Btn type="submit" loading={busy}>{form.id ? 'Enregistrer' : 'Lancer le vote'}</Btn>
          <Btn variant="ghost" onClick={onCancel}>Annuler</Btn>
        </div>
      </form>
    </Card>
  );
}
