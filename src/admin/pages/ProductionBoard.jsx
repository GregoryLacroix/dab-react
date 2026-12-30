import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { shrinkImage } from '../../services/imageResize.js';
import useQuery from '../../services/useQuery.js';
import { Btn, ErrorBox, Loading, PageHeader, formatDate, inputCls } from '../ui.jsx';
import MandalaThumb from '../MandalaThumb.jsx';
import LettersThumb from '../LettersThumb.jsx';

// Colonnes du tableau ; « step » = étape du carnet de suivi proposée quand une commande y arrive
const COLUMNS = [
  { key: 'todo', label: 'À peindre', emoji: '🎨' },
  { key: 'drying', label: 'Séchage', emoji: '⏳', step: 'paint', message: 'La peinture est terminée, place au séchage !' },
  { key: 'varnish', label: 'Vernis', emoji: '✨', step: 'varnish', message: 'Votre galet reçoit son vernis protecteur.' },
  { key: 'ready', label: 'Prêt à emballer', emoji: '📦', step: 'ready', message: 'Votre commande est prête : elle part très bientôt !' },
];
const SHIPPING = { colissimo: 'Colissimo', relay: 'Mondial Relay', letter: 'Lettre suivie' };
const customText = (c) => [c?.name && `« ${c.name} »`, c?.color, c?.theme, c?.mandala && `Mandala « ${c.mandala.name} »`].filter(Boolean).join(' · ');

// Tableau de production : les commandes payées à fabriquer, de « À peindre » à « Prêt à emballer ». Pour vous seule.
export default function ProductionBoard() {
  const { data, error, loading, reload } = useQuery(() => api.production.list(), []); // GET /api/admin/production
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('todo');           // colonne affichée sur téléphone
  const [moveError, setMoveError] = useState(null);
  const [carnet, setCarnet] = useState(null);       // { order, column } : proposer l'étape du carnet
  const [dragging, setDragging] = useState(null);
  useEffect(() => { if (data) setItems(data.data); }, [data]);

  const move = async (order, stage) => {
    if (order.stage === stage) return;
    const before = order.stage;
    setItems((l) => l.map((o) => (o.id === order.id ? { ...o, stage } : o))); // tout de suite à l'écran
    setMoveError(null);
    try {
      await api.production.move(order.id, stage); // PATCH /api/admin/production/{ref}
      const col = COLUMNS.find((c) => c.key === stage);
      const forward = COLUMNS.findIndex((c) => c.key === stage) > COLUMNS.findIndex((c) => c.key === before);
      if (data?.progress && col.step && forward) setCarnet({ order, column: col });
    } catch (e) {
      setItems((l) => l.map((o) => (o.id === order.id ? { ...o, stage: before } : o)));
      setMoveError(e);
    }
  };

  if (loading && !data) return <><PageHeader title="Production" /><Loading /></>;
  if (error && !data) return <><PageHeader title="Production" /><ErrorBox error={error} onRetry={reload} /></>;

  const by = (key) => items.filter((o) => o.stage === key);
  return (
    <>
      <PageHeader title="Production">
        <Btn variant="ghost" onClick={reload}>Actualiser</Btn>
      </PageHeader>
      <p className="mb-4 max-w-3xl text-sm text-black/80">
        Les commandes payées pas encore expédiées, de la plus ancienne à la plus récente. Faites-les avancer avec les flèches
        {' '}(ou en les glissant d’une colonne à l’autre sur ordinateur). Ce tableau sert à vous organiser : le client ne le voit pas.
        {data.progress && ' En avançant une commande, vous pouvez ajouter l’étape à son carnet de suivi.'}
      </p>
      {moveError && <div className="mb-4"><ErrorBox error={moveError} /></div>}

      {/* Téléphone : une colonne à la fois */}
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-sand-200 p-1 md:hidden" role="tablist" aria-label="Étapes">
        {COLUMNS.map((c) => (
          <button key={c.key} type="button" role="tab" aria-selected={tab === c.key} onClick={() => setTab(c.key)}
            className={`rounded-lg px-1 py-2 text-xs font-semibold leading-tight ${tab === c.key ? 'bg-white text-black shadow' : 'text-black/70'}`}>
            <span className="block text-base" aria-hidden="true">{c.emoji}</span>{c.label}<span className="block">({by(c.key).length})</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {COLUMNS.map((c, ci) => (
          <section key={c.key} aria-label={c.label} data-col={c.key}
            className={`${tab === c.key ? 'block' : 'hidden'} min-w-0 rounded-xl bg-sand-100 p-2 md:block ${dragging ? 'outline-dashed outline-2 outline-sand-400' : ''}`}
            onDragOver={(e) => { if (dragging) e.preventDefault(); }}
            onDrop={(e) => { e.preventDefault(); const o = items.find((x) => x.id === dragging); setDragging(null); if (o) move(o, c.key); }}>
            <h2 className="mb-2 hidden px-1 text-sm font-semibold md:block">{c.emoji} {c.label} ({by(c.key).length})</h2>
            <ul className="grid gap-2">
              {by(c.key).map((o) => (
                <li key={o.id} draggable onDragStart={() => setDragging(o.id)} onDragEnd={() => setDragging(null)}
                  className={`rounded-lg border bg-white p-3 text-sm shadow-sm ${o.days >= 7 ? 'border-red-300' : 'border-sand-200'} ${dragging === o.id ? 'opacity-40' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/admin/commandes?q=${o.id}&open=${o.id}`} className="font-semibold underline">{o.id}</Link>
                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${o.days >= 7 ? 'bg-red-100 text-red-800' : o.days >= 4 ? 'bg-amber-100 text-amber-900' : 'bg-sand-200 text-black/70'}`}
                      title={`Payée le ${formatDate(o.paidAt)}`}>{o.days === 0 ? 'aujourd’hui' : `${o.days} j`}</span>
                  </div>
                  <p className="truncate text-black/80">{o.customer}</p>
                  <ul className="mt-1 grid gap-0.5">
                    {o.items.map((i, k) => (
                      <li key={k}><span className="font-medium">{i.qty} × {i.name}</span>{customText(i.custom) && <span className="block text-xs text-violet-800">{customText(i.custom)}</span>}{i.custom?.mandala && <MandalaThumb mandala={i.custom.mandala} size="w-24" />}{i.custom?.letters && <LettersThumb letters={i.custom.letters} size="w-36" />}</li>
                    ))}
                  </ul>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-black/70">
                    {o.giftWrap && <span>🎁 emballage</span>}{o.giftMessage && <span>💌 mot</span>}{o.shippingMethod && <span>🚚 {SHIPPING[o.shippingMethod] ?? o.shippingMethod}</span>}
                  </p>
                  {o.note && <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs">🗒️ {o.note}</p>}
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" aria-label={`Revenir à « ${COLUMNS[ci - 1]?.label} »`} disabled={ci === 0} onClick={() => move(o, COLUMNS[ci - 1].key)}
                      className="min-h-[2.5rem] rounded-lg border border-sand-300 px-3 disabled:opacity-30">←</button>
                    {ci < COLUMNS.length - 1 ? (
                      <button type="button" onClick={() => move(o, COLUMNS[ci + 1].key)}
                        className="min-h-[2.5rem] flex-1 rounded-lg bg-black px-3 text-sm font-semibold text-white hover:bg-neutral-700">{COLUMNS[ci + 1].emoji} {COLUMNS[ci + 1].label} →</button>
                    ) : (
                      <Link to={`/admin/commandes?q=${o.id}&open=${o.id}`} className="flex min-h-[2.5rem] flex-1 items-center justify-center rounded-lg bg-black px-3 text-sm font-semibold text-white hover:bg-neutral-700">📦 Expédier</Link>
                    )}
                  </div>
                </li>
              ))}
              {by(c.key).length === 0 && <li className="px-2 py-6 text-center text-sm text-black/60">Rien ici.</li>}
            </ul>
          </section>
        ))}
      </div>
      {carnet && <CarnetDialog {...carnet} onClose={() => setCarnet(null)} />}
    </>
  );
}

// « Ajouter l'étape au carnet de suivi ? » : photo facultative (appareil photo), message pré-rempli, e-mail au client
function CarnetDialog({ order, column, onClose }) {
  const [message, setMessage] = useState(column.message);
  const [photo, setPhoto] = useState(null);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false); // étape enregistrée mais e-mail non parti : on ne propose plus que Fermer
  const [error, setError] = useState(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async () => {
    setBusy(true); setError(null);
    try {
      const file = photo ? await shrinkImage(photo) : null;
      const res = await api.progress.add({ ref: order.id, step: column.step, message: message.trim(), notify: notify ? '1' : '0', photo: file }); // POST /api/admin/progress/entries
      if (res?.mailError) {
        setSaved(true); setBusy(false);
        setError(new Error(`Étape ajoutée au carnet, mais l’e-mail n’est pas parti : ${res.mailError} — vous pourrez le renvoyer depuis Ventes → Carnets de suivi.`));
        return;
      }
      onClose();
    } catch (e) { setError(e); setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-3 sm:place-items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="carnet-title" className="grid w-full max-w-md gap-3 rounded-xl bg-sand-50 p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="carnet-title" className="text-lg font-semibold">📖 Ajouter au carnet de {order.customer.split(' ')[0]} ?</h2>
        <p className="text-sm text-black/70">{order.id} est passée à « {column.label} ». Le client verra cette étape dans son carnet de suivi.</p>
        <label className="grid gap-1 text-sm font-medium">Message
          <textarea className={inputCls} rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </label>
        <label className="inline-flex min-h-[2.75rem] cursor-pointer items-center gap-2 rounded-lg border border-black px-4 py-2 text-sm font-semibold">
          📷 {photo ? `Photo : ${photo.name}` : 'Ajouter une photo (facultatif)'}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Prévenir le client par e-mail</label>
        {error && <ErrorBox error={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          {saved ? <Btn onClick={onClose}>Fermer</Btn> : (<>
            <Btn variant="ghost" onClick={onClose} disabled={busy}>Pas cette fois</Btn>
            <Btn loading={busy} onClick={save}>Ajouter au carnet</Btn>
          </>)}
        </div>
      </div>
    </div>
  );
}
