import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import Button from '../components/ui/Button.jsx';
import TravelMap from '../components/TravelMap.jsx';
import NotFound from './NotFound.jsx';
import { api, fieldErrors } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { travelerName } from './Travelers.jsx';

// Page d'un galet voyageur (lien du QR code) : /galet-voyageur/{code} — histoire, carte, carnet de voyage, « Je l'ai trouvé »
export default function Traveler() {
  const { code } = useParams();
  const { t, l, lang, date } = useI18n();
  const query = useQuery(() => api.travelers.get(code), [code]); // GET /api/travelers/{code}
  const p = query.data;
  useSeo(p ? { title: t('travel.pebbleTitle', { name: travelerName(p, lang) }), description: t('travel.pebbleDesc', { name: travelerName(p, lang), n: p.sightingsCount, km: p.km }), path: `/galet-voyageur/${p.code}`, image: p.image ?? undefined }
    : { title: t('travel.title'), path: `/galet-voyageur/${code}`, noindex: true });

  if (query.error?.status === 404) return <NotFound />;
  if (!p) return query.error ? <section className="section container"><p className="notice notice--error" role="alert">{t('travel.loadError')}</p></section> : <PageLoader />;

  const story = (lang === 'en' && p.storyEn) || p.story;
  const points = [...(p.start.lat != null ? [{ lat: p.start.lat, lng: p.start.lng, label: `${t('travel.start')} : ${p.start.place}` }] : []),
    ...p.sightings.filter((s) => s.lat != null).map((s) => ({ lat: s.lat, lng: s.lng, label: `${s.city} · ${s.name}` }))];

  return (
    <section className="section">
      <div className="container traveler">
        <p className="post__back"><Link to={l('/galets-voyageurs')}>← {t('travel.all')}</Link></p>
        <div className="traveler__head">
          {p.image && <img className="traveler__img" src={p.image} alt={travelerName(p, lang)} />}
          <div>
            <p className="traveler__code">{t('travel.code')} {p.code}</p>
            <h1>{travelerName(p, lang)}</h1>
            <p className="travel-stats">{t('travel.cardStats', { n: p.sightingsCount, km: p.km })}</p>
            {story && <p className="traveler__story">{story}</p>}
          </div>
        </div>

        <Found code={p.code} onDone={query.reload} />

        <h2>{t('travel.journey')}</h2>
        {p.nextStop && <p className="travel-next">🧭 <strong>{t('travel.nextTitle')}</strong> {p.nextStop.place}</p>}
        <TravelMap journeys={[{ id: p.id, name: travelerName(p, lang), points, ...(p.nextStop?.lat != null ? { next: { lat: p.nextStop.lat, lng: p.nextStop.lng, label: t('travel.nextLabel', { place: p.nextStop.place }) } } : {}) }]} />
        <ol className="travel-log">
          <li className="travel-log__item travel-log__item--start">
            <span className="travel-log__date">{date(p.start.date)}</span>
            <strong>{t('travel.departure', { place: p.start.place })}</strong>
          </li>
          {p.sightings.map((s) => (
            <li key={s.id} className="travel-log__item">
              <span className="travel-log__date">{date(s.date)}</span>
              <strong>{t('travel.foundBy', { name: s.name, city: s.city })}</strong>
              {s.message && <p>« {s.message} »</p>}
              {s.nextPlace && <p className="travel-log__next">🧭 {t('travel.nextFrom', { place: s.nextPlace })}</p>}
              {s.photo && <img src={s.photo} alt={t('travel.photoAlt', { city: s.city })} loading="lazy" />}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// « J'ai trouvé ce galet ! » : prénom, lieu, position du téléphone (facultative, arrondie), petit mot, photo (après validation)
function Found({ code, onDone }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', city: '', nextPlace: '', message: '', lat: null, lng: null, photo: null, consent: false, website: '' });
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const locate = () => {
    if (!navigator.geolocation) { setErrors((x) => ({ ...x, lat: t('travel.noGeo') })); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setForm((f) => ({ ...f, lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) })); setErrors((x) => ({ ...x, lat: undefined })); setLocating(false); },
      () => { setErrors((x) => ({ ...x, lat: t('travel.geoDenied') })); setLocating(false); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const res = await api.travelers.found(code, { ...form, consent: form.photo ? (form.consent ? '1' : '0') : '' }); // POST /api/travelers/{code}/sightings
      setSent(res);
      setOpen(false);
      onDone();
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.keys(v).length ? v : { form: err.message });
    }
    setBusy(false);
  };

  if (sent) {
    return (
      <div className="traveler__found traveler__found--done" role="status">
        <p><strong>{t('travel.thanks')}</strong></p>
        <p>{t('travel.rehide')}</p>
        {sent.photoPending && <p className="note">{t('travel.photoPending')}</p>}
      </div>
    );
  }
  return (
    <div className="traveler__found">
      {!open ? (
        <>
          <p><strong>{t('travel.foundQ')}</strong> {t('travel.foundInvite')}</p>
          <Button onClick={() => setOpen(true)}>{t('travel.foundCta')}</Button>
        </>
      ) : (
        <form className="photo-share__form" onSubmit={submit} noValidate>
          <label><span>{t('travel.fName')}</span><input value={form.name} onChange={set('name')} maxLength={40} autoComplete="given-name" />
            {errors.name && <span className="field__error" role="alert">{errors.name}</span>}</label>
          <label><span>{t('travel.fCity')}</span><input value={form.city} onChange={set('city')} maxLength={120} placeholder={t('travel.fCityPh')} />
            {errors.city && <span className="field__error" role="alert">{errors.city}</span>}</label>
          <div className="traveler__geo">
            <Button variant="ghost" onClick={locate} loading={locating}>{form.lat ? t('travel.geoOk') : t('travel.geo')}</Button>
            <small>{t('travel.geoHint')}</small>
            {errors.lat && <span className="field__error" role="alert">{errors.lat}</span>}
          </div>
          <label><span>{t('travel.fNext')}</span><input value={form.nextPlace} onChange={set('nextPlace')} maxLength={120} placeholder={t('travel.fNextPh')} />
            <small>{t('travel.fNextHint')}</small>
            {errors.nextPlace && <span className="field__error" role="alert">{errors.nextPlace}</span>}</label>
          <label><span>{t('travel.fMessage')}</span><textarea rows={3} value={form.message} onChange={set('message')} maxLength={500} placeholder={t('travel.fMessagePh')} />
            {errors.message && <span className="field__error" role="alert">{errors.message}</span>}</label>
          <label><span>{t('travel.fPhoto')}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setForm((f) => ({ ...f, photo: e.target.files?.[0] ?? null }))} />
            {errors.photo && <span className="field__error" role="alert">{errors.photo}</span>}</label>
          {form.photo && (
            <label className="check"><input type="checkbox" checked={form.consent} onChange={set('consent')} /><span>{t('travel.fConsent')}</span></label>
          )}
          {errors.consent && <span className="field__error" role="alert">{errors.consent}</span>}
          {/* Piège à robots : champ invisible pour les humains */}
          <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
          {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
          <div className="photo-share__actions">
            <Button type="submit" loading={busy}>{t('travel.fSend')}</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('photos.cancel')}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
