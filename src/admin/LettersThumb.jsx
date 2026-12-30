import { useEffect, useMemo, useState } from 'react';
import { loadLetterFonts, nameStonesSvg } from '../services/nameStones.js';

// Aperçu d'une ligne « Mon prénom en galets » (commandes, tableau de production), recalculé à l'identique, avec le lien vers sa page
export const lettersLink = (g) => `/mon-prenom-en-galets?${new URLSearchParams({ t: g.text, p: g.palette, d: g.decor, l: g.font ?? 'ronde', f: 'blanc' })}`;

export default function LettersThumb({ letters, size = 'w-40' }) {
  const [ready, setReady] = useState(0);
  useEffect(() => { loadLetterFonts().then(() => setReady((n) => n + 1)); }, []);
  const svg = useMemo(() => nameStonesSvg(letters.text, { palette: letters.palette, decor: letters.decor, font: letters.font ?? 'ronde', bg: 'blanc', label: `« ${letters.text} » en galets` }), [letters, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <a href={lettersLink(letters)} target="_blank" rel="noopener" className={`mt-1 block ${size} shrink-0`} title="Ouvrir le modèle en grand">
      <span className="block overflow-hidden rounded border border-sand-200 bg-white [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="block text-xs underline">Voir le modèle ↗</span>
    </a>
  );
}
