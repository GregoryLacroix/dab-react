import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { mandalaPng, mandalaSpec, mandalaSvg, normalizeName, PALETTES, STONES } from '../services/mandala.js';
import useSeo, { SITE_URL } from '../services/seo.js';
import { useContent } from '../store/store.js';
import { api } from '../services/api.js';
import { mandalaIds } from '../services/custom.js';
import { soldOut } from '../services/stock.js';
import { useCart } from '../context/CartContext.jsx';
import { NotFoundView } from '../components/ui/ErrorPages.jsx';
import FormField from '../components/ui/FormField.jsx';
import { saveBlob, tint, wallpaperPng } from '../services/wallpaper.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Mon mandala unique » (/mon-mandala, option « mandala ») : un prénom (et une date facultative) donne toujours le même
// mandala de points sur un galet. Palette et couleur du galet au choix ; lien partageable (?n=…&d=…&p=…&g=…), image à
// télécharger, et « Je veux ce galet » qui prépare un message sur mesure avec le lien du mandala.
export default function MandalaPage() {
  const { features } = useContent();
  return features?.mandala === false ? <NotFoundView /> : <Mandala />;
}

function Mandala() {
  const { t, l, lang, money, loc } = useI18n();
  const navigate = useNavigate();
  const content = useContent();
  const { add } = useCart();
  const ids = mandalaIds(content);
  const [sizes, setSizes] = useState(null); // produits « galet mandala » en vente (une taille chacun)
  const [size, setSize] = useState(null);
  const [nameError, setNameError] = useState('');
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (ids.length === 0) { setSizes([]); return undefined; }
    let alive = true;
    Promise.all(ids.map((id) => api.products.get(id).catch(() => null))).then((list) => { // GET /api/products/{id}
      if (!alive) return;
      const ok = list.filter((p) => p && p.published !== false && !soldOut(p)).map(loc);
      setSizes(ok);
      const wanted = Number(new URLSearchParams(window.location.search).get('taille'));
      setSize((ok.find((p) => p.id === wanted) ?? ok[0])?.id ?? null);
    });
    return () => { alive = false; };
  }, [ids.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [params, setParams] = useSearchParams();
  useSeo({ title: t('md.seoTitle'), description: t('md.seoDesc'), path: '/mon-mandala' });
  const [name, setName] = useState(() => normalizeName(params.get('n') ?? ''));
  const [date, setDate] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(params.get('d') ?? '') ? params.get('d') : ''));
  const [palette, setPalette] = useState(() => (PALETTES[params.get('p')] ? params.get('p') : 'pastel'));
  const [stone, setStone] = useState(() => (STONES[params.get('g')] ? params.get('g') : 'lagon'));
  const [copied, setCopied] = useState(false);
  const shown = normalizeName(name) || t('md.sample');
  const spec = useMemo(() => mandalaSpec(shown, date), [shown, date]);
  const svg = useMemo(() => mandalaSvg(spec, { palette, stone, label: t('md.alt', { name: shown }) }), [spec, palette, stone, shown, t]);

  // l'adresse suit les choix : le lien copié redonne exactement ce mandala
  const query = new URLSearchParams({ ...(normalizeName(name) ? { n: normalizeName(name) } : {}), ...(date ? { d: date } : {}), p: palette, g: stone }).toString();
  const sync = (next) => setParams(new URLSearchParams(next), { replace: true });
  const update = (patch) => {
    const v = { n: normalizeName(name), d: date, p: palette, g: stone, ...patch };
    sync(Object.fromEntries(Object.entries(v).filter(([, x]) => x)));
  };
  const link = `${SITE_URL}${l('/mon-mandala')}?${query}`;

  const download = async () => {
    const blob = await mandalaPng(svg);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mandala-${(normalizeName(name) || 'galet').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  // fond d'écran de téléphone : le galet mandala sur un fond de la teinte du galet, avec le prénom (et la date)
  const [walling, setWalling] = useState(false);
  const wallpaper = async () => {
    setWalling(true);
    try {
      const rock = STONES[stone];
      const blob = await wallpaperPng({
        svg, ratio: 520 / 400, top: tint(rock, 0.88), bottom: tint(rock, 0.7), dots: PALETTES[palette], ink: rock,
        title: shown, subtitle: date ? new Date(`${date}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '',
      });
      saveBlob(blob, `fond-ecran-mandala-${shown.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
    } finally { setWalling(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* le lien reste dans la barre d'adresse */ }
  };
  const chosen = sizes?.find((p) => p.id === size) ?? null;
  const buy = () => {
    if (!normalizeName(name)) { setNameError(t('md.nameRequired')); return; }
    add(chosen, { mandala: { name: normalizeName(name), date: date || null, palette, stone } }); // le panier s'ouvre
    setAdded(true);
  };
  const order = () => {
    const message = t('md.message', { name: shown, date: date ? new Date(`${date}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR') : '—', palette: t(`md.pal.${palette}`), stone: t(`md.stone.${stone}`), link });
    navigate(`${l('/contact')}?sujet=sur-mesure`, { state: { message } });
  };

  const chip = (active) => `md-chip ${active ? 'is-on' : ''}`;
  return (
    <section className="section">
      <div className="container md-page">
        <h1>{t('md.title')}</h1>
        <p className="lead">{t('md.lead')}</p>
        <div className="md-layout">
          <div className="md-preview">
            <div dangerouslySetInnerHTML={{ __html: svg }} />
            {/* Sens du mandala affiché : il change avec le prénom, la date et les couleurs */}
            <section className="md-meaning" aria-labelledby="md-meaning-title" aria-live="polite">
              <h2 id="md-meaning-title">{t('md.meaningTitle', { name: shown })}</h2>
              <ul>
                <li><strong>{t('md.branches', { count: spec.sym })}</strong> {t(`md.sym.${spec.sym}`)}</li>
                <li><strong>{t('md.rings', { count: spec.rings.length })}</strong> {t('md.ringsText')}</li>
                <li><strong>{t('md.palLabel', { name: t(`md.pal.${palette}`) })}</strong> {t(`md.palMeaning.${palette}`)}</li>
                <li><strong>{t('md.centerLabel')}</strong> {date ? t('md.centerDate') : t('md.centerText')}</li>
              </ul>
              <p className="md-meaning__note">{t('md.meaningNote')}</p>
            </section>
          </div>
          <form className="md-form" onSubmit={(e) => { e.preventDefault(); if (chosen) buy(); else order(); }}>
            <FormField label={t('md.name')} value={name} maxLength={30} autoComplete="off" placeholder={t('md.namePh')} error={nameError}
              onChange={(e) => { setName(e.target.value); setNameError(''); setAdded(false); update({ n: normalizeName(e.target.value) }); }} />
            <FormField label={t('md.date')} type="date" value={date} hint={t('md.dateHint')}
              onChange={(e) => { setDate(e.target.value); update({ d: e.target.value }); }} />
            <fieldset className="md-choice">
              <legend>{t('md.palette')}</legend>
              {Object.entries(PALETTES).map(([k, cols]) => (
                <button key={k} type="button" className={chip(palette === k)} aria-pressed={palette === k} onClick={() => { setPalette(k); update({ p: k }); }}>
                  <span className="md-chip__dots" aria-hidden="true">{cols.slice(0, 5).map((c) => <i key={c} style={{ background: c }} />)}</span>{t(`md.pal.${k}`)}
                </button>
              ))}
            </fieldset>
            <fieldset className="md-choice">
              <legend>{t('md.stoneLabel')}</legend>
              {Object.entries(STONES).map(([k, c]) => (
                <button key={k} type="button" className={chip(stone === k)} aria-pressed={stone === k} onClick={() => { setStone(k); update({ g: k }); }}>
                  <span className="md-chip__stone" style={{ background: c }} aria-hidden="true" />{t(`md.stone.${k}`)}
                </button>
              ))}
            </fieldset>
            {sizes?.length > 1 && (
              <fieldset className="md-choice">
                <legend>{t('md.size')}</legend>
                {sizes.map((p) => (
                  <button key={p.id} type="button" className={chip(size === p.id)} aria-pressed={size === p.id} onClick={() => { setSize(p.id); setAdded(false); }}>
                    {p.name}{p.widthCm ? ` · ${p.widthCm} cm` : ''} · {money(p.price)}
                  </button>
                ))}
              </fieldset>
            )}
            {chosen ? (
              <>
                <button type="submit" className="btn btn--primary">{t('md.buy', { price: money(chosen.price) })}</button>
                {added && <p className="md-added" role="status">{t('md.added')}</p>}
                <button type="button" className="link-btn md-ask" onClick={order}>{t('md.ask')}</button>
              </>
            ) : (
              <button type="submit" className="btn btn--primary" disabled={sizes === null && ids.length > 0}>{t('md.order')}</button>
            )}
            <div className="md-actions">
              <button type="button" className="btn btn--ghost" onClick={download}>{t('md.download')}</button>
              <button type="button" className="btn btn--ghost" onClick={wallpaper} disabled={walling}>📱 {t('wall.button')}</button>
              <button type="button" className="btn btn--ghost" onClick={copy}>{copied ? t('md.copied') : t('md.copy')}</button>
            </div>
            <p className="note">{t('md.note')}</p>
          </form>
        </div>

        <section className="md-what" aria-labelledby="md-what-title">
          <h2 id="md-what-title">{t('md.whatTitle')}</h2>
          <p>{t('md.what1')}</p>
          <p>{t('md.what2')}</p>
          <p>{t('md.what3')}</p>
        </section>

        <section className="md-how" aria-labelledby="md-how-title">
          <h2 id="md-how-title">{t('md.howTitle')}</h2>
          <ol className="travel-rules">
            <li><span aria-hidden="true">✍️</span><strong>{t('md.how1')}</strong>{t('md.how1Text')}</li>
            <li><span aria-hidden="true">🌀</span><strong>{t('md.how2')}</strong>{t('md.how2Text')}</li>
            <li><span aria-hidden="true">🎨</span><strong>{t('md.how3')}</strong>{t('md.how3Text')}</li>
            <li><span aria-hidden="true">🖌️</span><strong>{t('md.how4')}</strong>{chosen ? t('md.how4Buy') : t('md.how4Text')}</li>
          </ol>
          <div className="md-unique">
            <h3>{t('md.uniqueTitle')}</h3>
            <p>{t('md.unique1')}</p>
            <p>{t('md.unique2')}</p>
          </div>
        </section>
      </div>
    </section>
  );
}
