import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ui/ProductCard.jsx';
import ProductImage from '../components/ui/ProductImage.jsx';
import { api } from '../services/api.js';
import { analysePhoto, matchProducts } from '../services/roomColors.js';
import useSeo from '../services/seo.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// « Assortir à mon intérieur » (/assortir, option « colorMatch ») : le visiteur choisit une photo de sa pièce ; ses couleurs
// dominantes sont lues dans le navigateur (la photo n'est jamais envoyée), puis les galets en stock « dans ses tons » et
// « pour une touche de couleur » s'affichent. « Le voir chez moi » pose un galet sur la photo (glisser, taille).
const MAX_BYTES = 30 * 1024 * 1024;

export default function ColorMatch() {
  const { t, l } = useI18n();
  const enabled = useContent().features?.colorMatch !== false;
  useSeo({ title: t('cm.seoTitle'), description: t('cm.seoDesc'), path: '/assortir', noindex: !enabled });
  const input = useRef(null);
  const stage = useRef(null);
  const [photo, setPhoto] = useState(null);       // URL locale de la photo
  const [colors, setColors] = useState(null);     // couleurs dominantes
  const [off, setOff] = useState([]);             // couleurs ignorées par le visiteur (index)
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(null);     // galet posé sur la photo : { product, x, y, size }
  const drag = useRef(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) return setError(t('cm.errType'));
    if (file.size > MAX_BYTES) return setError(t('cm.errSize'));
    setError(''); setBusy(true); setPlaced(null); setOff([]);
    try {
      const [found, list] = await Promise.all([
        analysePhoto(file),
        products ? Promise.resolve(products) : api.products.list({ available: 1, perPage: 100 }).then((r) => r.data ?? []), // galets en stock
      ]);
      setProducts(list);
      setColors(found);
      setPhoto((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(file); });
      if (found.length === 0) setError(t('cm.errRead'));
    } catch {
      setError(t('cm.errRead'));
    }
    setBusy(false);
  };

  const kept = useMemo(() => (colors ?? []).filter((_, i) => !off.includes(i)), [colors, off]);
  const result = useMemo(() => (colors && products ? matchProducts(kept, products) : null), [kept, colors, products]);
  const noColorData = products && products.every((p) => !p.colors?.length);

  const showAtHome = (product) => {
    setPlaced({ product, x: 0.5, y: 0.62, size: 0.18 });
    stage.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const startDrag = (e) => {
    if (!placed || !stage.current) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
    drag.current = { rect: stage.current.getBoundingClientRect() };
  };
  const moveDrag = (e) => {
    if (!drag.current) return;
    const { rect } = drag.current;
    setPlaced((p) => ({ ...p, x: Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width)), y: Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height)) }));
  };
  const endDrag = () => { drag.current = null; };
  const nudge = (e) => { // clavier : flèches pour déplacer, + / - pour la taille
    const step = e.shiftKey ? 0.05 : 0.01;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) { e.preventDefault(); setPlaced((p) => ({ ...p, x: Math.min(0.98, Math.max(0.02, p.x + moves[e.key][0])), y: Math.min(0.98, Math.max(0.02, p.y + moves[e.key][1])) })); }
    if (e.key === '+' || e.key === '-') { e.preventDefault(); setPlaced((p) => ({ ...p, size: Math.min(0.6, Math.max(0.05, p.size + (e.key === '+' ? 0.02 : -0.02))) })); }
  };

  if (!enabled) {
    return <section className="section"><div className="container"><h1>{t('cm.title')}</h1><p className="notice">{t('cm.disabled')}</p></div></section>;
  }

  const grid = (list, withButton = true) => (
    <div className="product-grid cm-grid">
      {list.map((p) => (
        <div key={p.id} className="cm-item">
          <ProductCard product={p} />
          {withButton && photo && <button type="button" className="btn btn--ghost cm-try" onClick={() => showAtHome(p)}>{t('cm.tryIt')}</button>}
        </div>
      ))}
    </div>
  );
  const famNames = (list) => list.map((f) => t(`color.${f}`).toLowerCase()).join(', ');

  return (
    <section className="section">
      <div className="container cm-page">
        <h1>{t('cm.title')}</h1>
        <p className="lead">{t('cm.lead')}</p>
        <p className="note">🔒 {t('cm.privacy')}</p>

        <div className="cm-pick">
          <button type="button" className="btn btn--primary" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? t('cm.reading') : photo ? t('cm.another') : t('cm.choose')}
          </button>
          <input ref={input} type="file" accept="image/*" hidden onChange={choose} />
          {!photo && <p className="note">{t('cm.tip')}</p>}
        </div>
        {error && <p className="notice notice--error" role="alert">{error}</p>}

        {photo && colors?.length > 0 && (
          <div className="cm-layout">
            <div className="cm-stage-wrap">
              <div ref={stage} className={`cm-stage ${placed ? 'has-pebble' : ''}`}>
                <img src={photo} alt={t('cm.photoAlt')} />
                {placed && (
                  <button type="button" className="cm-pebble" style={{ left: `${placed.x * 100}%`, top: `${placed.y * 100}%`, width: `${placed.size * 100}%` }}
                    onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onKeyDown={nudge}
                    aria-label={t('cm.pebbleLabel', { name: placed.product.name })}>
                    <ProductImage src={placed.product.images?.[0]?.src} label="" sizes="240px" />
                  </button>
                )}
              </div>
              {placed && (
                <div className="cm-controls">
                  <label>{t('cm.size')}
                    <input type="range" min="0.05" max="0.6" step="0.01" value={placed.size} onChange={(e) => setPlaced((p) => ({ ...p, size: Number(e.target.value) }))} />
                  </label>
                  <span className="note">{t('cm.dragHint')}</span>
                  <Link to={l(`/produits/${placed.product.id}`)} className="cm-controls__link">{placed.product.name} →</Link>
                  <button type="button" className="link-btn" onClick={() => setPlaced(null)}>{t('cm.remove')}</button>
                </div>
              )}
            </div>

            <div className="cm-palette">
              <h2>{t('cm.paletteTitle')}</h2>
              <p className="note">{t('cm.paletteHint')}</p>
              <ul>
                {colors.map((c, i) => {
                  const ignored = off.includes(i);
                  return (
                    <li key={c.hex}>
                      <button type="button" className={`cm-swatch ${ignored ? 'is-off' : ''}`} aria-pressed={!ignored}
                        onClick={() => setOff((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))}>
                        <span className="cm-swatch__dot" style={{ background: c.hex }} aria-hidden="true" />
                        <span className="cm-swatch__name">{c.family === 'neutre' ? t('cm.neutral') : t(`color.${c.family}`)}</span>
                        <span className="cm-swatch__share">{Math.round(c.share * 100)} %</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {result && (
          noColorData ? <p className="notice">{t('cm.noData')}</p> : (
            <>
              <h2 className="cm-h">{result.neutral ? t('cm.tonesNeutral') : t('cm.tones')}</h2>
              {result.tones.length ? grid(result.tones) : <p className="note">{t('cm.noneTones')}</p>}
              <h2 className="cm-h">{t('cm.accents')}</h2>
              <p className="note">{result.neutral ? t('cm.accentsNeutral') : t('cm.accentsHint', { colors: famNames(result.accentFamilies.slice(0, 3)) })}</p>
              {result.accents.length ? grid(result.accents) : <p className="note">{t('cm.noneAccents')}</p>}
              <p className="cm-more"><Link to={l('/produits')}>{t('cm.allShop')} →</Link></p>
            </>
          )
        )}
      </div>
    </section>
  );
}
