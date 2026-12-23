import { useI18n } from '../i18n/I18nProvider.jsx';
import { cover } from '../store/store.js';

const COIN_CM = 2.575; // diamètre d'une pièce de 2 €

// « Taille réelle » : le galet (sa photo, dans une forme de galet) dessiné à l'échelle à côté d'une pièce de 2 €.
// Affiché seulement si la largeur et la hauteur sont renseignées sur la fiche.
export default function RealSize({ product }) {
  const { t, lang } = useI18n();
  const w = Number(product.widthCm);
  const h = Number(product.heightCm);
  if (!(w > 0 && h > 0)) return null;
  const scale = Math.min(200 / Math.max(w, h), 34); // px par cm : le plus grand côté tient dans 200 px, la pièce reste lisible
  const pw = w * scale;
  const ph = h * scale;
  const coin = COIN_CM * scale;
  const gap = 28;
  const H = Math.max(ph, coin) + 24;
  const W = pw + gap + coin + 16;
  const img = cover(product).src;
  const n = (v) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 });
  const id = `rs-${product.id}`;
  return (
    <figure className="real-size">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={t('realSize.alt', { w: n(w), h: n(h) })}>
        <defs>
          <clipPath id={id}><ellipse cx={8 + pw / 2} cy={H - 12 - ph / 2} rx={pw / 2} ry={ph / 2} /></clipPath>
          <radialGradient id={`${id}-coin`} cx="35%" cy="30%"><stop offset="0" stopColor="#f6e7a8" /><stop offset=".6" stopColor="#d7b55a" /><stop offset="1" stopColor="#a8873a" /></radialGradient>
        </defs>
        <ellipse cx={8 + pw / 2} cy={H - 6} rx={pw / 2.1} ry="4" fill="rgba(0,0,0,.12)" />
        {img ? <image href={img} x="8" y={H - 12 - ph} width={pw} height={ph} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
          : <ellipse cx={8 + pw / 2} cy={H - 12 - ph / 2} rx={pw / 2} ry={ph / 2} fill="#cdbfa6" />}
        <ellipse cx={8 + pw / 2} cy={H - 12 - ph / 2} rx={pw / 2} ry={ph / 2} fill="none" stroke="rgba(0,0,0,.15)" />
        <circle cx={8 + pw + gap + coin / 2} cy={H - 12 - coin / 2} r={coin / 2} fill={`url(#${id}-coin)`} stroke="#8e7230" />
        <circle cx={8 + pw + gap + coin / 2} cy={H - 12 - coin / 2} r={coin / 2 * 0.62} fill="none" stroke="rgba(120,95,35,.6)" />
        <text x={8 + pw + gap + coin / 2} y={H - 12 - coin / 2 + coin * 0.12} textAnchor="middle" fontSize={coin * 0.34} fontWeight="700" fill="#6b5320">2€</text>
      </svg>
      <figcaption>{t('realSize.caption', { w: n(w), h: n(h) })}</figcaption>
    </figure>
  );
}
