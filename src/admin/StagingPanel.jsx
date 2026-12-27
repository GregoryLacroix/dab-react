import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { compose, imageFromBlob, trimBox } from './staging.js';
import { Btn, ErrorBox } from './ui.jsx';

// Fiche produit → « Mises en scène » : le galet détouré est posé sur chaque décor actif, avec ombres ; on coche les images
// à garder et elles sont ajoutées aux photos du produit (option « staging »).
//   images : photos du produit ; name, widthCm : pour le texte alternatif et l'échelle ; onAdd(list de { src, alt })
export default function StagingPanel({ images, name, widthCm, onAdd }) {
  const candidates = images.filter((im) => im?.src && /\/uploads\//.test(im.src));
  const [source, setSource] = useState(candidates[0]?.src ?? null);
  const [results, setResults] = useState(null); // [{ scene, canvas, url, keep }]
  const [zoom, setZoom] = useState(100);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const loaded = useRef(null); // { pebble, scenes: [{ scene, img }] } pour régler la taille sans tout recharger

  useEffect(() => { if (!source && candidates[0]) setSource(candidates[0].src); }, [candidates, source]);
  useEffect(() => () => results?.forEach((r) => URL.revokeObjectURL(r.url)), [results]);

  const render = (z = zoom) => {
    const { pebble, scenes } = loaded.current;
    return Promise.all(scenes.map(async ({ scene, img }, i) => {
      const canvas = compose(img, pebble, scene, { widthCm, zoom: z / 100 });
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.9));
      return { scene, canvas, blob, url: URL.createObjectURL(blob), keep: results?.[i]?.keep ?? true };
    }));
  };

  const generate = async () => {
    setBusy(true); setError(null); setNotice(''); setResults(null);
    try {
      const all = (await api.staging.scenes()).data ?? []; // GET /api/admin/staging-scenes
      const active = all.filter((s) => s.active);
      if (active.length === 0) { setNotice('none'); setBusy(false); return; }
      const pebble = trimBox(await imageFromBlob(await api.uploadFile(source)));
      if (!pebble.transparent || !pebble.box) { setNotice('opaque'); setBusy(false); return; }
      const scenes = await Promise.all(active.map(async (scene) => ({ scene, img: await imageFromBlob(await api.uploadFile(scene.src)) })));
      loaded.current = { pebble, scenes };
      setResults(await render());
    } catch (e) { setError(e); }
    setBusy(false);
  };
  const rezoom = async (z) => {
    setZoom(z);
    if (loaded.current) setResults(await render(z));
  };

  const addSelected = async () => {
    setAdding(true); setError(null);
    try {
      const picked = results.filter((r) => r.keep);
      const added = [];
      for (const r of picked) {
        const file = new File([r.blob], `mise-en-scene-${r.scene.id}.webp`, { type: 'image/webp' });
        const { src } = await api.upload(file); // POST /api/uploads
        added.push({ src, alt: `${name || 'Galet'} — ${r.scene.name}` });
      }
      onAdd(added);
      setResults(null);
      setNotice(`added:${added.length}`);
    } catch (e) { setError(e); }
    setAdding(false);
  };

  if (candidates.length === 0) return <p className="text-sm text-black/70">Ajoutez d’abord une photo du galet, puis détourez-la (« ✂️ Retoucher »).</p>;

  return (
    <div className="grid gap-4 text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="mb-1 font-medium">Photo du galet (détourée)</p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((im) => (
              <button key={im.src} type="button" onClick={() => { setSource(im.src); setResults(null); }} aria-pressed={source === im.src}
                className={`cutout-checker h-14 w-14 overflow-hidden rounded-lg border-2 ${source === im.src ? 'border-black' : 'border-transparent'}`}>
                <img src={im.src} alt="" className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        </div>
        <Btn onClick={generate} loading={busy}>🪴 Créer les mises en scène</Btn>
      </div>
      {notice === 'none' && <p className="text-amber-800">Aucun décor actif. <Link to="/admin/decors" className="underline">Ajoutez vos décors</Link> (étagère, rebord de fenêtre, jardin…).</p>}
      {notice === 'opaque' && <p className="text-amber-800">Cette photo a encore son fond : détourez-la d’abord avec « ✂️ Retoucher », puis enregistrez le produit.</p>}
      {notice.startsWith('added:') && <p className="text-emerald-800">{notice.slice(6)} photo{Number(notice.slice(6)) > 1 ? 's' : ''} ajoutée{Number(notice.slice(6)) > 1 ? 's' : ''}. Pensez à enregistrer le produit.</p>}
      {error && <ErrorBox error={error} />}
      {results && (
        <>
          <label className="flex flex-wrap items-center gap-3">Taille du galet : {zoom} %
            <input type="range" min="50" max="180" step="5" value={zoom} onChange={(e) => rezoom(Number(e.target.value))} />
            <span className="text-xs text-black/60">{widthCm ? `échelle d’après la largeur (${widthCm} cm)` : 'renseignez la largeur (cm) pour une échelle exacte'}</span>
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {results.map((r, i) => (
              <figure key={r.scene.id} className={`overflow-hidden rounded-xl border-2 ${r.keep ? 'border-black' : 'border-sand-200 opacity-60'}`}>
                <img src={r.url} alt={`${name || 'Galet'} — ${r.scene.name}`} className="block aspect-square w-full object-cover" />
                <figcaption className="flex items-center justify-between gap-2 p-2">
                  <label className="flex min-w-0 items-center gap-2"><input type="checkbox" checked={r.keep}
                    onChange={(e) => setResults((list) => list.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} />
                    <span className="truncate">{r.scene.name}</span></label>
                  <a href={r.url} download={`${r.scene.name}.webp`} className="shrink-0 underline" aria-label={`Télécharger ${r.scene.name}`}>⬇</a>
                </figcaption>
              </figure>
            ))}
          </div>
          <Btn onClick={addSelected} loading={adding} disabled={!results.some((r) => r.keep)}>Ajouter les images cochées aux photos</Btn>
        </>
      )}
    </div>
  );
}
