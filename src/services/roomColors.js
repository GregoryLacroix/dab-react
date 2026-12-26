// « Assortir à mon intérieur » : couleurs dominantes d'une photo de pièce (calculées dans le navigateur, rien n'est envoyé)
// et galets assortis. Les familles de couleurs sont celles du filtre de la boutique (détectées sur les photos des galets
// par le serveur), avec des seuils plus doux : un vert sauge ou un bleu gris comptent ici comme du vert ou du bleu.

export const FAMILIES = ['rouge', 'orange', 'jaune', 'vert', 'turquoise', 'bleu', 'violet', 'rose', 'noir', 'blanc'];

/** Couleurs « complémentaires » proposées pour une touche de contraste (cercle chromatique, version déco) */
const ACCENTS = {
  rouge: ['vert', 'turquoise'], orange: ['bleu', 'turquoise'], jaune: ['violet', 'bleu'], vert: ['rose', 'rouge'],
  turquoise: ['orange', 'rose'], bleu: ['orange', 'jaune'], violet: ['jaune', 'vert'], rose: ['vert', 'turquoise'],
};

export function hsv(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r / 255) h = 60 * ((((g - b) / 255) / d) % 6);
    else if (max === g / 255) h = 60 * ((((b - r) / 255) / d) + 2);
    else h = 60 * ((((r - g) / 255) / d) + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

/** Famille d'une couleur de pièce : une teinte, ou « neutre » (blanc cassé, beige, gris, bois clair), noir, blanc */
export function familyOf(r, g, b) {
  const { h, s, v } = hsv(r, g, b);
  if (v < 0.2) return 'noir';
  if (s < 0.1) return v > 0.88 ? 'blanc' : 'neutre';
  if (s < 0.22 && h >= 18 && h < 55) return 'neutre'; // beige, lin, bois clair : la base de la plupart des pièces
  if (h >= 18 && h < 45 && s < 0.55 && v < 0.7) return 'neutre'; // bois, cuir, brun : meubles plutôt que couleur d'accent
  if (s < 0.3 && v < 0.35) return 'neutre';            // ombre
  if (h < 12 || h >= 345) return s < 0.5 && v > 0.7 ? 'rose' : 'rouge';
  if (h < 40) return 'orange';
  if (h < 68) return 'jaune';
  if (h < 160) return 'vert';
  if (h < 195) return 'turquoise';
  if (h < 255) return 'bleu';
  if (h < 290) return 'violet';
  return 'rose';
}

const hex = (c) => `#${c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;

/**
 * Couleurs dominantes de pixels RGBA (k-moyennes, départ déterministe) : [{ hex, rgb, share, family }], par part décroissante.
 * Les couleurs très proches sont fusionnées ; on garde au plus `max` couleurs couvrant au moins 3 % de l'image, ou 0,8 % pour
 * une couleur franche (un coussin, un tableau : les petits accents comptent souvent le plus dans une déco).
 */
export function dominantColors(data, { k = 10, max = 7 } = {}) {
  const px = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) px.push([data[i], data[i + 1], data[i + 2]]);
  if (px.length === 0) return [];
  // départ « point le plus éloigné » : la couleur moyenne, puis à chaque fois le pixel le plus différent des centres déjà
  // choisis. Les petites couleurs franches (un coussin) ont ainsi leur propre centre. Même résultat pour une même photo.
  const dist = (p, c) => (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11;
  const mean = [0, 1, 2].map((i) => px.reduce((sum, p) => sum + p[i], 0) / px.length);
  let centers = [mean];
  const nearest = px.map((p) => dist(p, mean));
  while (centers.length < k) {
    let far = 0;
    for (let i = 1; i < px.length; i += 1) if (nearest[i] > nearest[far]) far = i;
    if (nearest[far] < 60) break; // plus rien d'assez différent
    const c = [...px[far]];
    centers.push(c);
    for (let i = 0; i < px.length; i += 1) nearest[i] = Math.min(nearest[i], dist(px[i], c));
  }
  let groups = [];
  for (let iter = 0; iter < 10; iter += 1) {
    groups = centers.map(() => ({ sum: [0, 0, 0], n: 0 }));
    for (const p of px) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centers.length; c += 1) {
        const d = dist(p, centers[c]);
        if (d < bestD) { bestD = d; best = c; }
      }
      const gr = groups[best];
      gr.sum[0] += p[0]; gr.sum[1] += p[1]; gr.sum[2] += p[2]; gr.n += 1;
    }
    centers = groups.map((gr, c) => (gr.n ? gr.sum.map((x) => x / gr.n) : centers[c]));
  }
  let out = centers.map((rgb, c) => ({ rgb, n: groups[c].n })).filter((c) => c.n > 0);
  // fusion des couleurs voisines (deux beiges presque identiques n'en font qu'un)
  out.sort((a, b) => b.n - a.n);
  const merged = [];
  for (const c of out) {
    const twin = merged.find((m) => Math.hypot(m.rgb[0] - c.rgb[0], m.rgb[1] - c.rgb[1], m.rgb[2] - c.rgb[2]) < 28);
    if (twin) {
      const n = twin.n + c.n;
      twin.rgb = twin.rgb.map((x, i) => (x * twin.n + c.rgb[i] * c.n) / n);
      twin.n = n;
    } else merged.push({ ...c, rgb: [...c.rgb] });
  }
  out = merged.sort((a, b) => b.n - a.n).map((c) => ({ rgb: c.rgb.map(Math.round), hex: hex(c.rgb), share: c.n / px.length, family: familyOf(...c.rgb) }));
  return out.filter((c) => c.share >= 0.03 || (c.share >= 0.008 && hsv(...c.rgb).s >= 0.35)).slice(0, max);
}

/** Lit un fichier image et renvoie ses couleurs dominantes (image réduite à 160 px, dans le navigateur) */
export async function analysePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const scale = 160 / Math.max(img.naturalWidth, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * Math.min(1, scale)));
    const h = Math.max(1, Math.round(img.naturalHeight * Math.min(1, scale)));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return dominantColors(ctx.getImageData(0, 0, w, h).data);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Galets assortis aux couleurs retenues : « dans vos tons » (mêmes familles) et « touche de couleur » (complémentaires).
 * Pièce toute en neutres : galets clairs ou sobres d'un côté, galets les plus colorés de l'autre.
 *
 * @returns {{ tones: object[], accents: object[], accentFamilies: string[], neutral: boolean }}
 */
export function matchProducts(colors, products, limit = 8) {
  const weights = {};
  // racine de la part : un petit accent franc pèse presque autant qu'un grand mur coloré
  for (const c of colors) if (FAMILIES.includes(c.family) && c.family !== 'noir' && c.family !== 'blanc') weights[c.family] = (weights[c.family] ?? 0) + Math.sqrt(c.share);
  const fams = Object.keys(weights).sort((a, b) => weights[b] - weights[a]);
  const usable = products.filter((p) => Array.isArray(p.colors) && p.colors.length > 0);
  const byScore = (score) => usable.map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.p.id - b.p.id).map((x) => x.p);

  if (fams.length === 0) {
    const tones = byScore((p) => p.colors.filter((c) => c === 'blanc' || c === 'noir').length + (p.colors.length === 1 ? 0.5 : 0)).slice(0, limit);
    const accents = byScore((p) => p.colors.filter((c) => c !== 'blanc' && c !== 'noir').length).filter((p) => !tones.includes(p)).slice(0, limit);
    return { tones, accents, accentFamilies: [], neutral: true };
  }
  const tones = byScore((p) => p.colors.reduce((s, c) => s + (weights[c] ?? 0), 0)).slice(0, limit);
  const accentWeights = {};
  fams.slice(0, 2).forEach((f, i) => (ACCENTS[f] ?? []).forEach((a, j) => { if (!weights[a]) accentWeights[a] = Math.max(accentWeights[a] ?? 0, (2 - i) * (2 - j)); }));
  const accentFamilies = Object.keys(accentWeights).sort((a, b) => accentWeights[b] - accentWeights[a]);
  const accents = byScore((p) => p.colors.reduce((s, c) => s + (accentWeights[c] ?? 0), 0)).filter((p) => !tones.includes(p)).slice(0, limit);
  return { tones, accents, accentFamilies, neutral: false };
}
