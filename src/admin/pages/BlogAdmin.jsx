import { useRef, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import { shrinkImage } from '../../services/imageResize.js';
import RichText from '../../components/RichText.jsx';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const EMPTY = { title: '', titleEn: '', slug: '', excerpt: '', excerptEn: '', body: '', bodyEn: '', cover: '', published: false, publishedAt: '' };
const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));
// Date ISO -> valeur d'un champ « date et heure » (heure de Paris)
const toLocalInput = (iso) => {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

// Blog de l'atelier : activation (case à cocher), liste des articles, rédaction avec aperçu
export default function BlogAdmin() {
  const content = useContent();
  const [editing, setEditing] = useState(null); // { id?, form }
  const [removing, setRemoving] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(() => api.blog.adminList(), []); // GET /api/admin/blog
  const list = query.data?.data ?? [];
  const enabled = query.data?.enabled ?? !!content.features?.blog;

  const toggle = async (on) => {
    setToggling(true);
    setError(null);
    try {
      const saved = await api.content.save({ features: { ...content.features, blog: on } }); // PUT /api/content
      setContentCache(saved);
      setMessage(on ? 'Blog activé : il est visible sur le site (lien dans le pied de page).' : 'Blog désactivé : il n’est plus visible sur le site.');
      query.reload();
    } catch (err) { setError(err); }
    setToggling(false);
  };

  const open = async (post) => {
    setError(null);
    try {
      const full = await api.blog.adminGet(post.id); // GET /api/admin/blog/{id}
      setEditing({ id: post.id, form: { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, full[k] ?? ''])), published: full.published, publishedAt: toLocalInput(full.publishedAt) } });
      window.scrollTo(0, 0);
    } catch (err) { setError(err); }
  };

  const remove = async () => {
    try {
      await api.blog.remove(removing.id); // DELETE /api/admin/blog/{id}
      setMessage('Article supprimé.');
      query.reload();
    } catch (err) { setError(err); }
    setRemoving(null);
  };

  if (editing) {
    return <Editor editing={editing} onClose={() => setEditing(null)} onSaved={(msg) => { setEditing(null); setMessage(msg); query.reload(); }} />;
  }

  return (
    <>
      {removing && (
        <ConfirmDialog title={`Supprimer « ${removing.title} » ?`} message="L’article disparaîtra du site. Cette action est définitive." confirmLabel="Supprimer"
          onConfirm={remove} onCancel={() => setRemoving(null)} />
      )}
      <PageHeader title="Blog de l’atelier">
        <Btn onClick={() => setEditing({ form: { ...EMPTY } })}>Écrire un article</Btn>
      </PageHeader>

      <Card className="mb-6 p-5">
        <label className="flex items-center gap-3 text-base font-semibold">
          <input type="checkbox" className="h-5 w-5" checked={enabled} disabled={toggling} onChange={(e) => toggle(e.target.checked)} />
          Afficher le blog sur le site
        </label>
        <p className="mt-2 text-sm text-black/80">
          Activé : page « Le blog de l’atelier » (lien dans le pied de page) avec les articles publiés. Désactivé : rien n’est visible,
          mais vous pouvez écrire vos premiers articles à l’avance.
        </p>
      </Card>

      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}
      {query.error && <div className="mb-4"><ErrorBox error={query.error} onRetry={query.reload} /></div>}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">Article</th>
                <th className="px-4 py-3 font-medium">État</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-t border-sand-200 align-top">
                  <td className="px-4 py-3">
                    <span className="font-semibold">{p.title}</span>
                    <span className="block text-xs text-black/70">/blog/{p.slug}</span>
                  </td>
                  <td className="px-4 py-3">
                    {!p.published && <span className="rounded-full bg-sand-200 px-2 py-0.5 text-xs font-semibold">Brouillon</span>}
                    {p.published && p.visible && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Publié le {when(p.publishedAt)}</span>}
                    {p.published && !p.visible && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Programmé le {when(p.publishedAt)}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Btn variant="ghost" onClick={() => open(p)}>Modifier</Btn>
                      {p.visible && enabled && <a className="self-center text-sm underline" href={`/blog/${p.slug}`} target="_blank" rel="noreferrer">Voir</a>}
                      <Btn variant="danger" onClick={() => setRemoving(p)}>Supprimer</Btn>
                    </div>
                  </td>
                </tr>
              ))}
              {!query.loading && list.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-8 text-center">Aucun article : lancez-vous avec « Écrire un article » !</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {query.loading && <Loading />}
      </Card>
    </>
  );
}

// Boutons de mise en forme : insèrent la syntaxe autour de la sélection du champ texte
const TOOLS = [
  ['Titre', (s) => `\n## ${s || 'Titre de partie'}\n`],
  ['Sous-titre', (s) => `\n### ${s || 'Sous-titre'}\n`],
  ['Gras', (s) => `**${s || 'texte en gras'}**`],
  ['Italique', (s) => `*${s || 'texte en italique'}*`],
  ['Liste', (s) => `\n${(s || 'premier point\ndeuxième point').split('\n').map((x) => `- ${x}`).join('\n')}\n`],
  ['Citation', (s) => `\n> ${s || 'Une astuce ou une citation'}\n`],
  ['Lien', (s) => `[${s || 'texte du lien'}](https://)`],
];

function Editor({ editing, onClose, onSaved }) {
  const [form, setForm] = useState(editing.form);
  const [lang, setLang] = useState('fr');   // texte français ou anglais
  const [view, setView] = useState('edit'); // edit | preview
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null); // 'cover' | 'body'
  const area = useRef(null);
  const bodyKey = lang === 'en' ? 'bodyEn' : 'body';
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const insert = (make) => {
    const el = area.current;
    const value = form[bodyKey];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const text = make(value.slice(start, end));
    setForm((f) => ({ ...f, [bodyKey]: value.slice(0, start) + text + value.slice(end) }));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + text.length, start + text.length); });
  };

  const upload = async (file, target) => {
    if (!file) return;
    setUploading(target);
    try {
      const { src } = await api.upload(await shrinkImage(file)); // POST /api/uploads
      if (target === 'cover') setForm((f) => ({ ...f, cover: src }));
      else insert(() => `\n![Description de la photo](${src})\n`);
    } catch (err) {
      setErrors((e) => ({ ...e, [target === 'cover' ? 'cover' : bodyKey]: err.violations?.file ?? err.message }));
    }
    setUploading(null);
  };

  const save = async (publish) => {
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { ...form, published: publish ?? form.published };
    try {
      if (editing.id) await api.blog.update(editing.id, body); // PUT /api/admin/blog/{id}
      else await api.blog.create(body);                        // POST /api/admin/blog
      onSaved(body.published ? 'Article publié.' : 'Brouillon enregistré.');
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(v);
      if (!Object.keys(v).length) setError(err);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={editing.id ? 'Modifier l’article' : 'Nouvel article'}>
        <Btn variant="ghost" onClick={onClose} disabled={busy}>← Retour à la liste</Btn>
      </PageHeader>
      <div className="grid gap-4">
        <Card className="grid gap-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Titre" error={errors.title}><input className={inputCls} value={form.title} onChange={set('title')} maxLength={160} placeholder="Comment je peins un galet au Posca" /></Field>
            <Field label="Titre (anglais, facultatif)" error={errors.titleEn}><input className={inputCls} value={form.titleEn} onChange={set('titleEn')} maxLength={160} /></Field>
            <Field label="Résumé (facultatif)" hint="2 phrases : affiché dans la liste et sur Google" error={errors.excerpt}><textarea className={inputCls} rows={2} value={form.excerpt} onChange={set('excerpt')} maxLength={300} /></Field>
            <Field label="Résumé (anglais, facultatif)" error={errors.excerptEn}><textarea className={inputCls} rows={2} value={form.excerptEn} onChange={set('excerptEn')} maxLength={300} /></Field>
            <Field label="Adresse de l’article (facultatif)" hint={`Vide = tirée du titre. Ex. /blog/${form.slug || 'peindre-un-galet-au-posca'}`} error={errors.slug}>
              <input className={inputCls} value={form.slug} onChange={set('slug')} maxLength={100} placeholder="peindre-un-galet-au-posca" />
            </Field>
            <div className="grid gap-2">
              <span className="text-sm font-medium">Photo de couverture (facultatif)</span>
              <div className="flex flex-wrap items-center gap-3">
                {form.cover ? <img src={form.cover} alt="" className="h-20 w-32 rounded-lg object-cover" /> : <div className="grid h-20 w-32 place-items-center rounded-lg bg-sand-200 text-xs">Pas de photo</div>}
                <label className="cursor-pointer text-sm underline">
                  {uploading === 'cover' ? 'Envoi…' : form.cover ? 'Changer' : 'Choisir une photo'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!uploading} onChange={(e) => upload(e.target.files?.[0], 'cover')} />
                </label>
                {form.cover && <button type="button" className="text-xs text-red-700 underline" onClick={() => setForm((f) => ({ ...f, cover: '' }))}>Retirer</button>}
              </div>
              {errors.cover && <span role="alert" className="text-xs text-red-700">{errors.cover}</span>}
            </div>
          </div>
        </Card>

        <Card className="grid gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {[['fr', 'Texte en français'], ['en', 'Texte en anglais (facultatif)']].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={lang === v} onClick={() => setLang(v)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${lang === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
            ))}
            <span className="mx-1 text-black/30">|</span>
            {[['edit', 'Rédiger'], ['preview', 'Aperçu']].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${view === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{label}</button>
            ))}
          </div>
          {view === 'edit' ? (
            <>
              <div className="flex flex-wrap gap-2">
                {TOOLS.map(([label, make]) => <Btn key={label} variant="ghost" onClick={() => insert(make)}>{label}</Btn>)}
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-sand-400 px-3 py-1.5 text-sm font-medium hover:bg-sand-200">
                  {uploading === 'body' ? 'Envoi…' : 'Photo'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!uploading} onChange={(e) => { upload(e.target.files?.[0], 'body'); e.target.value = ''; }} />
                </label>
              </div>
              <Field label={lang === 'en' ? 'Texte (anglais)' : 'Texte de l’article'} error={errors[bodyKey]}
                hint="Laissez une ligne vide entre deux paragraphes. Les boutons ajoutent la mise en forme ; « Aperçu » montre le résultat.">
                <textarea ref={area} className={`${inputCls} font-mono text-sm leading-relaxed`} rows={20} value={form[bodyKey]} onChange={set(bodyKey)} maxLength={50000} />
              </Field>
            </>
          ) : (
            <div className="rounded-lg border border-sand-200 bg-white p-5">
              {form[bodyKey].trim() ? <RichText source={form[bodyKey]} /> : <p className="text-sm text-black/60">Rien à afficher pour l’instant.</p>}
            </div>
          )}
        </Card>

        <Card className="grid gap-3 p-4">
          <Field label="Date de publication (facultatif)" hint="Vide = maintenant, à la publication. Une date future programme l’article : il apparaîtra tout seul ce jour-là." error={errors.publishedAt}>
            <input className={`${inputCls} max-w-xs`} type="datetime-local" value={form.publishedAt} onChange={set('publishedAt')} />
          </Field>
          {error && <ErrorBox error={error} />}
          {Object.keys(errors).length > 0 && <p className="text-sm text-red-700" role="alert">Certains champs sont à corriger (voir en rouge, y compris dans l’onglet anglais).</p>}
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => save(true)} loading={busy}>{form.published ? 'Enregistrer' : 'Publier'}</Btn>
            {form.published
              ? <Btn variant="ghost" onClick={() => save(false)} disabled={busy}>Repasser en brouillon</Btn>
              : <Btn variant="ghost" onClick={() => save(false)} disabled={busy}>Enregistrer le brouillon</Btn>}
            <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          </div>
        </Card>
      </div>
    </>
  );
}
