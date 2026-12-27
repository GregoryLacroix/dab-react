import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { shrinkImage } from '../../services/imageResize.js';
import useQuery from '../../services/useQuery.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { SAMPLE_PEBBLE_SVG } from '../staging.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, inputCls } from '../ui.jsx';

// Boutique → Décors : photos de mise en scène (étagère, fenêtre, jardin…). Pour chacune, on place un galet d'exemple
// de 8 cm à l'endroit où les galets seront posés, on règle sa taille et le côté d'où vient la lumière.
const LIGHTS = [['left', 'Lumière à gauche'], ['top', 'Lumière en face / au-dessus'], ['right', 'Lumière à droite']];

function SceneEditor({ scene, onChange, onRemove, onMove, index, count }) {
  const box = useRef(null);
  const drag = useRef(false);
  const place = (e) => {
    const r = box.current.getBoundingClientRect();
    onChange({ x: Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)) * 10) / 10, y: Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) * 10) / 10 });
  };
  const shadowX = scene.light === 'right' ? -1 : scene.light === 'top' ? 0 : 1;
  return (
    <Card className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:p-5">
      <div>
        <div ref={box} className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-lg"
          onPointerDown={(e) => { drag.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sans capture */ } place(e); }}
          onPointerMove={(e) => drag.current && place(e)} onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}>
          <img src={scene.src} alt={scene.name} className="block w-full" draggable="false" />
          {/* galet d'exemple de 8 cm : son point le plus bas est le point de contact */}
          <span className="pointer-events-none absolute" style={{ left: `${scene.x}%`, top: `${scene.y}%`, width: `${scene.size}%`, transform: 'translate(-50%, -96%)' }}>
            <span className="absolute left-1/2 top-full h-2 w-[95%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-black/35 blur-[3px]" style={{ marginLeft: `${shadowX * 8}%` }} />
            <img src={SAMPLE_PEBBLE_SVG} alt="" className="relative block w-full" />
          </span>
        </div>
        <p className="mt-1 text-xs text-black/60">Cliquez ou glissez sur la photo pour placer le galet d’exemple (8 cm) là où il doit être posé.</p>
      </div>
      <div className="grid content-start gap-3 text-sm">
        <label className="grid gap-1 font-medium">Nom du décor
          <input className={inputCls} value={scene.name} maxLength={60} onChange={(e) => onChange({ name: e.target.value })} />
        </label>
        <label className="grid gap-1 font-medium">Taille d’un galet de 8 cm : {scene.size} %
          <input type="range" min="3" max="60" step="0.5" value={scene.size} onChange={(e) => onChange({ size: Number(e.target.value) })} />
          <span className="text-xs font-normal text-black/60">Ajustez pour que le galet d’exemple ait la taille d’un vrai galet de 8 cm dans ce décor.</span>
        </label>
        <label className="grid gap-1 font-medium">Lumière
          <select className={inputCls} value={scene.light} onChange={(e) => onChange({ light: e.target.value })}>
            {LIGHTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={scene.active} onChange={(e) => onChange({ active: e.target.checked })} /> Utiliser ce décor</label>
        <div className="flex flex-wrap gap-3 pt-1">
          <button type="button" className="underline disabled:opacity-40" disabled={index === 0} onClick={() => onMove(-1)}>↑ Monter</button>
          <button type="button" className="underline disabled:opacity-40" disabled={index === count - 1} onClick={() => onMove(1)}>↓ Descendre</button>
          <button type="button" className="text-red-700 underline" onClick={onRemove}>Supprimer</button>
        </div>
      </div>
    </Card>
  );
}

export default function StagingScenesAdmin() {
  const q = useQuery(() => api.staging.scenes(), []);
  const [list, setList] = useState(null);
  const [baseline, setBaseline] = useState('[]');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const input = useRef(null);
  useEffect(() => { if (q.data && list === null) { setList(q.data.data ?? []); setBaseline(JSON.stringify(q.data.data ?? [])); } }, [q.data, list]);
  const dirty = list !== null && JSON.stringify(list) !== baseline;

  const save = async () => {
    setSaving(true); setError(null); setDone('');
    try {
      const res = await api.staging.save(list); // PUT /api/admin/staging-scenes
      setList(res.data); setBaseline(JSON.stringify(res.data)); setDone('Décors enregistrés.');
    } catch (e) { setError(e); }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });

  const addFiles = async (files) => {
    setUploading(true); setError(null);
    try {
      const added = [];
      for (const f of [...files].filter((x) => x.type.startsWith('image/'))) {
        const { src } = await api.upload(await shrinkImage(f, 2000)); // POST /api/uploads
        added.push({ id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Décor', src, x: 50, y: 72, size: 22, light: 'left', active: true });
      }
      setList((l) => [...(l ?? []), ...added]);
    } catch (e) { setError(e); }
    setUploading(false);
  };
  const patch = (i, p) => setList((l) => l.map((s, k) => (k === i ? { ...s, ...p } : s)));
  const move = (i, d) => setList((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });

  return (
    <>
      <PageHeader title="Décors des mises en scène">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <p className="mb-2 max-w-3xl text-sm text-black/80">Photographiez quelques décors vides, à la lumière du jour : une étagère en bois, un rebord de fenêtre, une table de jardin, un bureau… Dans une fiche produit, « 🪴 Créer les mises en scène » pose le galet détouré sur chacun, à la bonne taille, avec son ombre.</p>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {q.loading && list === null && <Loading />}
      {q.error && <ErrorBox error={q.error} />}
      {list && (
        <div className="grid max-w-5xl gap-5 [&>*]:min-w-0">
          {list.length === 0 && <Card className="p-5 text-sm text-black/70">Pas encore de décor. Ajoutez une ou plusieurs photos.</Card>}
          {list.map((s, i) => (
            <SceneEditor key={s.id} scene={s} index={i} count={list.length} onChange={(p) => patch(i, p)}
              onRemove={() => setList((l) => l.filter((_, k) => k !== i))} onMove={(d) => move(i, d)} />
          ))}
          <div>
            <Btn variant="secondary" loading={uploading} disabled={list.length >= 12} onClick={() => input.current?.click()}>+ Ajouter des décors</Btn>
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            {list.length >= 12 && <p className="mt-1 text-xs text-black/60">12 décors au maximum.</p>}
          </div>
        </div>
      )}
    </>
  );
}
