// « Mon mandala unique » : un mandala de points peint sur un galet, calculé à partir d'un prénom (et d'une date facultative).
// Toujours le même dessin pour les mêmes entrées : on peut le partager par un lien et l'atelier le retrouve à l'identique.

export const PALETTES = {
  pastel: ['#c1c8e4', '#b2decf', '#dbe9c5', '#f8d4bc', '#f6b2af', '#f4979f'],   // couleurs du logo
  ocean: ['#ffffff', '#cfe6f2', '#85b7eb', '#5dcaa5', '#2f8f9d', '#f4d35e'],
  terre: ['#fff3df', '#fac775', '#ef9f27', '#d85a30', '#b5533c', '#f2e0c8'],
  foret: ['#f1f5e9', '#c0dd97', '#97c459', '#5d8f3a', '#e8c468', '#ffffff'],
  nuit: ['#ffffff', '#e5d1f5', '#afa9ec', '#7f77dd', '#f4979f', '#f6d66f'],
};
export const STONES = { ardoise: '#4a4f55', galet: '#8a8178', lagon: '#2f7f70', nuit: '#1f2a44', noir: '#1b1b1b' };

/** Empreinte FNV-1a (même résultat partout) */
function hash(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Suite pseudo-aléatoire reproductible (mulberry32) */
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const normalizeName = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);

/**
 * Description du mandala : symétrie, anneaux (type, rayon, taille, couleurs), contour du galet.
 * La palette et la couleur du galet ne changent pas le motif, seulement ses couleurs.
 */
export function mandalaSpec(name, date = '') {
  const key = `${normalizeName(name).toLocaleLowerCase('fr')}|${date || ''}`;
  const r = rng(hash(key));
  const sym = [6, 8, 8, 10, 12, 12, 16][Math.floor(r() * 7)];
  const rings = [];
  let radius = 10 + r() * 6;
  const count = 5 + Math.floor(r() * 3);
  const kinds = ['dots', 'dots', 'petals', 'double', 'tiny', 'arcs'];
  for (let i = 0; i < count; i += 1) {
    const kind = i === 0 ? 'dots' : kinds[Math.floor(r() * kinds.length)];
    const size = kind === 'tiny' ? 1.6 + r() * 1.2 : 3 + r() * (4 + i * 0.6);
    radius += size * (kind === 'petals' ? 3.2 : 2.2) + 2 + r() * 4;
    rings.push({
      kind, radius, size,
      mult: kind === 'tiny' ? 2 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2), // points par secteur
      offset: r() < 0.5 ? 0 : 0.5,
      color: Math.floor(r() * 6), accent: Math.floor(r() * 6),
    });
  }
  // contour du galet légèrement irrégulier
  const wobble = Array.from({ length: 3 }, () => (r() - 0.5) * 0.05); // 3 ondulations douces : forme de galet, pas de patate
  return { key, sym, rings, wobble, center: Math.floor(r() * 6) };
}

/** Contour du galet (ellipse irrégulière), en chemin SVG */
function stonePath(cx, cy, rx, ry, wobble) {
  const pts = [];
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    const w = 1 + wobble.reduce((s, v, k) => s + v * Math.sin(a * (k + 2) + k), 0);
    pts.push([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
  }
  return `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
}

/**
 * Dessin SVG du mandala sur son galet.
 * @param {object} spec  résultat de mandalaSpec
 * @param {{ palette?: string, stone?: string, label?: string }} opts
 */
export function mandalaSvg(spec, { palette = 'pastel', stone = 'lagon', label = '' } = {}) {
  const c = PALETTES[palette] ?? PALETTES.pastel;
  const bg = STONES[stone] ?? STONES.lagon;
  const W = 520; const H = 400; const cx = W / 2; const cy = H / 2;
  const last = spec.rings[spec.rings.length - 1];
  const reach = (last?.radius ?? 100) + (last?.size ?? 6) * 2;
  const k = Math.min(1.8, 158 / reach); // le motif remplit bien le galet sans déborder
  const sy = 0.78;                    // galet vu légèrement de biais : motif un peu aplati
  const dot = (x, y, rad, fill) => `<circle cx="${(cx + x * k).toFixed(1)}" cy="${(cy + y * k * sy).toFixed(1)}" r="${(rad * k).toFixed(2)}" fill="${fill}"/>`;
  let body = '';
  for (const ring of spec.rings) {
    const n = spec.sym * ring.mult;
    for (let i = 0; i < n; i += 1) {
      const a = ((i + ring.offset) / n) * Math.PI * 2 - Math.PI / 2;
      const ux = Math.cos(a); const uy = Math.sin(a);
      const x = ux * ring.radius; const y = uy * ring.radius;
      if (ring.kind === 'dots') body += dot(x, y, ring.size, c[ring.color]);
      else if (ring.kind === 'double') body += dot(x, y, ring.size, c[ring.color]) + dot(x, y, ring.size * 0.45, c[ring.accent]);
      else if (ring.kind === 'tiny') body += dot(x, y, ring.size, c[ring.color]);
      else if (ring.kind === 'petals') { // rangée de points qui rapetissent vers l'extérieur
        for (let j = 0; j < 4; j += 1) {
          const rr = ring.radius - ring.size * 2.4 + j * ring.size * 1.6;
          body += dot(ux * rr, uy * rr, ring.size * (1 - j * 0.2), c[(ring.color + (j === 3 ? 1 : 0)) % 6]);
        }
      } else if (ring.kind === 'arcs') { // petit arc de 3 points en éventail
        for (let j = -1; j <= 1; j += 1) {
          const b = a + j * (Math.PI / n) * 0.45;
          body += dot(Math.cos(b) * ring.radius, Math.sin(b) * ring.radius, ring.size * (j === 0 ? 1 : 0.7), c[j === 0 ? ring.color : ring.accent]);
        }
      }
    }
  }
  const centerDot = dot(0, 0, 9, c[spec.center]) + dot(0, 0, 4, c[(spec.center + 3) % 6]);
  const stoneD = stonePath(cx, cy, 236, 182, spec.wobble);
  const text = label ? `<title>${label.replace(/[<&>"]/g, (m) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' })[m])}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img">${text}
<defs><radialGradient id="sh" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs>
<ellipse cx="${cx}" cy="${cy + 172}" rx="210" ry="16" fill="#000" opacity=".16"/>
<path d="${stoneD}" fill="${bg}"/>${body}${centerDot}<path d="${stoneD}" fill="url(#sh)"/><path d="${stoneD}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="2.5"/></svg>`;
}

/** Image PNG (Blob) du mandala, pour le téléchargement */
export async function mandalaPng(svg, width = 1040) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const c = document.createElement('canvas');
    c.width = width; c.height = Math.round(width * (400 / 520));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
