import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import Button from '../components/ui/Button.jsx';
import PhotoGallery from '../components/PhotoGallery.jsx';
import MyPhotos from '../components/MyPhotos.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, fieldErrors } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Vos galets chez vous » : /vos-galets (anglais : /en/your-pebbles), si la rubrique est activée dans le back-office
export default function CustomerPhotos() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = useQuery(() => api.customerPhotos.list({ page, perPage: 24 }), [page]); // GET /api/customer-photos
  const enabled = query.data?.enabled !== false;
  const photos = query.data?.data ?? [];
  const meta = query.data?.meta;
  useSeo({ title: t('photos.seoTitle'), description: t('photos.seoDesc'), path: '/vos-galets', noindex: !enabled || page > 1 });

  return (
    <section className="section">
      <div className="container">
        <h1>{t('photos.title')}</h1>
        <p className="lead">{t('photos.intro')}</p>
        {query.loading && !query.data && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('photos.loadError')}</p>}
        {query.data && !enabled && <p className="notice">{t('photos.disabled')}</p>}
        {query.data && enabled && (
          <>
            <Share />
            {photos.length === 0 ? <p className="notice">{t('photos.none')}</p> : <PhotoGallery photos={photos} />}
            {meta && meta.pageCount > 1 && (
              <div className="post-pager">
                {page > 1 && <Button variant="ghost" onClick={() => setParams(page > 2 ? { page: page - 1 } : {})}>{t('photos.newer')}</Button>}
                {page < meta.pageCount && <Button variant="ghost" onClick={() => setParams({ page: page + 1 })}>{t('photos.older')}</Button>}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

// Partager une photo : réservé aux clients connectés ayant passé commande
function Share() {
  const { t, l } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const mine = useQuery(() => (user ? api.customerPhotos.mine() : Promise.resolve(null)), [user?.id]); // GET /api/customer-photos/mine
  const [form, setForm] = useState({ photo: null, caption: '', productId: '', consent: false });
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (!user) {
    return (
      <div className="photo-share">
        <p>{t('photos.shareLogin')}</p>
        <Button to={`${l('/connexion')}?retour=/vos-galets`}>{t('photos.loginCta')}</Button>
      </div>
    );
  }
  if (!mine.data) return null;
  if (!mine.data.eligible) return <div className="photo-share"><p>{t('photos.notEligible')}</p><Link to={l('/produits')}>{t('photos.toShop')}</Link></div>;

  const pick = (e) => {
    const file = e.target.files?.[0] ?? null;
    setForm((f) => ({ ...f, photo: file }));
    setPreview(file ? URL.createObjectURL(file) : null);
    setErrors((x) => ({ ...x, photo: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!form.photo) err.photo = t('photos.errPhoto');
    if (!form.consent) err.consent = t('photos.errConsent');
    setErrors(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      await api.customerPhotos.send(form); // POST /api/customer-photos (multipart)
      setSent(true);
      setOpen(false);
      setForm({ photo: null, caption: '', productId: '', consent: false });
      setPreview(null);
      mine.reload();
    } catch (error) {
      const v = fieldErrors(error);
      setErrors(Object.keys(v).length ? v : { form: error.message });
    }
    setBusy(false);
  };

  return (
    <div className="photo-share">
      {sent && <p className="notice notice--success" role="status">{t('photos.sent')}</p>}
      {!open ? (
        <>
          <p>{t('photos.shareIntro')}</p>
          <Button onClick={() => { setOpen(true); setSent(false); }}>{t('photos.shareCta')}</Button>
        </>
      ) : (
        <form className="photo-share__form" onSubmit={submit} noValidate>
          <label className="photo-share__file">
            <span>{t('photos.file')}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
            {preview && <img src={preview} alt="" className="photo-share__preview" />}
            {errors.photo && <span className="field__error" role="alert">{errors.photo}</span>}
          </label>
          <label>
            <span>{t('photos.product')}</span>
            <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">{t('photos.productNone')}</option>
              {mine.data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {errors.productId && <span className="field__error" role="alert">{errors.productId}</span>}
          </label>
          <label>
            <span>{t('photos.caption')}</span>
            <textarea rows={2} maxLength={300} value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} placeholder={t('photos.captionPh')} />
            {errors.caption && <span className="field__error" role="alert">{errors.caption}</span>}
          </label>
          <label className="check">
            <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            <span>{t('photos.consent')}</span>
          </label>
          {errors.consent && <span className="field__error" role="alert">{errors.consent}</span>}
          {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
          <div className="photo-share__actions">
            <Button type="submit" loading={busy}>{t('photos.send')}</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('photos.cancel')}</Button>
          </div>
        </form>
      )}
      {mine.data.data.length > 0 && (
        <details className="photo-share__mine">
          <summary>{t('photos.mine', { n: mine.data.data.length })}</summary>
          <MyPhotos photos={mine.data.data} onChanged={mine.reload} />
        </details>
      )}
    </div>
  );
}
