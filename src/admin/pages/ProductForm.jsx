import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ProductImage from '../../components/ui/ProductImage.jsx';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { useCategories, useContent } from '../../store/store.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, LinkBtn, Loading, PageHeader, inputCls } from '../ui.jsx';

const MIN_SLOTS = 4; // emplacements photo toujours affichés
const MAX_SLOTS = 8;
import { formatBytes, isUnreadablePhoto, shrinkImage } from '../../services/imageResize.js';
import CutoutEditor from '../CutoutEditor.jsx';
import StagingPanel from '../StagingPanel.jsx';
import MarkdownField from '../MarkdownField.jsx';

const MAX_BYTES = 5 * 1024 * 1024;       // limite du serveur, après réduction
const MAX_INPUT_BYTES = 30 * 1024 * 1024; // photo d'origine acceptée (réduite dans le navigateur avant l'envoi)
const normalize = (list) => Array.from({ length: Math.max(MIN_SLOTS, list.length) }, (_, i) => list[i] ?? null);
const trim = (list) => { const out = [...list]; while (out.length > MIN_SLOTS && out[out.length - 1] === null) out.pop(); return out; };

// Place les images : la première à l'emplacement "start" (si donné), les autres dans les emplacements vides
function fill(list, imgs, start) {
  const out = [...list];
  imgs.forEach((img, k) => {
    let i = k === 0 && start != null ? start : out.findIndex((s) => s === null);
    if (i === -1) { if (out.length >= MAX_SLOTS) return; i = out.length; }
    out[i] = img;
  });
  return out;
}

// Une case photo. Les photos se rangent en les faisant glisser par la poignée ⠿ (souris ou doigt), ou avec les flèches.
function PhotoSlot({ index, count, img, onPick, onRemove, onMakeMain, onMove, onCutout, drag, onDragStart, disabled }) {
  const fileInput = <input type="file" accept="image/*" className="sr-only" onChange={onPick} disabled={disabled} />;
  const dragging = drag?.from === index;
  const target = drag && drag.over === index && drag.from !== index;
  return (
    <div data-slot={index} className={`rounded-xl border bg-sand-50 p-2 transition sm:p-3 ${target ? 'border-black ring-2 ring-black' : 'border-sand-200'} ${dragging ? 'opacity-40' : ''}`}>
      <div className="mb-2 flex items-center justify-between gap-1">
        <p className="text-sm font-semibold text-black">{index === 0 ? 'Principale' : `Photo ${index + 1}`}</p>
        {img && (
          <button type="button" aria-label={`Déplacer la photo ${index + 1} (faire glisser)`} title="Faire glisser pour changer l’ordre"
            className="-my-1 cursor-grab touch-none select-none rounded-md px-2 py-1 text-lg leading-none text-black/70 hover:bg-sand-200 active:cursor-grabbing"
            onPointerDown={(e) => onDragStart(e, index)}>⠿</button>
        )}
      </div>
      {img ? (
        <>
          <div className="pointer-events-none overflow-hidden rounded-lg"><ProductImage tone={img.tone} src={img.src} label={img.alt || ''} eager sizes="(min-width: 1280px) 20vw, (min-width: 640px) 40vw, 45vw" /></div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
            <span className="flex gap-1">
              <button type="button" className="rounded-md border border-sand-300 px-2 leading-7 disabled:opacity-30" aria-label="Déplacer vers la gauche" disabled={index === 0} onClick={() => onMove(index, index - 1)}>←</button>
              <button type="button" className="rounded-md border border-sand-300 px-2 leading-7 disabled:opacity-30" aria-label="Déplacer vers la droite" disabled={index >= count - 1} onClick={() => onMove(index, index + 1)}>→</button>
            </span>
            {index > 0 && <button type="button" className="text-black underline hover:no-underline" onClick={onMakeMain}>Principale</button>}
            <label className="cursor-pointer text-black underline hover:no-underline">Remplacer{fileInput}</label>
            {onCutout && /\/uploads\//.test(img.src ?? '') && <button type="button" className="text-black underline hover:no-underline" onClick={onCutout}>✂️ Retoucher</button>}
            <button type="button" className="text-red-700 hover:underline" onClick={onRemove}>Retirer</button>
          </div>
        </>
      ) : (
        <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-sand-400 text-center text-sm hover:border-black hover:bg-sand-100">
          <span><span className="block text-3xl leading-none text-black">+</span><span className="mt-1 block">Ajouter</span></span>
          {fileInput}
        </label>
      )}
    </div>
  );
}

// /admin/produits/nouveau -> formulaire vide ; /admin/produits/:id -> charge le produit (GET /api/products/{id})
// /admin/produits/nouveau?copie=12 -> nouveau produit pré-rempli avec le produit 12 (bouton « Dupliquer »)
export default function ProductForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const copy = params.get('copie');
  if (id) return <ProductLoader id={id} />;
  return copy ? <ProductLoader id={copy} copy /> : <ProductEditor initial={null} />;
}

// Copie d'un produit : même catégorie, description, caractéristiques, personnalisation et photos ; nom suivi de « (copie) »,
// en brouillon (invisible sur le site tant qu'on ne coche pas « Publié »). Les avis et l'historique ne sont pas copiés.
const asCopy = (p) => ({
  ...p,
  id: undefined,
  name: `${p.name} (copie)`,
  ...(p.nameEn ? { nameEn: `${p.nameEn} (copy)` } : {}),
  published: false,
});

function ProductLoader({ id, copy = false }) {
  const { data, error, loading, reload } = useQuery(() => api.products.get(id), [id]);
  if (loading && !data) return <><PageHeader title="Modifier le produit" /><Loading /></>;
  if (error?.status === 404) {
    return <><PageHeader title="Produit introuvable" /><LinkBtn to="/admin/produits" variant="secondary">Retour aux produits</LinkBtn></>;
  }
  if (error && !data) return <><PageHeader title="Modifier le produit" /><ErrorBox error={error} onRetry={reload} /></>;
  return copy ? <ProductEditor key={`copie-${data.id}`} initial={asCopy(data)} copyOf={data.name} /> : <ProductEditor key={data.id} initial={data} />;
}

const SPEC_NUMBERS = ['widthCm', 'heightCm', 'depthCm', 'weightG'];
const enToForm = (p) => ({ nameEn: p.translations?.en?.name ?? '', descriptionEn: p.translations?.en?.description ?? '' });
// Couleurs au choix : une par ligne, « Bleu » ou « Bleu / Blue » (français / anglais)
const colorsToText = (list) => (list ?? []).map((c) => (c.en && c.en !== c.fr ? `${c.fr} / ${c.en}` : c.fr)).join('\n');
const textToColors = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
  const [fr, en] = line.split('/').map((x) => x.trim());
  return { fr, en: en || fr };
});
const customToForm = (p) => ({
  customName: !!p.customName,
  mystery: !!p.mystery,
  customColorsText: colorsToText(p.customColors),
  customSurcharge: p.customSurcharge ? String(p.customSurcharge).replace('.', ',') : '',
});
const specsToForm = (p) => ({
  sizeLabel: p.sizeLabel ?? '',
  ...Object.fromEntries(SPEC_NUMBERS.map((k) => [k, p[k] == null ? '' : String(p[k]).replace('.', ',')])),
});

function ProductEditor({ initial, copyOf = null }) {
  const isNew = !initial || copyOf !== null;
  const categories = useCategories();
  const navigate = useNavigate();

  const [form, setForm] = useState(() =>
    initial
      ? { ...initial, price: String(initial.price), stock: String(initial.stock ?? 1), images: initial.images ?? [], ...specsToForm(initial), ...enToForm(initial), ...customToForm(initial) }
      : { name: '', categoryId: '', price: '', stock: '1', description: '', published: true, images: [], ...specsToForm({}), ...enToForm({}), ...customToForm({}) }
  );
  // Modifications non enregistrées : comparaison avec le formulaire de départ (ou le dernier enregistrement)
  // (une copie pas encore créée compte comme modifiée : quitter la page demande confirmation)
  const [baseline, setBaseline] = useState(() => (copyOf !== null ? '' : JSON.stringify(form)));
  const dirty = JSON.stringify(form) !== baseline;
  const formRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);   // envoi de photos
  const [progress, setProgress] = useState(null);     // { done, total } pendant l'envoi
  const [uploadInfo, setUploadInfo] = useState(null); // « 3 photos ajoutées (12 Mo réduits à 1,1 Mo) »
  const [photoError, setPhotoError] = useState('');
  const [cutout, setCutout] = useState(null); // détourage en cours : { index, src }
  const staging = useContent().features?.staging !== false; // mises en scène (Options du site)
  // Photo détourée : envoyée comme une nouvelle photo (WebP/PNG transparent), elle remplace l'ancienne à la même place
  const saveCutout = async (file) => {
    const { src } = await api.upload(file); // POST /api/uploads
    patchImages((l) => l.map((x, k) => (k === cutout.index ? { ...(x ?? {}), src } : x)));
    setCutout(null);
    setUploadInfo('Photo retouchée. Pensez à enregistrer le produit.');
  };
  const [drag, setDrag] = useState(null);             // { from, over } pendant un glisser-déposer
  const [dropping, setDropping] = useState(false);    // fichiers glissés au-dessus de la zone (ordinateur)
  const [saving, setSaving] = useState(false);
  const [url, setUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Nouveau produit : première catégorie choisie par défaut dès que la liste est chargée
  useEffect(() => {
    if (isNew && !form.categoryId && categories.length) setForm((f) => ({ ...f, categoryId: categories[0].id }));
  }, [isNew, form.categoryId, categories]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const patchImages = (fn) => setForm((f) => ({ ...f, images: trim(fn(normalize(f.images))) }));

  // Envoi des photos sur le serveur : POST /api/uploads -> { src }. Chaque photo est d'abord réduite dans le navigateur
  // (1600 px, comme le serveur) : une photo de téléphone de 5 Mo part en 300 à 500 Ko.
  const load = async (files, start = null) => {
    files = files.filter((f) => f.type.startsWith('image/') || isUnreadablePhoto(f));
    if (!files.length) return;
    if (files.some((f) => f.size > MAX_INPUT_BYTES)) return setPhotoError('Une image dépasse 30 Mo.');
    setBusy(true);
    setPhotoError('');
    setUploadInfo(null);
    let before = 0;
    let after = 0;
    const imgs = [];
    try {
      for (const [k, original] of files.entries()) {
        setProgress({ done: k, total: files.length });
        const file = await shrinkImage(original);
        if (isUnreadablePhoto(file)) throw new Error('Photo au format HEIC que ce navigateur ne sait pas convertir : dans l’appareil photo, choisissez le format « JPEG » ou « Le plus compatible », ou prenez la photo avec le bouton 📷 ci-dessous.');
        if (file.size > MAX_BYTES) throw new Error('Une image dépasse encore 5 Mo après réduction : choisissez-en une plus légère.');
        imgs.push({ src: (await api.upload(file)).src, alt: '' });
        before += original.size;
        after += file.size;
      }
      setUploadInfo(`${imgs.length} photo${imgs.length > 1 ? 's' : ''} ajoutée${imgs.length > 1 ? 's' : ''}${after < before * 0.9 ? ` (${formatBytes(before)} réduits à ${formatBytes(after)} avant l’envoi)` : ''}. Pensez à enregistrer.`);
    } catch (err) {
      setPhotoError(err.violations?.file ?? err.message);
    } finally {
      if (imgs.length) patchImages((l) => fill(l, imgs, start)); // les photos déjà envoyées sont gardées même si une suivante échoue
      setBusy(false);
      setProgress(null);
    }
  };
  const move = (from, to) => patchImages((l) => { const out = [...l]; const [it] = out.splice(from, 1); out.splice(to, 0, it); return out; });

  // Glisser-déposer de l'ordre (pointeur : souris, doigt ou stylet). La case survolée est retrouvée sous le doigt.
  const startDrag = (e, from) => {
    if (busy) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture?.(e.pointerId);
    setDrag({ from, over: from });
    const over = (ev) => {
      const slot = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]');
      if (slot) setDrag((d) => (d ? { ...d, over: Number(slot.dataset.slot) } : d));
    };
    const end = (ev) => {
      handle.removeEventListener('pointermove', over);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setDrag((d) => {
        if (d && ev.type === 'pointerup' && d.over !== d.from) move(d.from, d.over);
        return null;
      });
    };
    handle.addEventListener('pointermove', over);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };
  const pick = (start) => (e) => { const files = [...e.target.files]; e.target.value = ''; load(files, start); };
  const addUrl = () => {
    if (!/^(https?:\/\/|\/)/.test(url.trim())) return setPhotoError('Saisissez une adresse commençant par http(s):// ou /.');
    patchImages((l) => fill(l, [{ src: url.trim(), alt: '' }], null));
    setUrl('');
    setPhotoError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    const price = Number(String(form.price).replace(',', '.'));
    if (!form.name.trim()) err.name = 'Saisissez le nom du produit.';
    if (!form.categoryId) err.categoryId = 'Choisissez une catégorie (créez-en une si besoin).';
    if (form.price === '' || !(price >= 0)) err.price = 'Saisissez un prix valide.';
    const stock = Number(form.stock);
    if (form.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 9999) err.stock = 'Quantité entière de 0 à 9999.';
    // Caractéristiques facultatives : vide = non renseigné
    const specs = { sizeLabel: form.sizeLabel.trim() || null };
    const specLabels = { widthCm: ['Largeur', 0.1, 1000], heightCm: ['Hauteur', 0.1, 1000], depthCm: ['Épaisseur', 0.1, 1000], weightG: ['Poids', 1, 500000] };
    for (const k of SPEC_NUMBERS) {
      const raw = String(form[k]).trim().replace(',', '.');
      if (raw === '') { specs[k] = null; continue; }
      const [label, min, max] = specLabels[k];
      const n = Number(raw);
      if (!Number.isFinite(n) || n < min || n > max) err[k] = `${label} : valeur de ${String(min).replace('.', ',')} à ${max}.`;
      else specs[k] = k === 'weightG' ? Math.round(n) : n;
    }
    if (form.nameEn.trim().length > 160) err.nameEn = '160 caractères maximum.';
    if (form.descriptionEn.trim().length > 5000) err.descriptionEn = '5000 caractères maximum.';
    if (form.sizeLabel.trim().length > 60) err.sizeLabel = '60 caractères maximum.';
    // Personnalisation
    const colors = textToColors(form.customColorsText ?? '');
    if (colors.length > 12) err.customColorsText = '12 couleurs au maximum.';
    if (colors.some((c) => c.fr.length > 40 || c.en.length > 40)) err.customColorsText = '40 caractères maximum par couleur.';
    const surRaw = String(form.customSurcharge ?? '').trim().replace(',', '.');
    const surcharge = surRaw === '' ? 0 : Number(surRaw);
    if (!Number.isFinite(surcharge) || surcharge < 0 || surcharge > 500) err.customSurcharge = 'Supplément de 0 à 500 €.';
    setErrors(err);
    if (Object.keys(err).length) return;

    const payload = {
      customName: !!form.customName, customColors: colors, customSurcharge: surcharge, mystery: !!form.mystery,
      name: form.name.trim(), categoryId: form.categoryId, price, stock, ...specs,
      translations: { en: { name: form.nameEn.trim(), description: form.descriptionEn.trim() } },
      description: form.description.trim(), published: form.published,
      images: form.images.filter(Boolean),
    };
    setSaving(true);
    setMessage('');
    try {
      if (isNew) await api.products.create(payload);          // POST /api/products
      else await api.products.update(initial.id, payload);    // PATCH /api/products/{id}
      setBaseline(JSON.stringify(form)); // enregistré : plus d'avertissement
      navigate('/admin/produits');
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      const others = Object.entries(fields).filter(([k]) => !['name', 'categoryId', 'price', 'stock', 'description', 'sizeLabel', 'nameEn', 'descriptionEn', 'customColorsText', 'customSurcharge', ...SPEC_NUMBERS].includes(k)).map(([, v]) => v);
      setMessage(error.status === 422 ? (others.join(' ') || 'Corrigez les champs indiqués.') : error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await api.products.remove(initial.id); // DELETE /api/products/{id}
      navigate('/admin/produits');
    } catch (error) {
      setConfirmDelete(false);
      setMessage(error.message);
    }
  };

  useUnsavedChanges(dirty, () => { if (!saving && !busy) formRef.current?.requestSubmit(); }); // avertissement en quittant, Ctrl + S pour enregistrer

  return (
    <>
      <PageHeader title={copyOf !== null ? 'Copie d’un produit' : isNew ? 'Nouveau produit' : 'Modifier le produit'}>
        <LinkBtn to="/admin/produits" variant="ghost">Retour aux produits</LinkBtn>
      </PageHeader>
      {copyOf !== null && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm" role="note">
          📄 Copie de <strong>« {copyOf} »</strong> : changez le nom, les photos et le prix si besoin, puis <strong>Créer le produit</strong>.
          Elle est en <strong>brouillon</strong> (invisible sur le site) tant que vous ne cochez pas « Publié ».
        </p>
      )}

      <form ref={formRef} onSubmit={submit} className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="grid gap-6 lg:col-span-2">
          <Card className="grid gap-6 p-6">
            <h2 className="text-lg font-semibold text-black">Informations</h2>
            <Field label="Nom du produit" error={errors.name}>
              <input className={inputCls} value={form.name} onChange={set('name')} />
            </Field>
            <MarkdownField label="Description" hint="Affichée sur la fiche produit (mise en forme comprise) ; le slider d’accueil et l’aperçu rapide en montrent le texte simple."
              error={errors.description} rows={9} value={form.description} onChange={(v) => setForm((f) => ({ ...f, description: v }))} />
          </Card>

          <Card className={`grid gap-5 p-4 sm:p-6 ${dropping ? 'ring-2 ring-black' : ''}`}
            onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDropping(true); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false); }}
            onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setDropping(false); load([...e.dataTransfer.files]); }}>
            <div>
              <h2 className="text-lg font-semibold text-black">Photos</h2>
              <p className="mt-1 text-sm">Jusqu’à {MAX_SLOTS} photos. La première est celle des cartes produit et du slider ; toutes apparaissent dans le carrousel de la fiche produit. Changez l’ordre en faisant glisser la poignée <span aria-hidden="true">⠿</span> (ou avec les flèches). Les photos sont réduites avant l’envoi : rapide même en 4G.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className={`inline-flex min-h-[2.75rem] cursor-pointer items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                <span aria-hidden="true">📷</span> Prendre une photo
                <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={pick(null)} />
              </label>
              <label className={`inline-flex min-h-[2.75rem] cursor-pointer items-center gap-2 rounded-lg border border-black px-4 py-2 text-sm font-semibold text-black hover:bg-sand-200 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                <span aria-hidden="true">🖼️</span> Choisir des photos
                <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={pick(null)} />
              </label>
              <span className="hidden text-sm text-black/60 md:inline">ou glissez des fichiers ici</span>
            </div>
            <p className="-mt-2 min-h-[1.25rem] text-sm font-medium" role="status">
              {progress ? <><span className="spinner spinner--inline" aria-hidden="true" />Envoi de la photo {progress.done + 1} sur {progress.total}…</> : <span className="text-emerald-800">{uploadInfo}</span>}
            </p>
            {photoError && <p role="alert" className="-mt-2 rounded-lg bg-red-100 px-4 py-3 text-sm text-red-800">{photoError}</p>}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {normalize(form.images).map((img, i, all) => (
                <PhotoSlot key={i} index={i} count={all.filter(Boolean).length} img={img} disabled={busy} onPick={pick(i)}
                  drag={drag} onDragStart={startDrag} onMove={move}
                  onRemove={() => patchImages((l) => l.map((x, k) => (k === i ? null : x)))}
                  onMakeMain={() => patchImages((l) => [l[i], ...l.filter((_, k) => k !== i)])}
                  onCutout={() => setCutout({ index: i, src: img.src })} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-sand-200 pt-4">
              <div className="flex min-w-[240px] flex-1 gap-2">
                <input className={inputCls} placeholder="ou une adresse d’image (https://…)" aria-label="Adresse d’une image"
                  value={url} onChange={(e) => setUrl(e.target.value)} />
                <Btn variant="secondary" onClick={addUrl}>Ajouter</Btn>
              </div>
            </div>
          </Card>

          {staging && (
            <Card className="grid gap-4 p-4 sm:p-6">
              <div>
                <h2 className="text-lg font-semibold text-black">Mises en scène</h2>
                <p className="text-sm text-black/70">Le galet détouré, posé automatiquement sur vos décors avec son ombre : de belles photos d’ambiance en un clic.</p>
              </div>
              <StagingPanel images={normalize(form.images)} name={form.name} widthCm={form.widthCm}
                onAdd={(added) => patchImages((l) => [...l.filter(Boolean), ...added])} />
            </Card>
          )}

          <Card className="grid gap-6 p-6">
            <h2 className="text-lg font-semibold text-black">Traduction anglaise</h2>
            <p className="-mt-3 text-sm text-black/80">Facultatif : affichée sur la version anglaise du site. Ce qui reste vide s'affiche en français.</p>
            <Field label="Name (anglais)" error={errors.nameEn}>
              <input className={inputCls} maxLength={160} value={form.nameEn} onChange={set('nameEn')} />
            </Field>
            <MarkdownField label="Description (anglais)" error={errors.descriptionEn} rows={8} maxLength={5000}
              value={form.descriptionEn} onChange={(v) => setForm((f) => ({ ...f, descriptionEn: v }))} />
          </Card>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-6">
          <Card className="grid gap-6 p-6">
            <h2 className="text-lg font-semibold text-black">Classement et prix</h2>
            <Field label="Catégorie" error={errors.categoryId}>
              <select className={inputCls} value={form.categoryId} onChange={set('categoryId')}>
                <option value="" disabled>Choisir…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Prix (€)" error={errors.price}>
              <input className={inputCls} type="number" min="0" step="0.01" value={form.price} onChange={set('price')} />
            </Field>
            <Field label="Quantité en stock" hint="Un galet est une pièce unique : 1. Mettez 0 pour l'afficher « Vendu »." error={errors.stock}>
              <input className={inputCls} type="number" min="0" max="9999" step="1" value={form.stock} onChange={set('stock')} />
            </Field>
          </Card>

          <Card className="grid gap-5 p-6">
            <h2 className="text-lg font-semibold text-black">Caractéristiques</h2>
            <p className="-mt-3 text-sm text-black/80">Facultatif : affiché sur la fiche produit. Laissez vide ce qui ne s'applique pas.</p>
            <Field label="Taille" hint="Texte libre : « Ø 8 cm », « Moyen », « Format A4 »…" error={errors.sizeLabel}>
              <input className={inputCls} type="text" maxLength={60} value={form.sizeLabel} onChange={set('sizeLabel')} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Largeur (cm)" error={errors.widthCm}><input className={inputCls} inputMode="decimal" value={form.widthCm} onChange={set('widthCm')} /></Field>
              <Field label="Hauteur (cm)" error={errors.heightCm}><input className={inputCls} inputMode="decimal" value={form.heightCm} onChange={set('heightCm')} /></Field>
              <Field label="Épaisseur (cm)" error={errors.depthCm}><input className={inputCls} inputMode="decimal" value={form.depthCm} onChange={set('depthCm')} /></Field>
            </div>
            <Field label="Poids (g)" error={errors.weightG}>
              <input className={inputCls} inputMode="numeric" value={form.weightG} onChange={set('weightG')} />
            </Field>
          </Card>

          <Card className="grid gap-5 p-6">
            <h2 className="text-lg font-semibold text-black">Personnalisation</h2>
            <p className="-mt-3 text-sm text-black/80">Facultatif : le client peut indiquer un texte à peindre (prénom…) et/ou choisir une couleur avant d’ajouter la pièce au panier. Mettez un stock supérieur à 1 si vous la refaites à la demande.</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-black" checked={!!form.customName}
                onChange={(e) => setForm((f) => ({ ...f, customName: e.target.checked }))} />
              <span><strong>Texte à peindre (prénom, mot…)</strong><span className="mt-0.5 block text-black/80">30 caractères au plus, obligatoire pour le client.</span></span>
            </label>
            <Field label="Couleurs au choix" hint="Une couleur par ligne ; ajoutez la version anglaise après une barre oblique : « Bleu / Blue ». Vide = pas de choix de couleur." error={errors.customColorsText}>
              <textarea className={inputCls} rows={4} value={form.customColorsText} onChange={set('customColorsText')} />
            </Field>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-black" checked={!!form.mystery}
                onChange={(e) => setForm((f) => ({ ...f, mystery: e.target.checked }))} />
              <span><strong>🎁 Galet mystère</strong><span className="mt-0.5 block text-black/80">Le client choisit un thème (liste dans « Galet mystère » du back-office) et découvre le motif à l’ouverture du colis. Pensez à un stock suffisant et à une photo « surprise » (papier cadeau, point d’interrogation…).</span></span>
            </label>
            <Field label="Supplément de personnalisation (€)" hint="Ajouté au prix de chaque pièce personnalisée. Laissez vide pour aucun supplément." error={errors.customSurcharge}>
              <input className={inputCls} inputMode="decimal" value={form.customSurcharge} onChange={set('customSurcharge')} />
            </Field>
          </Card>

          <Card className="grid gap-5 p-6">
            <h2 className="text-lg font-semibold text-black">Publication</h2>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-black" checked={form.published}
                onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />
              <span><strong>Publié sur le site</strong><span className="mt-0.5 block text-black/80">Décochez pour garder ce produit en brouillon, invisible des visiteurs.</span></span>
            </label>
            {message && <p role="alert" className="rounded-lg bg-red-100 px-4 py-3 text-sm text-red-800">{message}</p>}
            <div className="grid gap-2">
              <button type="submit" disabled={saving || busy} className="rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50">
                {saving && <span className="spinner spinner--inline" aria-hidden="true" />}{saving ? 'Enregistrement…' : isNew ? 'Créer le produit' : 'Enregistrer les modifications'}
              </button>
              <LinkBtn to="/admin/produits" variant="ghost">Annuler</LinkBtn>
              {!isNew && <LinkBtn variant="secondary" to={`/admin/produits/nouveau?copie=${initial.id}`}>Dupliquer</LinkBtn>}
              {!isNew && <Btn variant="ghost" className="text-red-700" onClick={() => setConfirmDelete(true)}>Supprimer ce produit</Btn>}
            </div>
          </Card>
        </aside>
      </form>

      {confirmDelete && (
        <ConfirmDialog title="Supprimer ce produit ?" message="Il sera retiré de la boutique. Cette action est définitive."
          onCancel={() => setConfirmDelete(false)} onConfirm={remove} />
      )}
      {cutout && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-2 sm:p-6" onClick={() => setCutout(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="cutout-title" className="mx-auto max-w-6xl rounded-xl bg-sand-50 p-4 shadow-xl sm:p-6" onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === 'Escape' && setCutout(null)}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 id="cutout-title" className="text-lg font-semibold text-black">Retoucher la photo {cutout.index === 0 ? 'principale' : cutout.index + 1}</h2>
              <button type="button" className="rounded-full px-3 text-2xl leading-none" aria-label="Fermer" onClick={() => setCutout(null)}>×</button>
            </div>
            <CutoutEditor source={cutout.src} onSave={saveCutout} onClose={() => setCutout(null)} fileName={`galet-${form.name ? form.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'detoure'}`} />
          </div>
        </div>
      )}
    </>
  );
}
