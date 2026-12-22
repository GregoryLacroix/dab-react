import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Announcement, { ANNOUNCEMENT_THEMES, announcementVisible } from '../../components/ui/Announcement.jsx';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useCategories } from '../../store/store.js';
import { zoomSettings, storyViewSettings, withContentDefaults } from '../../services/defaultContent.js';
import { shrinkImage } from '../../services/imageResize.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, LinkBtn, Loading, PageHeader, inputCls } from '../ui.jsx';

// Rubriques modifiées par cette page (les seules envoyées à l'enregistrement)
const OWN_KEYS = ['hero', 'marquee', 'trust', 'announcement', 'about', 'storyView', 'story', 'latest', 'zoom', 'blocks', 'contact', 'legal', 'footer', 'seo', 'giftWrap', 'bundles'];
const toDraft = (c) => withContentDefaults({ ...structuredClone(c), zoom: zoomSettings(c.zoom), storyView: storyViewSettings(c.storyView) });
const snapshot = (d) => JSON.stringify(OWN_KEYS.map((k) => d[k] ?? null));
const getIn = (o, path) => path.reduce((x, k) => x[k], o);
const setIn = (o, [k, ...rest], v) => {
  const copy = Array.isArray(o) ? [...o] : { ...o };
  copy[k] = rest.length ? setIn(o[k], rest, v) : v;
  return copy;
};

// GET /api/content -> formulaire ; enregistrement : PUT /api/content
export default function Content() {
  const { data, error, loading, reload } = useQuery(() => api.content.get(), []);
  if (loading && !data) return <><PageHeader title="Contenu du site" /><Loading /></>;
  if (error && !data) return <><PageHeader title="Contenu du site" /><ErrorBox error={error} onRetry={reload} /></>;
  return <ContentEditor initial={data} />;
}

function ContentEditor({ initial }) {
  // Arrivée par un lien vers une rubrique (#content-…, depuis « À faire aujourd'hui » ou les Options) : on y descend
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash.startsWith('#content-')) return undefined;
    const id = window.setTimeout(() => goTo(decodeURIComponent(hash.slice(1))), 100);
    return () => window.clearTimeout(id);
  }, [hash]);
  const [draft, setDraft] = useState(() => toDraft(initial));
  // Modifications non enregistrées : comparaison avec la dernière version enregistrée (seulement les rubriques de cette page)
  const [baseline, setBaseline] = useState(() => snapshot(toDraft(initial)));
  const dirty = snapshot(draft) !== baseline;
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ ok: true, text: '' });
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const categories = useCategories(); // pour relier le bouton du message de l'accueil à une catégorie
  const update = (path, value) => { setDraft((d) => setIn(d, path, value)); setStatus({ ok: true, text: '' }); };
  // Fonction (et non composant) pour ne pas perdre le focus à chaque frappe
  const t = (label, path, { rows, hint } = {}) => {
    const props = { className: inputCls, value: getIn(draft, path) ?? '', onChange: (e) => update(path, e.target.value) };
    return (
      <Field key={path.join('.')} label={label} hint={hint} error={errors[path.join('.')]}>
        {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
      </Field>
    );
  };
  // Chaque rubrique s'inscrit dans le sommaire du haut (ancre « content-… ») ; « ↑ Sommaire » y ramène
  const anchors = [];
  const slug = (title) => `content-${title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const section = (title, children) => {
    const id = slug(title);
    anchors.push({ id, label: title.replace(/\s*\(.*\)\s*$/, '').replace(/^Accueil : /, 'Accueil · ') });
    return (
      <Card key={id} id={id} className="grid scroll-mt-28 gap-4 p-5 md:grid-cols-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 md:col-span-2">
          <h2 className="text-lg font-semibold text-black">{title}</h2>
          <a href="#content-sommaire" onClick={(e) => { e.preventDefault(); goTo('content-sommaire'); }} className="text-xs font-medium text-black/60 underline hover:text-black">↑ Sommaire</a>
        </div>
        {children}
      </Card>
    );
  };
  // Curseur de réglage du grossissement (×1,5 à ×5)
  const level = (label, key, hint) => (
    <Field key={key} label={`${label} : ×${String(draft.zoom[key]).replace('.', ',')}`} hint={hint} error={errors[`zoom.${key}`]}>
      <input type="range" min="1.5" max="5" step="0.5" value={draft.zoom[key]} className="w-full accent-black"
        onChange={(e) => update(['zoom', key], Number(e.target.value))} />
    </Field>
  );
  // Photo d'une étape du galet : envoi vers /api/uploads (photo réduite avant l'envoi)
  const [uploading, setUploading] = useState(-1);
  const [photoError, setPhotoError] = useState('');
  const pickAbout = async (file) => {
    if (!file) return;
    setUploading(10);
    setPhotoError('');
    try {
      const { src } = await api.upload(await shrinkImage(file));
      update(['about', 'image'], src);
    } catch (err) {
      setPhotoError(err.violations?.file ?? err.message);
    } finally {
      setUploading(-1);
    }
  };
  const pickPhoto = async (i, file) => {
    if (!file) return;
    setUploading(i);
    setPhotoError('');
    try {
      const { src } = await api.upload(await shrinkImage(file));
      update(['storyView', 'images'], draft.storyView.images.map((x, k) => (k === i ? src : x)));
    } catch (err) {
      setPhotoError(err.violations?.file ?? err.message);
    } finally {
      setUploading(-1);
    }
  };
  const linkHint = 'Lien interne, par exemple /produits ou /produits?categorie=fresques';

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      // On n'envoie que les rubriques de cette page : les options, l'ordre de l'accueil, le slider, le galet message… se règlent
      // ailleurs et ne doivent pas être écrasés par une version ancienne restée ouverte ici
      const saved = await api.content.save(Object.fromEntries(OWN_KEYS.filter((k) => k in draft).map((k) => [k, draft[k]]))); // PUT /api/content
      setContentCache(saved);                     // le site public affiche tout de suite les nouveaux textes
      const next = toDraft(saved);
      setDraft(next);
      setBaseline(snapshot(next));
      setStatus({ ok: true, text: 'Modifications enregistrées. Elles sont visibles sur le site.' });
    } catch (err) {
      setErrors(fieldErrors(err));
      setStatus({ ok: false, text: err.status === 422 ? 'Certains champs sont invalides : voir les messages en rouge.' : err.message });
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges(dirty, () => { if (!saving) save(); }); // avertissement en quittant, Ctrl + S pour enregistrer

  const reset = async () => {
    setConfirmReset(false);
    try {
      const content = await api.content.reset(); // POST /api/content/reset
      setContentCache(content);
      const next = toDraft(content);
      setDraft(next);
      setBaseline(snapshot(next));
      setErrors({});
      setStatus({ ok: true, text: 'Textes d’origine rétablis.' });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    }
  };

  return (
    <>
      <PageHeader title="Contenu du site">
        <LinkBtn to="/" variant="secondary" target="_blank">Voir le site</LinkBtn>
      </PageHeader>

      <div className="grid gap-6">
        {/* Sommaire : rendu après les rubriques (pour connaître leur liste) mais affiché en premier (order-first), collé en haut */}
        <Toc anchors={anchors} />
        {section('Accueil : message temporaire (Noël, Saint-Valentin…)', <>
          <label className="flex items-center gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" checked={draft.announcement.enabled} onChange={(e) => update(['announcement', 'enabled'], e.target.checked)} />
            Afficher le message en haut de la page d’accueil
          </label>
          <p className="text-sm text-black/80 md:col-span-2">
            {draft.announcement.enabled
              ? (announcementVisible(draft.announcement) ? 'Le message est affiché sur le site (après enregistrement).' : 'Le message est activé, mais il n’est pas affiché aujourd’hui : vérifiez le titre et les dates.')
              : 'Le message est masqué. Vous pouvez le préparer à l’avance et l’activer le moment venu, ou renseigner des dates pour qu’il s’affiche tout seul.'}
          </p>
          <Field label="Thème (couleurs et petit décor)" error={errors['announcement.theme']}>
            <select className={inputCls} value={draft.announcement.theme} onChange={(e) => update(['announcement', 'theme'], e.target.value)}>
              {Object.entries(ANNOUNCEMENT_THEMES).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
            </select>
          </Field>
          <Field label="Le bouton mène vers…" hint="Choisissez une catégorie ou une page : le lien se remplit tout seul.">
            <select className={inputCls}
              value={[['/produits', ''], ...categories.map((c) => [`/produits?categorie=${c.id}`]), ['/carte-cadeau'], ['/ateliers'], ['/devis'], ['/realisations']].some(([v]) => v === draft.announcement.to) ? draft.announcement.to : 'autre'}
              onChange={(e) => e.target.value !== 'autre' && update(['announcement', 'to'], e.target.value)}>
              <option value="/produits">Toute la boutique</option>
              <optgroup label="Une catégorie">
                {categories.map((c) => <option key={c.id} value={`/produits?categorie=${c.id}`}>{c.name}</option>)}
              </optgroup>
              <optgroup label="Une page">
                <option value="/carte-cadeau">Carte cadeau</option>
                <option value="/ateliers">Ateliers</option>
                <option value="/devis">Demande de fresque</option>
                <option value="/realisations">Réalisations</option>
              </optgroup>
              <option value="autre">Autre lien (saisi ci-dessous)</option>
            </select>
          </Field>
          {t('Lien du bouton', ['announcement', 'to'], { hint: 'Rempli par le choix ci-dessus, ou à saisir (ex. la page d’un produit). Vide = pas de bouton.' })}
          {t('Titre', ['announcement', 'title'])}
          {t('Titre (anglais)', ['announcement', 'titleEn'])}
          {t('Texte (facultatif)', ['announcement', 'text'], { rows: 2 })}
          {t('Texte (anglais)', ['announcement', 'textEn'], { rows: 2 })}
          {t('Texte du bouton (vide = pas de bouton)', ['announcement', 'ctaLabel'])}
          {t('Texte du bouton (anglais)', ['announcement', 'ctaLabelEn'])}
          <Field label="Afficher à partir du (facultatif)" error={errors['announcement.startsAt']}>
            <input type="date" className={inputCls} value={draft.announcement.startsAt} onChange={(e) => update(['announcement', 'startsAt'], e.target.value)} />
          </Field>
          <Field label="Jusqu’au (inclus, facultatif)" error={errors['announcement.endsAt']}
            hint={draft.announcement.startsAt && draft.announcement.endsAt && draft.announcement.endsAt < draft.announcement.startsAt ? 'Attention : la date de fin est avant la date de début.' : undefined}>
            <input type="date" className={inputCls} value={draft.announcement.endsAt} onChange={(e) => update(['announcement', 'endsAt'], e.target.value)} />
          </Field>
          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-medium">Aperçu</p>
            <div className="pointer-events-none overflow-hidden rounded-xl border border-sand-200"><Announcement preview={draft.announcement} /></div>
          </div>
        </>)}

        {section('Accueil : bandeau d’introduction', <>
          <div className="md:col-span-2">{t('Titre', ['hero', 'title'], { rows: 2 })}</div>
          <div className="md:col-span-2">{t('Texte', ['hero', 'text'], { rows: 3 })}</div>
          {t('Bouton principal : texte', ['hero', 'primaryLabel'])}
          {t('Bouton principal : lien', ['hero', 'primaryTo'], { hint: linkHint })}
          {t('Bouton secondaire : texte', ['hero', 'secondaryLabel'])}
          {t('Bouton secondaire : lien', ['hero', 'secondaryTo'], { hint: linkHint })}
        </>)}

        {section('Accueil : mots qui défilent', draft.marquee.map((_, i) => t(`Mot ${i + 1}`, ['marquee', i])))}

        {section('Accueil : le galet (3 étapes)', <>
          <Field label="Affichage du galet" hint="« Animation » : le galet se peint tout seul en faisant défiler la page. « Photos » : une photo par étape, dans la même forme de galet, qui se fondent l’une dans l’autre." error={errors['storyView.mode']}>
            <select className={inputCls} value={draft.storyView.mode} onChange={(e) => update(['storyView', 'mode'], e.target.value)}>
              <option value="animation">Animation (galet qui se peint)</option>
              <option value="photos">Photos (une par étape)</option>
            </select>
          </Field>
          {draft.storyView.mode === 'photos' && (
            <div className="md:col-span-2">
              <p className="mb-2 text-sm text-black/80">Format conseillé : horizontal (environ 4/3). La photo est recadrée dans la forme du galet. Une étape sans photo reprend la précédente ; sans aucune photo, l’animation reste affichée.</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {draft.storyView.images.map((src, i) => (
                  <div key={i} className="grid gap-2">
                    <span className="text-sm font-medium">Photo de l’étape {i + 1}</span>
                    {src ? <img src={src} alt="" className="h-28 w-full rounded-lg object-cover" /> : <div className="grid h-28 place-items-center rounded-lg bg-sand-200 text-xs">Aucune photo</div>}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="text-xs" disabled={uploading !== -1} onChange={(e) => { pickPhoto(i, e.target.files?.[0]); e.target.value = ''; }} />
                    {uploading === i && <span className="text-xs">Envoi…</span>}
                    {src && <button type="button" className="justify-self-start text-xs text-red-700 underline" onClick={() => update(['storyView', 'images'], draft.storyView.images.map((x, k) => (k === i ? '' : x)))}>Retirer</button>}
                    {errors[`storyView.images.${i}`] && <span role="alert" className="text-xs text-red-700">{errors[`storyView.images.${i}`]}</span>}
                  </div>
                ))}
              </div>
              {photoError && <p role="alert" className="mt-2 text-sm text-red-700">{photoError}</p>}
            </div>
          )}
          {draft.story.map((_, i) => (
            <div key={i} className="grid gap-3 md:col-span-2">
              {t(`Étape ${i + 1} : titre`, ['story', i, 'title'])}
              {t(`Étape ${i + 1} : texte`, ['story', i, 'text'], { rows: 2 })}
            </div>
          ))}
        </>)}

        {section('Bandeau de réassurance', <>
          <label className="flex items-center gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" checked={draft.trust.enabled} onChange={(e) => update(['trust', 'enabled'], e.target.checked)} />
            Afficher le bandeau (accueil) et la liste courte (fiche produit)
          </label>
          <p className="text-sm text-black/80 md:col-span-2">Quatre arguments. Laissez le titre vide pour masquer un élément. La fiche produit affiche les titres des 3 premiers.</p>
          {draft.trust.items.map((it, i) => (
            <div key={i} className="grid gap-3 rounded-lg border border-black/10 p-3 md:col-span-2 md:grid-cols-2">
              <Field label={`Élément ${i + 1} : icône`}>
                <select className={inputCls} value={it.icon} onChange={(e) => update(['trust', 'items', i, 'icon'], e.target.value)}>
                  <option value="hand">Palette (fait main)</option>
                  <option value="varnish">Bouclier (vernis, qualité)</option>
                  <option value="ship">Colis (expédition)</option>
                  <option value="pay">Carte (paiement)</option>
                </select>
              </Field>
              <span />
              {t('Titre', ['trust', 'items', i, 'title'])}
              {t('Titre (anglais)', ['trust', 'items', i, 'titleEn'])}
              {t('Texte', ['trust', 'items', i, 'text'])}
              {t('Texte (anglais)', ['trust', 'items', i, 'textEn'])}
            </div>
          ))}
        </>)}

        {section('Fonctionnalités du site', <>
          <p className="text-sm md:col-span-2">
            Les options du site (devis, ateliers, réalisations, galet message, vote…) se gèrent maintenant toutes au même endroit :{' '}
            <Link to="/admin/options" className="font-semibold underline">Options du site</Link>.
          </p>
        </>)}

        {section('Emballage cadeau', <>
          <label className="flex items-start gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" className="mt-1" checked={draft.giftWrap.enabled} onChange={(e) => update(['giftWrap', 'enabled'], e.target.checked)} />
            <span>
              Proposer l’emballage cadeau au panier
              <span className="block font-normal text-black/80">Le client coche l’option et peut joindre un petit message (300 caractères). Le prix est ajouté au total, à la page de paiement, à la facture et aux e-mails ; le message apparaît dans l’e-mail « nouvelle commande payée » et dans Commandes.</span>
            </span>
          </label>
          <label className="block text-sm font-medium">Prix de l’emballage (€ TTC, 0 = offert)
            <input className={inputCls} inputMode="decimal" defaultValue={String(draft.giftWrap.price).replace('.', ',')}
              onBlur={(e) => { const n = Math.round(Number(e.target.value.replace(',', '.')) * 100) / 100; update(['giftWrap', 'price'], Number.isFinite(n) && n >= 0 ? n : 0); }} />
          </label>
        </>)}

        {section('Remises par lot', <>
          <label className="flex items-start gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" className="mt-1" checked={draft.bundles.enabled} onChange={(e) => update(['bundles', 'enabled'], e.target.checked)} />
            <span>
              Remise automatique selon le nombre de pièces au panier
              <span className="block font-normal text-black/80">Un pourcentage de remise sur les articles quand le panier atteint un palier (le palier le plus haut atteint s’applique). Cumulable avec un code promo ou une carte cadeau.</span>
            </span>
          </label>
          {draft.bundles.tiers.map((tier, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 md:col-span-2">
              <label className="text-sm font-medium">À partir de (pièces)
                <input className={inputCls} type="number" min="2" max="50" value={tier.minQty}
                  onChange={(e) => update(['bundles', 'tiers'], draft.bundles.tiers.map((x, j) => (j === i ? { ...x, minQty: Number(e.target.value) || 0 } : x)))} />
              </label>
              <label className="text-sm font-medium">Remise (%)
                <input className={inputCls} type="number" min="1" max="50" value={tier.percent}
                  onChange={(e) => update(['bundles', 'tiers'], draft.bundles.tiers.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) || 0 } : x)))} />
              </label>
              <button type="button" className="mb-1 text-sm underline" onClick={() => update(['bundles', 'tiers'], draft.bundles.tiers.filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          {draft.bundles.tiers.length < 5 && (
            <button type="button" className="justify-self-start text-sm underline md:col-span-2"
              onClick={() => update(['bundles', 'tiers'], [...draft.bundles.tiers, { minQty: 2, percent: 5 }])}>+ Ajouter un palier</button>
          )}
        </>)}

        {section('Page « À propos »', <>
          <label className="flex items-center gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" checked={draft.about.enabled} onChange={(e) => update(['about', 'enabled'], e.target.checked)} />
            Afficher la page « À propos » (lien dans le pied de page)
          </label>
          <p className="text-sm text-black/80 md:col-span-2">Racontez votre histoire : qui vous êtes, comment vous peignez, pourquoi les galets. Séparez les paragraphes par une ligne vide. Le texte de départ est volontairement neutre : personnalisez-le avant d’activer la page.</p>
          {t('Titre', ['about', 'title'])}
          {t('Titre (anglais)', ['about', 'titleEn'])}
          {t('Phrase d’accroche', ['about', 'lead'], { rows: 2 })}
          {t('Phrase d’accroche (anglais)', ['about', 'leadEn'], { rows: 2 })}
          {t('Texte', ['about', 'text'], { rows: 8 })}
          {t('Texte (anglais)', ['about', 'textEn'], { rows: 8 })}
          {t('Signature (facultatif)', ['about', 'signature'])}
          <div className="grid gap-2">
            <span className="text-sm font-medium">Photo (vous, l’atelier…)</span>
            {draft.about.image ? <img src={draft.about.image} alt="" className="h-32 w-48 rounded-lg object-cover" /> : <div className="grid h-32 w-48 place-items-center rounded-lg bg-sand-200 text-xs">Logo affiché à défaut</div>}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="text-xs" disabled={uploading !== -1} onChange={(e) => { pickAbout(e.target.files?.[0]); e.target.value = ''; }} />
            {uploading === 10 && <span className="text-xs">Envoi…</span>}
            {draft.about.image && <button type="button" className="justify-self-start text-xs text-red-700 underline" onClick={() => update(['about', 'image'], '')}>Retirer</button>}
            {errors['about.image'] && <span role="alert" className="text-xs text-red-700">{errors['about.image']}</span>}
          </div>
        </>)}

        {section('Accueil : dernières créations', <>
          {t('Titre de la section', ['latest', 'title'])}
          <Field label="Nombre de produits affichés" error={errors['latest.count']}>
            <select className={inputCls} value={draft.latest.count} onChange={(e) => update(['latest', 'count'], Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
        </>)}

        {section('Accueil : les deux blocs du bas', draft.blocks.map((_, i) => (
          <div key={i} className="grid gap-3 md:col-span-2 md:grid-cols-2">
            <div className="md:col-span-2">{t(`Bloc ${i + 1} : titre`, ['blocks', i, 'title'])}</div>
            <div className="md:col-span-2">{t(`Bloc ${i + 1} : texte`, ['blocks', i, 'text'], { rows: 2 })}</div>
            {t(`Bloc ${i + 1} : bouton`, ['blocks', i, 'cta'])}
            {t(`Bloc ${i + 1} : lien`, ['blocks', i, 'to'], { hint: linkHint })}
          </div>
        )))}

        {section('Référencement (Google)', <>
          <p className="text-sm md:col-span-2">Le petit texte qui s’affiche sous le titre du site dans les résultats de Google. Mettez l’essentiel au début (galets peints à la main, fresques…) : au-delà de 135 caractères environ, Google le coupe. Vide : un texte par défaut est utilisé.</p>
          {t(`Description de l’accueil (${(getIn(draft, ['seo', 'description']) ?? '').length} / 135)`, ['seo', 'description'], { rows: 3 })}
          {t(`Description en anglais (${(getIn(draft, ['seo', 'descriptionEn']) ?? '').length} / 135)`, ['seo', 'descriptionEn'], { rows: 3 })}
        </>)}

        {section('Page Contact', <>
          <div className="md:col-span-2">{t('Titre', ['contact', 'title'])}</div>
          <div className="md:col-span-2">{t('Texte d’introduction', ['contact', 'text'], { rows: 3 })}</div>
          {t('Adresse e-mail affichée', ['contact', 'email'])}
          {t('Lien Instagram', ['contact', 'instagram'], { hint: 'Adresse complète, par exemple https://www.instagram.com/votre_compte/' })}
        </>)}

        {section('Informations légales (mentions légales, confidentialité, CGV)', <>
          <p className="text-sm md:col-span-2">Ces informations alimentent les pages légales du site. Tant qu’un champ est vide, la page affiche « à compléter » en surbrillance. Faites relire ces pages par un professionnel du droit.</p>
          {t('Nom ou raison sociale', ['legal', 'company'])}
          {t('Forme juridique', ['legal', 'status'], { hint: 'Ex. entrepreneur individuel, micro-entreprise, SAS…' })}
          {t('Numéro SIRET', ['legal', 'siret'])}
          {t('Adresse', ['legal', 'address'])}
          {t('E-mail de contact légal', ['legal', 'email'], { hint: 'Si vide, l’e-mail de la page Contact est utilisé.' })}
          {t('Téléphone', ['legal', 'phone'])}
          {t('Directeur de la publication', ['legal', 'publisher'])}
          {t('Hébergeur', ['legal', 'host'])}
          <div className="md:col-span-2">{t('Adresse de l’hébergeur', ['legal', 'hostAddress'])}</div>
          <div className="md:col-span-2">{t('Médiateur de la consommation (nom et coordonnées)', ['legal', 'mediator'], { rows: 2, hint: 'Obligatoire pour vendre à des particuliers.' })}</div>
          <div className="md:col-span-2">{t('Mention sur les prix / la TVA', ['legal', 'vatNote'], { rows: 2, hint: 'Ex. « Prix en euros TTC » ou « TVA non applicable, art. 293 B du CGI ».' })}</div>
          {t('Délai de livraison', ['legal', 'deliveryDelay'])}
          <div className="md:col-span-2">{t('Frais et modalités de livraison', ['legal', 'shippingTerms'], { rows: 2 })}</div>
        </>)}

        {section('Page produit : zoom des photos', <>
          <label className="flex items-center gap-2 text-sm font-medium md:col-span-2">
            <input type="checkbox" checked={draft.zoom.lens} onChange={(e) => update(['zoom', 'lens'], e.target.checked)} />
            Activer la loupe à la souris (une pastille ronde qui suit le curseur sur la photo principale)
          </label>
          {level('Grossissement de la loupe', 'lensLevel', 'Ordinateur seulement. ×2,5 par défaut ; plus c’est élevé, plus la photo doit être de bonne qualité.')}
          {level('Grossissement en plein écran', 'fullLevel', 'Au clic sur la photo (ordinateur et mobile). ×2,5 = l’image devient 2,5 fois plus large que l’écran.')}
        </>)}

        {section('Pied de page', <div className="md:col-span-2">{t('Texte (l’année est ajoutée automatiquement)', ['footer', 'text'])}</div>)}
      </div>

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-sand-200 bg-sand-50/95 py-3">
        <Btn onClick={save} loading={saving} title="Raccourci : Ctrl + S">{saving ? 'Enregistrement…' : 'Enregistrer'}</Btn>
        <Btn variant="ghost" onClick={() => setConfirmReset(true)}>Rétablir les textes d’origine</Btn>
        {dirty && !saving && <p className="text-sm font-medium text-amber-800">● Modifications non enregistrées <span className="font-normal text-black/60">(Ctrl + S)</span></p>}
        {!dirty && status.text && <p role="status" className={`text-sm font-medium ${status.ok ? 'text-black' : 'text-red-700'}`}>{status.text}</p>}
        {dirty && !status.ok && status.text && <p role="status" className="text-sm font-medium text-red-700">{status.text}</p>}
      </div>

      {confirmReset && (
        <ConfirmDialog title="Rétablir les textes d’origine ?" confirmLabel="Rétablir"
          message="Tous les textes du site reviennent à leur version de départ."
          onCancel={() => setConfirmReset(false)} onConfirm={reset} />
      )}
    </>
  );
}

// Défilement doux jusqu'à une rubrique (sans animation si l'utilisateur l'a demandé), puis focus pour le clavier
// (le sommaire, collé en haut, est toujours « visible » : pour lui, on remonte en haut de la page)
function goTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (id === 'content-sommaire') window.scrollTo({ top: 0, behavior });
  else el.scrollIntoView({ behavior, block: 'start' });
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

// Sommaire de « Contenu du site » : un bouton par rubrique. La liste est remplie par les rubriques pendant le rendu
// de la page ; ce composant s'affiche juste après, elle est donc complète.
function Toc({ anchors }) {
  return (
    <nav id="content-sommaire" aria-label="Sommaire du contenu du site"
      className="order-first scroll-mt-4 rounded-xl border border-sand-200 bg-sand-50 p-3 shadow-sm md:sticky md:top-0 md:z-10">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-black/70">Aller à</p>
      <ul className="flex flex-wrap gap-1.5">
        {anchors.map((a) => (
          <li key={a.id}>
            <a href={`#${a.id}`} onClick={(e) => { e.preventDefault(); goTo(a.id); }}
              className="block rounded-full border border-sand-300 bg-white px-3 py-1 text-xs font-medium text-black hover:border-black">{a.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
