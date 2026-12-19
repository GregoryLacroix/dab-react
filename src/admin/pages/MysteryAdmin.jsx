import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, PageHeader, inputCls } from '../ui.jsx';

const MAX_THEMES = 12;
const move = (list, i, d) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; };

// Galet mystère : activation, texte d'explication, thèmes proposés au client
export default function MysteryAdmin() {
  const content = useContent();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (content?.mystery && !form) setForm(JSON.parse(JSON.stringify(content.mystery))); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!form) return <PageHeader title="Galet mystère" />;

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMessage(null); };
  const setTheme = (i, patch) => set({ themes: form.themes.map((th, j) => (j === i ? { ...th, ...patch } : th)) });
  const save = async () => {
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      setContentCache(await api.content.save({ mystery: form })); // PUT /api/content
      setMessage('Galet mystère enregistré.');
    } catch (e) {
      const v = fieldErrors(e);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^mystery\./, ''), m])));
      setError(Object.keys(v).length ? new Error('Certains champs sont à corriger (en rouge).') : e);
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Galet mystère" />
      <FeatureToggle feature="mystery" label="Proposer des galets mystère">
        Activé : les produits cochés « 🎁 Galet mystère » (dans leur fiche, rubrique Personnalisation) sont en vente. Le client choisit un thème, ajoute une précision s’il le souhaite,
        et découvre le motif à l’ouverture du colis. Désactivé : ces produits disparaissent de la boutique (ils restent dans le back-office).
      </FeatureToggle>

      <Card className="mb-6 grid gap-2 p-5 text-sm">
        <p className="font-semibold">Comment faire ?</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Créez un produit, par exemple « Galet mystère », avec son prix, une photo « surprise » (papier cadeau, point d’interrogation…) et un stock suffisant.</li>
          <li>Dans sa rubrique <strong>Personnalisation</strong>, cochez <strong>🎁 Galet mystère</strong>. Vous pouvez faire plusieurs tailles : un produit par taille.</li>
          <li>Le thème et la précision du client apparaissent dans le détail de la commande. Le certificat d’authenticité indique le thème, jamais la précision.</li>
          <li>Dans le carnet de suivi d’une commande mystère, évitez les photos du motif… pour garder la surprise !</li>
        </ol>
        <p><Link className="underline" to="/admin/produits/nouveau">Créer un produit</Link></p>
      </Card>

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Texte d’explication (fiche produit)" error={errors.intro}><textarea className={inputCls} rows={3} maxLength={400} value={form.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
        <Field label="Texte d’explication (anglais)" error={errors.introEn}><textarea className={inputCls} rows={3} maxLength={400} value={form.introEn} onChange={(e) => set({ introEn: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.askNote} onChange={(e) => set({ askNote: e.target.checked })} /> Laisser le client ajouter une précision (150 caractères : « elle adore les chats », « plutôt des tons bleus »…)</label>
      </Card>

      <h2 className="mb-1 text-lg font-semibold">Thèmes proposés</h2>
      <p className="mb-3 text-sm text-black/70">De 1 à {MAX_THEMES} thèmes. Le client en choisit un sur la fiche du produit.</p>
      {errors.themes && <p role="alert" className="mb-3 text-sm text-red-700">{errors.themes}</p>}
      <Card className="mb-3 grid gap-3 p-5">
        {form.themes.map((th, i) => (
          <div key={i} className="grid items-start gap-3 sm:grid-cols-[80px_1fr_1fr_auto]">
            <Field label="Emoji" error={errors[`themes.${i}.emoji`]}><input className={`${inputCls} text-center text-xl`} maxLength={16} value={th.emoji} onChange={(e) => setTheme(i, { emoji: e.target.value })} /></Field>
            <Field label="Thème" error={errors[`themes.${i}.label`]}><input className={inputCls} maxLength={40} value={th.label} onChange={(e) => setTheme(i, { label: e.target.value })} /></Field>
            <Field label="Thème (anglais)" error={errors[`themes.${i}.labelEn`]}><input className={inputCls} maxLength={40} value={th.labelEn} onChange={(e) => setTheme(i, { labelEn: e.target.value })} /></Field>
            <div className="flex gap-1 sm:pt-6">
              <Btn variant="ghost" disabled={i === 0} onClick={() => set({ themes: move(form.themes, i, -1) })} aria-label="Monter">↑</Btn>
              <Btn variant="ghost" disabled={i === form.themes.length - 1} onClick={() => set({ themes: move(form.themes, i, 1) })} aria-label="Descendre">↓</Btn>
              <Btn variant="ghost" disabled={form.themes.length <= 1} onClick={() => set({ themes: form.themes.filter((_, j) => j !== i) })} aria-label="Supprimer">✕</Btn>
            </div>
          </div>
        ))}
        {form.themes.length < MAX_THEMES && <div><Btn variant="ghost" onClick={() => set({ themes: [...form.themes, { label: '', labelEn: '', emoji: '' }] })}>+ Ajouter un thème</Btn></div>}
      </Card>

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-sand-200 bg-sand-50 py-3">
        <Btn onClick={save} loading={busy}>Enregistrer</Btn>
        {message && <span className="text-sm text-emerald-800" role="status">{message}</span>}
        {error && <div className="flex-1"><ErrorBox error={error} /></div>}
      </div>
    </>
  );
}
