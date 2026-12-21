import { useEffect, useRef, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, PageHeader, inputCls } from '../ui.jsx';

const MAX = 16;
const move = (list, i, d) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; };

// Simulation de fresque : activation, texte d'explication, motifs (images) que le client place sur la photo de son mur
export default function MuralSimulatorAdmin() {
  const content = useContent();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);
  const file = useRef(null);
  useEffect(() => { if (content?.muralSimulator && !form) setForm(JSON.parse(JSON.stringify(content.muralSimulator))); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!form) return <PageHeader title="Simulation de fresque" />;

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMessage(null); };
  const setMotif = (i, patch) => set({ motifs: form.motifs.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const upload = async (files) => {
    setBusy('upload');
    setError(null);
    try {
      const added = [];
      for (const f of [...files].slice(0, MAX - form.motifs.length)) {
        const res = await api.upload(f); // POST /api/uploads (PNG transparent conservé)
        added.push({ src: res.src, label: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '), labelEn: '' });
      }
      set({ motifs: [...form.motifs, ...added] });
      setMessage(`${added.length} motif(s) ajouté(s) : pensez à enregistrer.`);
    } catch (e) { setError(e); }
    if (file.current) file.current.value = '';
    setBusy(null);
  };
  const save = async () => {
    setBusy('save');
    setErrors({});
    setError(null);
    try {
      setContentCache(await api.content.save({ muralSimulator: form })); // PUT /api/content
      setMessage('Simulation de fresque enregistrée.');
    } catch (e) {
      const v = fieldErrors(e);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^muralSimulator\./, ''), m])));
      setError(Object.keys(v).length ? new Error('Certains champs sont à corriger (en rouge).') : e);
    }
    setBusy(null);
  };

  return (
    <>
      <PageHeader title="Simulation de fresque" />
      <FeatureToggle feature="muralSimulator" label="Proposer la simulation de fresque sur la page Devis">
        Activé : sur la page Devis, le client place un de vos motifs sur la photo de son mur (déplacer, agrandir, incliner), puis joint l’image obtenue à sa demande.
        Sa photo reste sur son appareil : seule l’image finale est envoyée, s’il la joint. Il faut au moins un motif ci-dessous.
      </FeatureToggle>

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Texte d’explication" error={errors.intro}><textarea className={inputCls} rows={3} maxLength={400} value={form.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
        <Field label="Texte d’explication (anglais)" error={errors.introEn}><textarea className={inputCls} rows={3} maxLength={400} value={form.introEn} onChange={(e) => set({ introEn: e.target.value })} /></Field>
      </Card>

      <h2 className="mb-1 text-lg font-semibold">Motifs ({form.motifs.length}/{MAX})</h2>
      <p className="mb-3 max-w-3xl text-sm text-black/70">
        Le mieux : des images <strong>PNG à fond transparent</strong> (un renard, une branche fleurie, un mandala…), détourées depuis vos créations ou vos croquis.
        Une photo classique fonctionne aussi, mais elle s’affichera en rectangle sur le mur.
      </p>
      {errors.motifs && <p role="alert" className="mb-3 text-sm text-red-700">{errors.motifs}</p>}
      <Card className="mb-3 grid gap-3 p-5">
        {form.motifs.map((m, i) => (
          <div key={m.src} className="grid items-start gap-3 sm:grid-cols-[88px_1fr_1fr_auto]">
            <img src={m.src} alt="" className="h-20 w-20 rounded-lg border border-sand-200 bg-[repeating-conic-gradient(#eee_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain" />
            <Field label="Nom" error={errors[`motifs.${i}.label`] ?? errors[`motifs.${i}.src`]}><input className={inputCls} maxLength={60} value={m.label} onChange={(e) => setMotif(i, { label: e.target.value })} placeholder="Renard d’automne" /></Field>
            <Field label="Nom (anglais)" error={errors[`motifs.${i}.labelEn`]}><input className={inputCls} maxLength={60} value={m.labelEn} onChange={(e) => setMotif(i, { labelEn: e.target.value })} /></Field>
            <div className="flex gap-1 sm:pt-6">
              <Btn variant="ghost" disabled={i === 0} onClick={() => set({ motifs: move(form.motifs, i, -1) })} aria-label="Monter">↑</Btn>
              <Btn variant="ghost" disabled={i === form.motifs.length - 1} onClick={() => set({ motifs: move(form.motifs, i, 1) })} aria-label="Descendre">↓</Btn>
              <Btn variant="ghost" onClick={() => set({ motifs: form.motifs.filter((_, j) => j !== i) })} aria-label="Retirer">✕</Btn>
            </div>
          </div>
        ))}
        {form.motifs.length === 0 && <p className="text-sm text-black/70">Aucun motif pour le moment.</p>}
        {form.motifs.length < MAX && (
          <div>
            <input ref={file} id="motif-upload" type="file" accept="image/png,image/webp,image/jpeg" multiple className="sr-only" onChange={(e) => e.target.files?.length && upload(e.target.files)} />
            <label htmlFor="motif-upload" className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-sand-400 bg-white px-4 py-2 text-sm font-medium hover:bg-sand-100 ${busy === 'upload' ? 'pointer-events-none opacity-60' : ''}`}>
              {busy === 'upload' ? 'Envoi…' : '＋ Ajouter des motifs'}
            </label>
          </div>
        )}
      </Card>

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-sand-200 bg-sand-50 py-3">
        <Btn onClick={save} loading={busy === 'save'}>Enregistrer</Btn>
        <a className="text-sm underline" href="/devis" target="_blank" rel="noreferrer">Essayer sur la page Devis</a>
        {message && <span className="text-sm text-emerald-800" role="status">{message}</span>}
        {error && <div className="flex-1"><ErrorBox error={error} /></div>}
      </div>
    </>
  );
}
