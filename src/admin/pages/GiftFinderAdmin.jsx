import { useEffect, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import { setContentCache, useCategories, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, PageHeader, inputCls } from '../ui.jsx';

const MAX_QUESTIONS = 5;
const MAX_ANSWERS = 8;
const emptyAnswer = () => ({ label: '', labelEn: '', emoji: '', categories: [], keywords: '' });
const clone = (o) => JSON.parse(JSON.stringify(o));
const move = (list, i, d) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; };

// Trouveur de cadeau : activation, textes, questions et réponses (reliées à des catégories et à des mots-clés)
export default function GiftFinderAdmin() {
  const content = useContent();
  const categories = useCategories() ?? [];
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(0); // question dépliée

  useEffect(() => { if (content?.giftFinder && !form) setForm(clone(content.giftFinder)); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!form) return <PageHeader title="Trouveur de cadeau" />;

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMessage(null); };
  const setQuestion = (qi, patch) => set({ questions: form.questions.map((q, i) => (i === qi ? { ...q, ...patch } : q)) });
  const setAnswer = (qi, ai, patch) => setQuestion(qi, { answers: form.questions[qi].answers.map((a, i) => (i === ai ? { ...a, ...patch } : a)) });
  const err = (path) => errors[path];

  const save = async () => {
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      setContentCache(await api.content.save({ giftFinder: form })); // PUT /api/content
      setMessage('Trouveur de cadeau enregistré.');
    } catch (e) {
      const v = fieldErrors(e);
      const mapped = Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^giftFinder\./, ''), m]));
      setErrors(mapped);
      if (!Object.keys(v).length) setError(e);
      else {
        setError(new Error('Certains champs sont à corriger (en rouge).'));
        const q = Object.keys(mapped).map((k) => k.match(/^questions\.(\d+)/)?.[1]).find((x) => x != null);
        if (q != null) setOpen(Number(q));
      }
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Trouveur de cadeau">
        <a className="text-sm underline" href="/trouver-un-cadeau" target="_blank" rel="noreferrer">Voir la page</a>
      </PageHeader>
      <FeatureToggle feature="giftFinder" label="Afficher le trouveur de cadeau">
        Activé : une page « Trouver un cadeau » (lien en pied de page et encart sur l’accueil) pose vos questions une à une, puis propose les pièces disponibles qui correspondent le mieux.
        Désactivé : la page et l’encart disparaissent.
      </FeatureToggle>

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Titre" error={err('title')}><input className={inputCls} maxLength={80} value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Titre (anglais)" error={err('titleEn')}><input className={inputCls} maxLength={80} value={form.titleEn} onChange={(e) => set({ titleEn: e.target.value })} /></Field>
        <Field label="Phrase d’introduction" hint="Aussi reprise dans l’encart de l’accueil" error={err('intro')}><textarea className={inputCls} rows={2} maxLength={300} value={form.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
        <Field label="Phrase d’introduction (anglais)" error={err('introEn')}><textarea className={inputCls} rows={2} maxLength={300} value={form.introEn} onChange={(e) => set({ introEn: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.askBudget} onChange={(e) => set({ askBudget: e.target.checked })} /> Demander le budget (moins de 15 €, 15–30 €, 30–50 €, plus de 50 €)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.askPersonalized} onChange={(e) => set({ askPersonalized: e.target.checked })} /> Demander « personnalisé avec un prénom ? »</label>
      </Card>

      <h2 className="mb-1 text-lg font-semibold">Questions</h2>
      <p className="mb-4 max-w-3xl text-sm text-black/70">
        Pour chaque réponse, indiquez les <strong>catégories</strong> qui lui correspondent et/ou des <strong>mots-clés</strong> cherchés dans le nom et la description des produits
        (séparés par des virgules ; « fleur » trouve aussi « fleurs »). Plus une pièce correspond aux réponses, plus elle remonte. Seules les pièces publiées et en stock sont proposées.
      </p>
      {err('questions') && <p role="alert" className="mb-3 text-sm text-red-700">{err('questions')}</p>}

      <div className="grid gap-4">
        {form.questions.map((q, qi) => (
          <Card key={qi} className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="flex-1 text-left font-semibold" onClick={() => setOpen(open === qi ? -1 : qi)} aria-expanded={open === qi}>
                {open === qi ? '▾' : '▸'} Question {qi + 1} : {q.label || <em className="font-normal">sans titre</em>} <span className="text-sm font-normal text-black/60">({q.answers.length} réponses)</span>
              </button>
              <Btn variant="ghost" disabled={qi === 0} onClick={() => set({ questions: move(form.questions, qi, -1) })} aria-label="Monter">↑</Btn>
              <Btn variant="ghost" disabled={qi === form.questions.length - 1} onClick={() => set({ questions: move(form.questions, qi, 1) })} aria-label="Descendre">↓</Btn>
              <Btn variant="ghost" disabled={form.questions.length <= 1} onClick={() => set({ questions: form.questions.filter((_, i) => i !== qi) })}>Supprimer</Btn>
            </div>
            {open === qi && (
              <div className="mt-4 grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Question" error={err(`questions.${qi}.label`)}><input className={inputCls} maxLength={120} value={q.label} onChange={(e) => setQuestion(qi, { label: e.target.value })} /></Field>
                  <Field label="Question (anglais)" error={err(`questions.${qi}.labelEn`)}><input className={inputCls} maxLength={120} value={q.labelEn} onChange={(e) => setQuestion(qi, { labelEn: e.target.value })} /></Field>
                </div>
                {err(`questions.${qi}.answers`) && <p role="alert" className="text-sm text-red-700">{err(`questions.${qi}.answers`)}</p>}
                {q.answers.map((a, ai) => {
                  const p = `questions.${qi}.answers.${ai}`;
                  return (
                    <div key={ai} className="grid gap-3 rounded-lg border border-sand-200 p-3 sm:grid-cols-[70px_1fr_1fr_auto]">
                      <Field label="Emoji" error={err(`${p}.emoji`)}><input className={`${inputCls} text-center text-xl`} maxLength={16} value={a.emoji} onChange={(e) => setAnswer(qi, ai, { emoji: e.target.value })} /></Field>
                      <Field label="Réponse" error={err(`${p}.label`)}><input className={inputCls} maxLength={60} value={a.label} onChange={(e) => setAnswer(qi, ai, { label: e.target.value })} /></Field>
                      <Field label="Réponse (anglais)" error={err(`${p}.labelEn`)}><input className={inputCls} maxLength={60} value={a.labelEn} onChange={(e) => setAnswer(qi, ai, { labelEn: e.target.value })} /></Field>
                      <div className="flex items-end gap-1">
                        <Btn variant="ghost" disabled={ai === 0} onClick={() => setQuestion(qi, { answers: move(q.answers, ai, -1) })} aria-label="Monter la réponse">↑</Btn>
                        <Btn variant="ghost" disabled={ai === q.answers.length - 1} onClick={() => setQuestion(qi, { answers: move(q.answers, ai, 1) })} aria-label="Descendre la réponse">↓</Btn>
                        <Btn variant="ghost" disabled={q.answers.length <= 2} onClick={() => setQuestion(qi, { answers: q.answers.filter((_, i) => i !== ai) })} aria-label="Supprimer la réponse">✕</Btn>
                      </div>
                      <Field label="Mots-clés" className="sm:col-span-2" hint="Ex. : fleur, cœur, maman" error={err(`${p}.keywords`)}>
                        <input className={inputCls} maxLength={300} value={a.keywords} onChange={(e) => setAnswer(qi, ai, { keywords: e.target.value })} />
                      </Field>
                      <fieldset className="sm:col-span-2">
                        <legend className="mb-1 text-sm font-medium">Catégories</legend>
                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                          {categories.map((c) => (
                            <label key={c.id} className="flex items-center gap-1 text-sm">
                              <input type="checkbox" checked={a.categories.includes(c.id)}
                                onChange={(e) => setAnswer(qi, ai, { categories: e.target.checked ? [...a.categories, c.id] : a.categories.filter((x) => x !== c.id) })} />
                              {c.name}
                            </label>
                          ))}
                          {categories.length === 0 && <span className="text-sm text-black/60">Aucune catégorie.</span>}
                        </div>
                      </fieldset>
                    </div>
                  );
                })}
                {q.answers.length < MAX_ANSWERS && <div><Btn variant="ghost" onClick={() => setQuestion(qi, { answers: [...q.answers, emptyAnswer()] })}>+ Ajouter une réponse</Btn></div>}
              </div>
            )}
          </Card>
        ))}
      </div>
      {form.questions.length < MAX_QUESTIONS && (
        <div className="mt-3"><Btn variant="ghost" onClick={() => { set({ questions: [...form.questions, { label: '', labelEn: '', answers: [emptyAnswer(), emptyAnswer()] }] }); setOpen(form.questions.length); }}>+ Ajouter une question</Btn></div>
      )}

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-sand-200 bg-sand-50 py-3">
        <Btn onClick={save} loading={busy}>Enregistrer</Btn>
        {message && <span className="text-sm text-emerald-800" role="status">{message}</span>}
        {error && <div className="flex-1"><ErrorBox error={error} /></div>}
      </div>
    </>
  );
}
