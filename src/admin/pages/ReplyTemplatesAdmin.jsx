import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { fillTemplate, setReplyTemplates, useReplyTemplates } from '../replyTemplates.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, inputCls } from '../ui.jsx';

const KINDS = [['messages', 'Messages'], ['reviews', 'Avis'], ['photos', 'Photos de clients']];
const TAGS = [['{prenom}', 'prénom du client'], ['{produit}', 'produit (avis, photos)'], ['{boutique}', 'Les galets d’Ambre']];
const EXAMPLE = { prenom: 'Marie', produit: 'Galet renard' };
const clean = (items) => items.map(({ title, body, kinds }) => ({ title, body, kinds }));

// « Réponses toutes faites » : textes proposés en un clic pour répondre aux messages, aux avis et aux photos de clients
export default function ReplyTemplatesAdmin() {
  const saved = useReplyTemplates(null);
  const [items, setItems] = useState(null);
  const [baseline, setBaseline] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const [saving, setSaving] = useState(false);
  const bodies = useRef({});

  useEffect(() => {
    if (saved && items === null) { setItems(saved.map((t, i) => ({ ...t, key: i }))); setBaseline(JSON.stringify(clean(saved))); }
  }, [saved, items]);

  const dirty = items !== null && JSON.stringify(clean(items)) !== baseline;
  const save = async () => {
    setSaving(true); setError(null); setErrors({}); setDone('');
    try {
      const r = await api.replyTemplates.save(clean(items)); // PUT /api/admin/reply-templates
      setReplyTemplates(r.data);
      setItems(r.data.map((t, i) => ({ ...t, key: i })));
      setBaseline(JSON.stringify(clean(r.data)));
      setDone('Réponses enregistrées.');
    } catch (e) {
      if (e.violations) setErrors(e.violations);
      setError(e);
    }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });

  const patch = (i, key, value) => setItems((l) => l.map((t, k) => (k === i ? { ...t, [key]: value } : t)));
  const move = (i, to) => setItems((l) => { const out = [...l]; const [t] = out.splice(i, 1); out.splice(to, 0, t); return out; });
  const add = () => setItems((l) => [...l, { key: Date.now(), title: '', body: '', kinds: ['messages'] }]);
  // Insère un repère à l'endroit du curseur dans le texte
  const insertTag = (i, tag) => {
    const el = bodies.current[i];
    const body = items[i].body;
    const at = el ? el.selectionStart : body.length;
    patch(i, 'body', body.slice(0, at) + tag + body.slice(el ? el.selectionEnd : at));
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(at + tag.length, at + tag.length); } });
  };

  if (!items) return <><PageHeader title="Réponses toutes faites" /><Loading /></>;

  return (
    <>
      <PageHeader title="Réponses toutes faites">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <p className="mb-2 max-w-3xl text-sm text-black/80">
        Ces textes apparaissent dans le menu « 💬 Réponse toute faite… » des pages Messages, Avis et Photos de clients. Le prénom et le produit
        se remplissent tout seuls ; vous pouvez toujours retoucher la réponse avant de l’envoyer. Personne d’autre que vous ne les voit.
      </p>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && !Object.keys(errors).length && <div className="mb-4"><ErrorBox error={error} /></div>}

      <div className="grid gap-4">
        {items.map((t, i) => (
          <Card key={t.key} className="grid gap-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <input className={`${inputCls} min-w-0 basis-full font-semibold sm:basis-0 sm:flex-1`} maxLength={60} placeholder="Titre (visible seulement dans le menu)"
                aria-label={`Titre de la réponse ${i + 1}`} value={t.title} onChange={(e) => patch(i, 'title', e.target.value)} />
              <span className="flex gap-1">
                <button type="button" className="rounded-md border border-sand-300 px-2 leading-8 disabled:opacity-30" aria-label="Monter" disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
                <button type="button" className="rounded-md border border-sand-300 px-2 leading-8 disabled:opacity-30" aria-label="Descendre" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>↓</button>
              </span>
              <Btn variant="ghost" className="text-red-700" onClick={() => setItems((l) => l.filter((_, k) => k !== i))}>Supprimer</Btn>
            </div>
            {errors[`items[${i}].title`] && <p className="-mt-2 text-sm text-red-700">{errors[`items[${i}].title`]}</p>}
            <textarea ref={(el) => { bodies.current[i] = el; }} className={inputCls} rows={5} maxLength={1500} aria-label={`Texte de la réponse ${i + 1}`}
              value={t.body} onChange={(e) => patch(i, 'body', e.target.value)} />
            {errors[`items[${i}].body`] && <p className="-mt-2 text-sm text-red-700">{errors[`items[${i}].body`]}</p>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-black/70">Insérer :</span>
              {TAGS.map(([tag, label]) => (
                <button key={tag} type="button" title={label} className="rounded-full border border-sand-300 bg-sand-50 px-2.5 py-1 font-mono text-xs hover:border-black" onClick={() => insertTag(i, tag)}>{tag}</button>
              ))}
            </div>
            <fieldset className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <legend className="mb-1 text-black/70">Proposer dans :</legend>
              {KINDS.map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2 py-1">
                  <input type="checkbox" className="h-5 w-5" checked={t.kinds.includes(k)}
                    onChange={(e) => patch(i, 'kinds', e.target.checked ? [...t.kinds, k] : t.kinds.filter((x) => x !== k))} />
                  {label}
                </label>
              ))}
            </fieldset>
            {errors[`items[${i}].kinds`] && <p className="-mt-2 text-sm text-red-700">{errors[`items[${i}].kinds`]}</p>}
            {t.body.trim() && (
              <details className="text-sm">
                <summary className="cursor-pointer text-black/70">Aperçu (exemple : Marie, Galet renard)</summary>
                <p className="mt-2 whitespace-pre-line rounded-lg bg-sand-50 p-3">{fillTemplate(t.body, EXAMPLE)}</p>
              </details>
            )}
          </Card>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Btn variant="secondary" onClick={add} disabled={items.length >= 40}>+ Ajouter une réponse</Btn>
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </div>
    </>
  );
}
