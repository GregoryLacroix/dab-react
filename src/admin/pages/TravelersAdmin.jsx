import { useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { shrinkImage } from '../../services/imageResize.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const EMPTY = { name: '', nameEn: '', story: '', storyEn: '', image: '', startPlace: '', startLat: '', startLng: '', releasedAt: '', published: true };
const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));
const pageUrl = (code) => `${window.location.origin}/galet-voyageur/${code}`;
const qrOf = async (code, width = 600) => (await import('qrcode')).default.toDataURL(pageUrl(code), { width, margin: 1, errorCorrectionLevel: 'M' });
const notifyBadges = () => window.dispatchEvent(new Event('dab:reviews')); // rafraîchit les pastilles du menu

// Galets voyageurs : activation, galets (QR code, étiquettes), découvertes à modérer
export default function TravelersAdmin() {
  const [tab, setTab] = useState('pebbles');
  const query = useQuery(() => api.travelers.adminList(), []); // GET /api/admin/travelers
  const pending = query.data?.pendingPhotos ?? 0;
  return (
    <>
      <PageHeader title="Galets voyageurs" />
      <FeatureToggle feature="travelers" label="Afficher les galets voyageurs sur le site" onChanged={() => query.reload()}>
        Activé : page « Les galets voyageurs » (lien dans le pied de page) avec la carte de leurs voyages, et page de chaque galet
        (celle du QR code) où ceux qui le trouvent racontent leur découverte. Désactivé : rien n’est visible, les QR codes mènent à une page introuvable.
      </FeatureToggle>
      <div className="mb-4 flex flex-wrap gap-2">
        {[['pebbles', 'Mes galets'], ['sightings', `Découvertes${pending ? ` (${pending} photo${pending > 1 ? 's' : ''} à valider)` : ''}`]].map(([v, label]) => (
          <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${tab === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
        ))}
      </div>
      {tab === 'pebbles' ? <Pebbles query={query} /> : <Sightings onChanged={() => { query.reload(); notifyBadges(); }} />}
    </>
  );
}

function Pebbles({ query }) {
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [qr, setQr] = useState(null); // { pebble, src }
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const list = query.data?.data ?? [];

  const showQr = async (p) => { try { setQr({ pebble: p, src: await qrOf(p.code) }); } catch (err) { setError(err); } };

  // Étiquettes à imprimer : QR code + petit texte, pour le dos du galet ou une carte glissée à côté
  const printLabels = async () => {
    const items = list.filter((p) => p.published);
    if (!items.length) return;
    const win = window.open('', '_blank');
    if (!win) { setError(new Error('Autorisez les fenêtres pop-up pour imprimer les étiquettes.')); return; }
    const labels = await Promise.all(items.map(async (p) => `<div class="l"><img src="${await qrOf(p.code, 300)}" alt=""><p><b>Galet voyageur</b><br>Tu m’as trouvé ? Scanne-moi !<br><small>n° ${p.code}</small></p></div>`));
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Étiquettes galets voyageurs</title><style>
      body{font-family:system-ui,sans-serif;margin:10mm} .g{display:flex;flex-wrap:wrap;gap:6mm}
      .l{width:45mm;border:1px dashed #999;border-radius:4mm;padding:3mm;text-align:center;break-inside:avoid}
      img{width:32mm;height:32mm} p{margin:1mm 0 0;font-size:9pt;line-height:1.25} small{font-size:8pt;letter-spacing:.5pt}
      @media print{.hint{display:none}}</style></head><body><p class="hint">Astuce : imprimez sur du papier autocollant, ou découpez et collez avec du vernis-colle.</p>
      <div class="g">${labels.join('')}</div><script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
    win.document.close();
  };

  const remove = async () => {
    try { await api.travelers.remove(removing.id); setMessage('Galet supprimé.'); query.reload(); } catch (err) { setError(err); }
    setRemoving(null);
  };

  return (
    <>
      {editing && <PebbleForm editing={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setMessage('Galet enregistré.'); query.reload(); }} />}
      {removing && <ConfirmDialog title={`Supprimer « ${removing.name} » ?`} message="Le galet, son carnet de voyage et ses photos seront supprimés. Son QR code ne mènera plus nulle part." confirmLabel="Supprimer" onConfirm={remove} onCancel={() => setRemoving(null)} />}
      {qr && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setQr(null)}>
          <div role="dialog" aria-modal="true" className="grid w-full max-w-sm justify-items-center gap-3 rounded-xl bg-sand-50 p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold">{qr.pebble.name} — n° {qr.pebble.code}</h2>
            <img src={qr.src} alt={`QR code de ${qr.pebble.name}`} className="h-56 w-56" />
            <p className="break-all text-xs text-black/70">{pageUrl(qr.pebble.code)}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <a className="rounded-lg border border-sand-400 px-3 py-1.5 text-sm font-medium" href={qr.src} download={`galet-voyageur-${qr.pebble.code}.png`}>Télécharger (PNG)</a>
              <a className="rounded-lg border border-sand-400 px-3 py-1.5 text-sm font-medium" href={pageUrl(qr.pebble.code)} target="_blank" rel="noreferrer">Ouvrir la page</a>
              <Btn variant="ghost" onClick={() => setQr(null)}>Fermer</Btn>
            </div>
          </div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <Btn onClick={() => setEditing({ form: { ...EMPTY } })}>Nouveau galet voyageur</Btn>
        {list.some((p) => p.published) && <Btn variant="ghost" onClick={printLabels}>Imprimer les étiquettes QR</Btn>}
      </div>
      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {(error || query.error) && <div className="mb-4"><ErrorBox error={error ?? query.error} onRetry={query.error ? query.reload : undefined} /></div>}
      {query.loading && !query.data && <Loading />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <Card key={p.id} className="grid gap-2 p-4 text-sm">
            <div className="flex items-center gap-3">
              {p.image ? <img src={p.image} alt="" className="h-16 w-16 rounded-lg object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-lg bg-sand-200 text-2xl">🪨</div>}
              <div>
                <p className="font-semibold">{p.name} {!p.published && <span className="ml-1 rounded-full bg-sand-200 px-2 py-0.5 text-xs">Non publié</span>}</p>
                <p className="font-mono text-xs">n° {p.code}</p>
              </div>
            </div>
            <p>Départ : {p.start.place}</p>
            <p>{p.sightingsCount} découverte(s) · {p.km} km{p.lastSeen ? ` · vu à ${p.lastSeen.city} le ${when(p.lastSeen.date)}` : ''}</p>
            <div className="flex flex-wrap gap-2">
              <Btn variant="ghost" onClick={() => showQr(p)}>QR code</Btn>
              <Btn variant="ghost" onClick={() => setEditing({ id: p.id, form: { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] ?? ''])), startPlace: p.start.place, startLat: p.start.lat ?? '', startLng: p.start.lng ?? '', releasedAt: p.releasedAt ?? '', published: p.published } })}>Modifier</Btn>
              <Btn variant="danger" onClick={() => setRemoving(p)}>Supprimer</Btn>
            </div>
          </Card>
        ))}
      </div>
      {!query.loading && list.length === 0 && <Card className="p-8 text-center text-sm">Aucun galet voyageur : créez le premier, imprimez son QR code et cachez-le lors de votre prochaine balade !</Card>}
    </>
  );
}

function PebbleForm({ editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.form);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const pick = async (file) => {
    if (!file) return;
    setUploading(true);
    try { const { src } = await api.upload(await shrinkImage(file)); setForm((f) => ({ ...f, image: src })); } // POST /api/uploads
    catch (err) { setErrors((e) => ({ ...e, image: err.violations?.file ?? err.message })); }
    setUploading(false);
  };
  const here = () => navigator.geolocation?.getCurrentPosition(
    (pos) => setForm((f) => ({ ...f, startLat: pos.coords.latitude.toFixed(5), startLng: pos.coords.longitude.toFixed(5) })),
    () => setErrors((e) => ({ ...e, startLat: 'Position non disponible : saisissez-la ou laissez vide.' })),
  );

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      if (editing.id) await api.travelers.update(editing.id, form); // PUT /api/admin/travelers/{id}
      else await api.travelers.create(form);                        // POST /api/admin/travelers
      onSaved();
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(v);
      if (!Object.keys(v).length) setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={submit} noValidate className="grid max-h-[90vh] w-full max-w-2xl gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">{editing.id ? 'Modifier le galet voyageur' : 'Nouveau galet voyageur'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" error={errors.name}><input className={inputCls} value={form.name} onChange={set('name')} maxLength={80} placeholder="Petit renard" /></Field>
          <Field label="Nom (anglais, facultatif)" error={errors.nameEn}><input className={inputCls} value={form.nameEn} onChange={set('nameEn')} maxLength={80} /></Field>
        </div>
        <Field label="Son histoire, son message à ceux qui le trouvent (facultatif)" error={errors.story}>
          <textarea className={inputCls} rows={3} value={form.story} onChange={set('story')} maxLength={2000} placeholder="Je rêve de voir la mer… Emmène-moi un peu plus loin !" />
        </Field>
        <Field label="Histoire (anglais, facultatif)" error={errors.storyEn}><textarea className={inputCls} rows={2} value={form.storyEn} onChange={set('storyEn')} maxLength={2000} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Lieu de départ" error={errors.startPlace}><input className={inputCls} value={form.startPlace} onChange={set('startPlace')} maxLength={120} placeholder="Parc de la Tête d’Or, Lyon" /></Field>
          <Field label="Date de départ (facultatif)" error={errors.releasedAt}><input className={inputCls} type="date" value={form.releasedAt} onChange={set('releasedAt')} /></Field>
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Position du départ sur la carte (facultatif)</span>
          <div className="flex flex-wrap items-start gap-2">
            <input className={`${inputCls} w-36`} inputMode="decimal" placeholder="Latitude" aria-label="Latitude" value={form.startLat} onChange={set('startLat')} />
            <input className={`${inputCls} w-36`} inputMode="decimal" placeholder="Longitude" aria-label="Longitude" value={form.startLng} onChange={set('startLng')} />
            <Btn variant="ghost" onClick={here}>Ma position actuelle</Btn>
          </div>
          <span className="text-xs text-black/70">Astuce : sur Google Maps, un clic droit sur le lieu affiche ses coordonnées (ex. 45.777, 4.855).</span>
          {errors.startLat && <span role="alert" className="text-xs text-red-700">{errors.startLat}</span>}
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Photo du galet (facultatif)</span>
          <div className="flex flex-wrap items-center gap-3">
            {form.image ? <img src={form.image} alt="" className="h-20 w-20 rounded-lg object-cover" /> : <div className="grid h-20 w-20 place-items-center rounded-lg bg-sand-200 text-2xl">🪨</div>}
            <label className="cursor-pointer text-sm underline">{uploading ? 'Envoi…' : form.image ? 'Changer' : 'Choisir une photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => pick(e.target.files?.[0])} /></label>
          </div>
          {errors.image && <span role="alert" className="text-xs text-red-700">{errors.image}</span>}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={set('published')} /> Visible sur le site</label>
        {error && <ErrorBox error={error} />}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <Btn type="submit" loading={busy} disabled={uploading}>Enregistrer</Btn>
        </div>
      </form>
    </div>
  );
}

function Sightings({ onChanged }) {
  const [pendingOnly, setPendingOnly] = useState(false);
  const query = useQuery(() => api.travelers.sightings(pendingOnly), [pendingOnly]); // GET /api/admin/travelers/sightings
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState(null);
  const list = query.data?.data ?? [];

  const act = async (fn) => { setError(null); try { await fn(); query.reload(); onChanged(); } catch (err) { setError(err); } };

  return (
    <>
      {removing && <ConfirmDialog title="Supprimer cette découverte ?" message="Elle disparaîtra du carnet de voyage, avec sa photo." confirmLabel="Supprimer"
        onConfirm={() => { act(() => api.travelers.removeSighting(removing.id)); setRemoving(null); }} onCancel={() => setRemoving(null)} />}
      <label className="mb-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} /> Seulement les photos à valider</label>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {query.loading && !query.data && <Loading />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((s) => (
          <Card key={s.id} className={`grid gap-2 p-4 text-sm ${s.hidden ? 'opacity-60' : ''}`}>
            {s.photo && <a href={s.photo} target="_blank" rel="noreferrer"><img src={s.photo} alt="" className="aspect-square w-full rounded-lg object-cover" /></a>}
            <p><strong>{s.pebble.name}</strong> <span className="font-mono text-xs">({s.pebble.code})</span></p>
            <p>Trouvé par <strong>{s.name}</strong> à {s.city}, le {when(s.date)}{s.lat != null ? ' · position sur la carte' : ''}</p>
            {s.message && <p className="italic">« {s.message} »</p>}
            {s.photo && <p className="text-xs">Photo : {{ pending: 'à valider', approved: 'en ligne', rejected: 'refusée' }[s.photoStatus]}</p>}
            {s.hidden && <p className="text-xs font-semibold">Masquée sur le site</p>}
            <div className="flex flex-wrap gap-2">
              {s.photo && s.photoStatus !== 'approved' && <Btn onClick={() => act(() => api.travelers.moderate(s.id, { photoStatus: 'approved' }))}>Valider la photo</Btn>}
              {s.photo && s.photoStatus !== 'rejected' && <Btn variant="ghost" onClick={() => act(() => api.travelers.moderate(s.id, { photoStatus: 'rejected' }))}>Refuser la photo</Btn>}
              <Btn variant="ghost" onClick={() => act(() => api.travelers.moderate(s.id, { hidden: !s.hidden }))}>{s.hidden ? 'Réafficher' : 'Masquer'}</Btn>
              <Btn variant="danger" onClick={() => setRemoving(s)}>Supprimer</Btn>
            </div>
          </Card>
        ))}
      </div>
      {!query.loading && list.length === 0 && <Card className="p-8 text-center text-sm">{pendingOnly ? 'Aucune photo à valider.' : 'Aucune découverte pour le moment.'}</Card>}
    </>
  );
}
