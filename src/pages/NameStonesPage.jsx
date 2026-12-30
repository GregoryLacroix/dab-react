import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BACKGROUNDS, countStones, DECORS, embedLetterFont, FONTS, loadLetterFonts, MAX_LENGTH, MAX_STONES, nameStonesPng, nameStonesSvg, normalizeText, PALETTES } from '../services/nameStones.js';
import useSeo, { SITE_URL } from '../services/seo.js';
import { useContent } from '../store/store.js';
import { api } from '../services/api.js';
import { letterIds } from '../services/custom.js';
import { soldOut } from '../services/stock.js';
import { useCart } from '../context/CartContext.jsx';
import { NotFoundView } from '../components/ui/ErrorPages.jsx';
import FormField from '../components/ui/FormField.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Mon prénom en galets » (/mon-prenom-en-galets, option « nameStones ») : un galet peint par lettre, posé sur le sable,
// le bois ou un fond blanc. Palette et décor au choix ; lien partageable (?t=…&p=…&d=…&f=…), image à télécharger.
// Commande au panier quand des produits « galet lettre » sont cochés (prix d'un galet × nombre de galets), sinon message.
export default function NameStonesPage() {
  const { features } = useContent();
  return features?.nameStones === false ? <NotFoundView /> : <NameStones />;
}

function NameStones() {
  const { t, l, money, loc } = useI18n();
  const navigate = useNavigate();
  const content = useContent();
  const { add } = useCart();
  const ids = letterIds(content);
  const [params, setParams] = useSearchParams();
  useSeo({ title: t('ns.seoTitle'), description: t('ns.seoDesc'), path: '/mon-prenom-en-galets' });

  const [text, setText] = useState(() => normalizeText(params.get('t') ?? ''));
  const [palette, setPalette] = useState(() => (PALETTES[params.get('p')] ? params.get('p') : 'pastel'));
  const [decor, setDecor] = useState(() => (DECORS.includes(params.get('d')) ? params.get('d') : 'dots'));
  const [bg, setBg] = useState(() => (BACKGROUNDS[params.get('f')] ? params.get('f') : 'plage'));
  const [font, setFont] = useState(() => (FONTS[params.get('l')] ? params.get('l') : 'ronde'));
  const [fontsReady, setFontsReady] = useState(0); // redessine l'aperçu quand les polices sont arrivées
  useEffect(() => { loadLetterFonts().then(() => setFontsReady((n) => n + 1)); }, []);
  const [sizes, setSizes] = useState(null); // produits « galet lettre » en vente (une taille chacun, prix au galet)
  const [size, setSize] = useState(null);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ids.length === 0) { setSizes([]); return undefined; }
    let alive = true;
    Promise.all(ids.map((id) => api.products.get(id).catch(() => null))).then((list) => { // GET /api/products/{id}
      if (!alive) return;
      const ok = list.filter((p) => p && p.published !== false && !soldOut(p)).map(loc);
      setSizes(ok);
      const wanted = Number(params.get('taille'));
      setSize((ok.find((p) => p.id === wanted) ?? ok[0])?.id ?? null);
    });
    return () => { alive = false; };
  }, [ids.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const clean = text.trim();
  const count = countStones(clean);
  const shown = clean || t('ns.sample');
  const tooLong = count > MAX_STONES;
  const svg = useMemo(() => nameStonesSvg(shown, { palette, decor, bg, font, label: t('ns.alt', { text: shown }) }), [shown, palette, decor, bg, font, t, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // l'adresse suit les choix : le lien copié redonne exactement ces galets
  const query = new URLSearchParams({ ...(clean ? { t: clean } : {}), p: palette, d: decor, l: font, f: bg }).toString();
  const update = (patch) => {
    const v = { t: clean, p: palette, d: decor, l: font, f: bg, ...patch };
    setParams(new URLSearchParams(Object.fromEntries(Object.entries(v).filter(([, x]) => x))), { replace: true });
  };
  const link = `${SITE_URL}${l('/mon-prenom-en-galets')}?${query}`;

  const download = async () => {
    const blob = await nameStonesPng(await embedLetterFont(nameStonesSvg(shown, { palette, decor, bg, font }), font));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `prenom-en-galets-${shown.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'galets'}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* le lien reste dans la barre d'adresse */ }
  };

  const chosen = sizes?.find((p) => p.id === size) ?? null;
  const total = chosen ? Math.round(chosen.price * Math.max(count, 1) * 100) / 100 : 0;
  const check = () => {
    if (!count) { setError(t('ns.required')); return false; }
    if (tooLong) { setError(t('ns.tooLong', { max: MAX_STONES })); return false; }
    return true;
  };
  const buy = () => {
    if (!check()) return;
    add(chosen, { letters: { text: clean, count, palette, decor, font } }); // le panier s'ouvre
    setAdded(true);
  };
  const ask = () => {
    if (!clean) { setError(t('ns.required')); return; }
    navigate(`${l('/contact')}?sujet=sur-mesure`, { state: { message: t('ns.message', { text: clean, count, palette: `${t(`ns.pal.${palette}`)}, ${t('ns.fontWord')} ${t(`ns.font.${font}`).toLowerCase()}`, link }) } });
  };
  const chip = (on) => `md-chip ${on ? 'is-on' : ''}`;

  return (
    <section className="section">
      <div className="container ns-page">
        <h1>{t('ns.title')}</h1>
        <p className="lead">{t('ns.lead')}</p>

        <div className="ns-preview" dangerouslySetInnerHTML={{ __html: svg }} />

        <form className="ns-form" onSubmit={(e) => { e.preventDefault(); if (chosen) buy(); else ask(); }}>
          <div className="ns-field">
            <FormField label={t('ns.text')} value={text} maxLength={MAX_LENGTH} autoComplete="off" placeholder={t('ns.textPh')} error={error}
              hint={count ? t('ns.count', { count, max: MAX_STONES }) : t('ns.textHint')}
              onChange={(e) => { const v = normalizeText(e.target.value); setText(v); setError(''); setAdded(false); update({ t: v.trim() }); }} />
          </div>
          <fieldset className="md-choice">
            <legend>{t('ns.palette')}</legend>
            {Object.entries(PALETTES).map(([k, p]) => (
              <button key={k} type="button" className={chip(palette === k)} aria-pressed={palette === k} onClick={() => { setPalette(k); setAdded(false); update({ p: k }); }}>
                <span className="md-chip__dots" aria-hidden="true">{p.stones.slice(0, 4).map((c, i) => <i key={i} style={{ background: c }} />)}</span>{t(`ns.pal.${k}`)}
              </button>
            ))}
          </fieldset>
          <fieldset className="md-choice">
            <legend>{t('ns.font')}</legend>
            {Object.entries(FONTS).map(([k, f]) => (
              <button key={k} type="button" className={chip(font === k)} aria-pressed={font === k} onClick={() => { setFont(k); setAdded(false); update({ l: k }); }}>
                <span className="ns-font-sample" style={{ fontFamily: `'${f.family}', sans-serif` }} aria-hidden="true">Aa</span>{t(`ns.font.${k}`)}
              </button>
            ))}
          </fieldset>
          <fieldset className="md-choice">
            <legend>{t('ns.decor')}</legend>
            {DECORS.map((k) => (
              <button key={k} type="button" className={chip(decor === k)} aria-pressed={decor === k} onClick={() => { setDecor(k); setAdded(false); update({ d: k }); }}>{t(`ns.decor.${k}`)}</button>
            ))}
          </fieldset>
          <fieldset className="md-choice">
            <legend>{t('ns.bg')}</legend>
            {Object.keys(BACKGROUNDS).map((k) => (
              <button key={k} type="button" className={chip(bg === k)} aria-pressed={bg === k} onClick={() => { setBg(k); update({ f: k }); }}>
                <span className="md-chip__stone" style={{ background: BACKGROUNDS[k] }} aria-hidden="true" />{t(`ns.bg.${k}`)}
              </button>
            ))}
          </fieldset>
          {sizes?.length > 1 && (
            <fieldset className="md-choice">
              <legend>{t('ns.size')}</legend>
              {sizes.map((p) => (
                <button key={p.id} type="button" className={chip(size === p.id)} aria-pressed={size === p.id} onClick={() => { setSize(p.id); setAdded(false); }}>
                  {p.name}{p.widthCm ? ` · ${p.widthCm} cm` : ''} · {t('ns.perStone', { price: money(p.price) })}
                </button>
              ))}
            </fieldset>
          )}

          <div className="ns-buy">
            {chosen ? (
              <>
                <p className="ns-total">{count ? t('ns.total', { count, price: money(chosen.price), total: money(total) }) : t('ns.priceEach', { price: money(chosen.price) })}</p>
                <button type="submit" className="btn btn--primary" disabled={tooLong}>{count ? t('ns.buy', { total: money(total) }) : t('ns.buyEmpty')}</button>
                {added && <p className="md-added" role="status">{t('ns.added')}</p>}
                <button type="button" className="link-btn md-ask" onClick={ask}>{t('ns.ask')}</button>
              </>
            ) : (
              <button type="submit" className="btn btn--primary" disabled={sizes === null && ids.length > 0}>{t('ns.order')}</button>
            )}
            <div className="md-actions">
              <button type="button" className="btn btn--ghost" onClick={download}>{t('ns.download')}</button>
              <button type="button" className="btn btn--ghost" onClick={copy}>{copied ? t('ns.copied') : t('ns.copy')}</button>
            </div>
          </div>
          <p className="note">{t('ns.note')}</p>
        </form>

        <section className="md-how" aria-labelledby="ns-how-title">
          <h2 id="ns-how-title">{t('ns.howTitle')}</h2>
          <ol className="travel-rules">
            <li><span aria-hidden="true">✍️</span><strong>{t('ns.how1')}</strong>{t('ns.how1Text')}</li>
            <li><span aria-hidden="true">🎨</span><strong>{t('ns.how2')}</strong>{t('ns.how2Text')}</li>
            <li><span aria-hidden="true">🖌️</span><strong>{t('ns.how3')}</strong>{chosen ? t('ns.how3Buy') : t('ns.how3Text')}</li>
            <li><span aria-hidden="true">🎁</span><strong>{t('ns.how4')}</strong>{t('ns.how4Text')}</li>
          </ol>
        </section>
      </div>
    </section>
  );
}
