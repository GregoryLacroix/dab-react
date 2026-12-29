// Coloriage mandala : génère des mandalas « à colorier » faits de zones fermées (chaque zone se remplit d'un clic).
// Un motif = une graine + un niveau : il est toujours dessiné à l'identique (motifs proposés, lien partageable).
// Chaque zone porte un groupe (`g`) : en mode symétrie, un clic colorie toutes les zones du même groupe (tout l'anneau).

export const SIZE = 1000;
const C = SIZE / 2;
const R = 470; // rayon du mandala (le reste du carré est le « fond », coloriable aussi)

// Motifs proposés (graines choisies pour leur rendu harmonieux)
export const PRESETS = [
  { id: 'fleur', seed: 12, level: 'easy' },
  { id: 'soleil', seed: 4, level: 'easy' },
  { id: 'etoile', seed: 26, level: 'easy' },
  { id: 'lotus', seed: 3, level: 'detailed' },
  { id: 'rosace', seed: 21, level: 'detailed' },
  { id: 'dentelle', seed: 24, level: 'detailed' },
];

// Palette du coloriage : couleurs du site d'abord, puis vives, puis neutres
export const SWATCHES = [
  '#a8dcd1', '#cfe8b8', '#f6d5b8', '#f4a7a7', '#c7c8ec', '#f9e79f',
  '#4fb3a9', '#7cc36e', '#f39c4a', '#e8505b', '#7b6ccf', '#f4c430',
  '#1f6f8b', '#2e7d4f', '#b5562b', '#a3245a', '#4a2c82', '#8a6a3b',
  '#ffffff', '#d9d4cc', '#8c857b', '#3b3a39', '#111111',
];

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (n) => Math.round(n * 10) / 10;
// angle 0 = en haut, sens des aiguilles d'une montre
const P = (r, a) => `${f(C + r * Math.sin(a))} ${f(C - r * Math.cos(a))}`;

const annulus = (r0, r1) => `M ${C - r1} ${C} a ${r1} ${r1} 0 1 0 ${2 * r1} 0 a ${r1} ${r1} 0 1 0 ${-2 * r1} 0 Z`
  + (r0 > 0 ? ` M ${C - r0} ${C} a ${r0} ${r0} 0 1 0 ${2 * r0} 0 a ${r0} ${r0} 0 1 0 ${-2 * r0} 0 Z` : '');
const sector = (r0, r1, a0, a1) => `M ${P(r1, a0)} A ${r1} ${r1} 0 0 1 ${P(r1, a1)} L ${P(r0, a1)} A ${r0} ${r0} 0 0 0 ${P(r0, a0)} Z`;
const petal = (r0, r1, a, w) => {
  const m = r0 + (r1 - r0) * 0.38;
  return `M ${P(r0, a)} C ${P(m, a - w)} ${P(r1, a - w * 0.5)} ${P(r1, a)} C ${P(r1, a + w * 0.5)} ${P(m, a + w)} ${P(r0, a)} Z`;
};
const drop = (r0, r1, a, w) => { // goutte : ronde en bas, pointue vers l'extérieur
  const m = r0 + (r1 - r0) * 0.45;
  return `M ${P(r1, a)} C ${P(m, a - w)} ${P(r0, a - w * 0.95)} ${P(r0, a)} C ${P(r0, a + w * 0.95)} ${P(m, a + w)} ${P(r1, a)} Z`;
};
const diamond = (r0, r1, a, w) => `M ${P(r0, a)} L ${P((r0 + r1) / 2, a - w)} L ${P(r1, a)} L ${P((r0 + r1) / 2, a + w)} Z`;
const spike = (r0, r1, a, w) => `M ${P(r0, a - w)} L ${P(r1, a)} L ${P(r0, a + w)} A ${r0} ${r0} 0 0 0 ${P(r0, a - w)} Z`;
const scallop = (r0, limit, a0, a1) => { // feston : l'arrondi ne dépasse jamais `limit`
  const chord0 = 2 * limit * Math.sin((a1 - a0) / 2);
  const rad = Math.max(chord0 * 0.62, 1);
  const sag = rad - Math.sqrt(Math.max(rad * rad - (chord0 / 2) ** 2, 0));
  const r1 = Math.max(r0 + 6, limit - sag);
  const chord = 2 * r1 * Math.sin((a1 - a0) / 2);
  return `M ${P(r0, a0)} L ${P(r1, a0)} A ${f(Math.max(rad, chord / 2))} ${f(Math.max(rad, chord / 2))} 0 0 1 ${P(r1, a1)} L ${P(r0, a1)} A ${r0} ${r0} 0 0 0 ${P(r0, a0)} Z`;
};
const circle = (r, a, rr) => {
  const [x, y] = P(r, a).split(' ').map(Number);
  return `M ${f(x - rr)} ${y} a ${f(rr)} ${f(rr)} 0 1 0 ${f(2 * rr)} 0 a ${f(rr)} ${f(rr)} 0 1 0 ${f(-2 * rr)} 0 Z`;
};

const KINDS = ['petals', 'band', 'circles', 'drops', 'scallops', 'diamonds', 'spikes', 'leaves'];
const OUTER = ['petals', 'drops', 'scallops', 'leaves'];

/**
 * Mandala à colorier.
 * @returns {{ id, regions: {id, d, g, evenodd?}[], lines: string[] }} zones (de l'arrière vers l'avant) et traits décoratifs
 */
export function coloringSpec(seed, level = 'easy') {
  const rand = rng(seed * 7919 + (level === 'easy' ? 1 : 2));
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const easy = level === 'easy';
  const n = easy ? pick([6, 8, 8, 10]) : pick([8, 10, 12, 12, 16]);
  const count = easy ? 4 + Math.floor(rand() * 2) : 6 + Math.floor(rand() * 3);
  const regions = [{ id: 'bg', d: `M 0 0 H ${SIZE} V ${SIZE} H 0 Z`, g: 'bg' }];
  const lines = [];

  // épaisseur des anneaux : le centre, puis des anneaux de plus en plus larges vers l'extérieur
  const r0 = easy ? 55 + rand() * 25 : 38 + rand() * 20;
  const weights = Array.from({ length: count }, (_, i) => 0.8 + rand() * 0.6 + i * 0.12);
  const total = weights.reduce((s, w) => s + w, 0);
  const radii = [r0];
  weights.forEach((w) => radii.push(radii[radii.length - 1] + (w / total) * (R - r0)));

  regions.push({ id: 'c', d: circle(0, 0, r0), g: 'c' });
  lines.push(circle(0, 0, r0 * 0.45));
  regions.push({ id: 'c2', d: circle(0, 0, r0 * 0.45), g: 'c2' });

  let prev = '';
  for (let k = 0; k < count; k++) {
    const a = radii[k], b = radii[k + 1], last = k === count - 1;
    let kind = last ? pick(OUTER.filter((x) => x !== prev)) : pick(KINDS.filter((x) => x !== prev));
    const ring = !easy && kind !== 'band' && rand() < 0.35 ? 2 : 1; // en « détaillé », certains anneaux doublent leurs motifs
    // près du centre, pas plus de 8 motifs : les zones restent assez grandes pour un doigt
    const m = a < 120 ? Math.min(n * ring, 8) : a < 200 ? Math.min(n * ring, 12) : n * ring;
    const step = (2 * Math.PI) / m;
    const off = k % 2 ? step / 2 : 0;
    const g = `r${k}`;
    const add = (i, d, sub = '') => regions.push({ id: `${g}${sub}-${i}`, d, g: `${g}${sub}${!easy && m % 2 === 0 && kind !== 'petals' ? `:${i % 2}` : ''}` });
    // fond de l'anneau (les espaces entre les motifs), sauf pour le dernier : la silhouette se découpe sur le fond
    if (kind !== 'band' && !last) regions.push({ id: `${g}b`, d: annulus(a, b), g: `${g}b`, evenodd: true });
    else if (kind !== 'band' && last) lines.push(annulus(0, a));

    for (let i = 0; i < m; i++) {
      const t = off + i * step;
      if (kind === 'band') add(i, sector(a, b, t, t + step));
      else if (kind === 'petals') { add(i, petal(a, b, t, step * 0.62)); if (b - a > 55) add(i, petal(a, a + (b - a) * 0.55, t, step * 0.3), 'i'); }
      else if (kind === 'leaves') { add(i, petal(a, b, t, step * 0.5)); lines.push(`M ${P(a + 4, t)} L ${P(b - (b - a) * 0.12, t)}`); }
      else if (kind === 'drops') { add(i, drop(a + 3, b, t, step * 0.48)); if (b - a > 50) add(i, circle(a + (b - a) * 0.3, t, Math.min((b - a) * 0.13, a * Math.sin(step / 2) * 0.35)), 'i'); }
      else if (kind === 'circles') add(i, circle((a + b) / 2, t, Math.min((b - a) * 0.42, ((a + b) / 2) * Math.sin(step / 2) * 0.86)));
      else if (kind === 'scallops') { add(i, scallop(a, b - 2, t, t + step)); if (b - a > 45) add(i, circle(a + (b - a) * 0.5, t + step / 2, Math.min((b - a) * 0.14, a * Math.sin(step / 2) * 0.3)), 'i'); }
      else if (kind === 'diamonds') add(i, diamond(a + 2, b - 2, t, step * 0.42));
      else if (kind === 'spikes') { add(i, spike(a, b - 2, t, step * 0.5)); if (b - a > 50) add(i, diamond(a + (b - a) * 0.15, a + (b - a) * 0.6, t, step * 0.17), 'i'); }
    }
    prev = kind;
  }
  return { id: `${level}-${seed}`, seed, level, regions, lines };
}

/** Le mandala en SVG (couleurs posées, ou traits seuls pour l'impression à colorier) */
export function coloringSvg(spec, fills = {}, { blank = false, stroke = 3 } = {}) {
  const zones = spec.regions.map((r) => `<path d="${r.d}"${r.evenodd ? ' fill-rule="evenodd"' : ''}${r.id === 'bg' ? ' stroke="none"' : ''} fill="${blank ? '#fff' : (fills[r.id] || '#fff')}"/>`).join('');
  const deco = spec.lines.map((d) => `<path d="${d}" fill="none"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}"><g stroke="#222" stroke-width="${stroke}" stroke-linejoin="round">${zones}${deco}</g></svg>`;
}

/** Image PNG du coloriage (Blob) */
export async function coloringPng(spec, fills, size = 1600) {
  const svg = coloringSvg(spec, fills, { stroke: 3 });
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Zones à colorier ensemble : la zone seule, ou tout son groupe en mode symétrie */
export function targets(spec, id, symmetric) {
  if (!symmetric) return [id];
  const g = spec.regions.find((r) => r.id === id)?.g;
  return spec.regions.filter((r) => r.g === g).map((r) => r.id);
}
