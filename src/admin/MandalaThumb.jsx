import { useMemo } from 'react';
import { mandalaSpec, mandalaSvg } from '../services/mandala.js';

// Aperçu du mandala d'une ligne de commande (« Mon mandala unique »), recalculé à l'identique, avec le lien vers sa page
export const mandalaLink = (m) => `/mon-mandala?${new URLSearchParams({ n: m.name, ...(m.date ? { d: m.date } : {}), p: m.palette, g: m.stone })}`;

export default function MandalaThumb({ mandala, size = 'w-28' }) {
  const svg = useMemo(() => mandalaSvg(mandalaSpec(mandala.name, mandala.date ?? ''), { palette: mandala.palette, stone: mandala.stone, label: `Mandala de ${mandala.name}` }), [mandala]);
  return (
    <a href={mandalaLink(mandala)} target="_blank" rel="noopener" className={`mt-1 block ${size} shrink-0`} title="Ouvrir le mandala en grand">
      <span className="block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="block text-xs underline">Voir le mandala ↗</span>
    </a>
  );
}
