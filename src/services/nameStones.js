// « Mon prénom en galets » : un galet peint par lettre, posés côte à côte (sur le sable, le bois ou un fond blanc).
// Le dessin dépend seulement du texte et des choix (palette, décor, fond) : le même lien redonne toujours le même rendu,
// et le serveur compte les galets avec la même règle (OrderService::LETTERS_*).

export const MAX_STONES = 14;
export const MAX_LENGTH = 24;

// Couleurs des galets (alternées) ; « nuit » : galets noirs, lettres en couleurs (comme les mandalas de points)
export const PALETTES = {
  pastel: { stones: ['#a8dcd1', '#f6d5b8', '#f4a7a7', '#c7c8ec', '#cfe8b8', '#f9e79f'] },
  arcenciel: { stones: ['#e8505b', '#f39c4a', '#f4c430', '#7cc36e', '#4fb3a9', '#7b6ccf'] },
  ocean: { stones: ['#1f6f8b', '#4fb3a9', '#2a4d7a', '#7fc8d6'] },
  terre: { stones: ['#b5562b', '#d9a066', '#8a6a3b', '#e7c9a0'] },
  nuit: { stones: ['#1d1d22', '#2a2a31'], letters: ['#f4c430', '#4fb3a9', '#e8505b', '#a8dcd1', '#f39c4a', '#c7c8ec'] },
  naturel: { stones: ['#cfc8bd', '#b9b1a5', '#d8d2c8', '#c4bcb0'], letters: ['#1f6f8b', '#b5562b', '#2e7d4f'] },
};
export const DECORS = ['dots', 'plain'];
// Typographies des lettres (polices libres OFL, servies par le site : public/fonts/letters, voir LISEZMOI.txt)
export const FONTS = {
  ronde: { family: 'NS Ronde', size: 76, stroke: 1.2, dy: 4 },
  enfantine: { family: 'NS Enfantine', size: 82, stroke: 1.2, dy: 2 },
  affiche: { family: 'NS Affiche', size: 90, stroke: 0.6, dy: 2 },
  classique: { family: 'NS Classique', size: 80, stroke: 1, dy: 2 },
  elegante: { family: 'NS Elegante', size: 98, stroke: 2.2, dy: 2 },
};
const fontUrl = (k) => `/fonts/letters/${k}.woff`;

/** Charge les typographies dans la page (aperçu) ; sans effet si déjà chargées ou indisponibles */
export async function loadLetterFonts() {
  if (typeof FontFace === 'undefined' || !document.fonts) return;
  await Promise.all(Object.entries(FONTS).map(async ([k, f]) => {
    if ([...document.fonts].some((x) => x.family.replace(/"/g, '') === f.family)) return;
    try { const face = new FontFace(f.family, `url(${fontUrl(k)})`); document.fonts.add(await face.load()); } catch { /* police système à la place */ }
  }));
}

/** SVG autonome pour l'export en image : la police choisie y est intégrée (sinon une image SVG ne voit pas les polices de la page) */
export async function embedLetterFont(svg, font = 'ronde') {
  const f = FONTS[font] ?? FONTS.ronde;
  try {
    const buf = await (await fetch(fontUrl(FONTS[font] ? font : 'ronde'))).arrayBuffer();
    let bin = '';
    new Uint8Array(buf).forEach((b) => { bin += String.fromCharCode(b); });
    return svg.replace('<defs>', `<defs><style>@font-face{font-family:'${f.family}';src:url(data:font/woff;base64,${btoa(bin)}) format('woff');}</style>`);
  } catch { return svg; }
}

// Cœur dessiné (les polices n'ont pas toutes le caractère ♥)
const heart = (cx, cy, s, fill) => `<path d="M ${f(cx)} ${f(cy + s * 0.62)} C ${f(cx - s * 1.05)} ${f(cy - s * 0.05)} ${f(cx - s * 0.62)} ${f(cy - s * 0.92)} ${f(cx)} ${f(cy - s * 0.42)} C ${f(cx + s * 0.62)} ${f(cy - s * 0.92)} ${f(cx + s * 1.05)} ${f(cy - s * 0.05)} ${f(cx)} ${f(cy + s * 0.62)} Z" fill="${fill}"/>`;
export const BACKGROUNDS = { plage: '#ecdcc0', bois: '#b58456', blanc: '#ffffff' };

const PEBBLE = /[\p{L}\p{N}♥&]/u;
/** Texte nettoyé : majuscules, espaces simples ; seuls lettres, chiffres, ♥, &, espace, tiret et apostrophe sont gardés */
export const normalizeText = (s) => String(s ?? '')
  .replace(/[’`]/g, "'").replace(/<3/g, '♥')
  .toLocaleUpperCase('fr-FR')
  .replace(/[^\p{L}\p{N}♥& '-]/gu, '')
  .replace(/\s+/g, ' ').trimStart().slice(0, MAX_LENGTH);
/** Nombre de galets : une lettre, un chiffre, un ♥ ou un & = un galet (les espaces, tirets et apostrophes n'en font pas) */
export const countStones = (s) => [...normalizeText(s).trim()].filter((c) => PEBBLE.test(c)).length;

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => Math.round(n * 10) / 10;
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// Contour d'un galet : ellipse légèrement irrégulière (3 harmoniques)
function pebblePath(cx, cy, rx, ry, w) {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const k = 1 + w[0] * Math.cos(2 * a + w[3]) + w[1] * Math.cos(3 * a + w[4]) + w[2] * Math.cos(5 * a + w[5]);
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  // courbe lissée (Catmull-Rom → Bézier)
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
    d += ` C ${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return { d: `${d} Z`, pts };
}

// Coupe en lignes : sur un espace si possible, au plus 7 galets par ligne
function lines(text) {
  const words = text.trim().split(' ').filter(Boolean);
  const size = (w) => [...w].filter((c) => PEBBLE.test(c)).length;
  const total = words.reduce((n, w) => n + size(w), 0);
  if (total <= 7) return [words.join(' ')];
  const out = [];
  let cur = '';
  const target = Math.ceil(total / Math.ceil(total / 7));
  for (const w of words) {
    if (cur && size(cur) + size(w) > target) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  // une ligne trop longue (mot de plus de 7 galets) se coupe en parts égales
  return out.flatMap((l) => {
    const n = size(l);
    if (n <= 7) return [l];
    const per = Math.ceil(n / Math.ceil(n / 7));
    const parts = [];
    let part = '', k = 0;
    for (const c of l) {
      if (PEBBLE.test(c) && k === per) { parts.push(part.trim()); part = ''; k = 0; }
      part += c;
      if (PEBBLE.test(c)) k++;
    }
    return [...parts, part.trim()].filter(Boolean);
  });
}

/**
 * Le prénom en galets, en SVG.
 * @param {string} text  texte (normalizeText)
 * @param {{palette?: string, decor?: string, bg?: string|null, font?: string, label?: string}} opts  bg null = fond transparent
 */
export function nameStonesSvg(text, { palette = 'pastel', decor = 'dots', bg = 'plage', font = 'ronde', label = '' } = {}) {
  const pal = PALETTES[palette] ?? PALETTES.pastel;
  const typo = FONTS[font] ?? FONTS.ronde;
  const clean = normalizeText(text).trim() || 'A';
  const rows = lines(clean);
  const W = 150, H = 132, GAP = 16, SPACE = 46, PAD = 40;
  const rowWidth = (r) => [...r].reduce((w, c) => w + (PEBBLE.test(c) ? W + GAP : c === ' ' ? SPACE : 6), -GAP);
  const width = Math.max(...rows.map(rowWidth)) + PAD * 2;
  const height = rows.length * (H + 34) + PAD * 2 - 34 + 16;
  const rand = rng(hash(clean + palette));
  let stones = '', shadows = '', n = 0;

  rows.forEach((row, ri) => {
    let x = PAD + (width - PAD * 2 - rowWidth(row)) / 2;
    const y0 = PAD + ri * (H + 34);
    for (const ch of row) {
      if (!PEBBLE.test(ch)) { x += ch === ' ' ? SPACE : 6; continue; }
      const sx = 0.92 + rand() * 0.14, sy = 0.9 + rand() * 0.14;
      const rx = (W / 2) * sx, ry = (H / 2) * sy;
      const cx = x + W / 2, cy = y0 + H / 2 + (rand() - 0.5) * 14;
      const rot = f((rand() - 0.5) * 12);
      const w = [0.025 + rand() * 0.03, rand() * 0.025, rand() * 0.012, rand() * 6.28, rand() * 6.28, rand() * 6.28];
      const { d, pts } = pebblePath(cx, cy, rx, ry, w);
      const fill = pal.stones[n % pal.stones.length];
      const ink = pal.letters ? pal.letters[n % pal.letters.length] : (lum(fill) > 0.42 ? '#2f2b28' : '#fffaf2');
      const dot = pal.letters ? '#f4efe6' : (lum(fill) > 0.42 ? '#ffffff' : 'rgba(255,250,242,.85)');
      shadows += `<ellipse cx="${f(cx + 4)}" cy="${f(cy + ry * 0.62)}" rx="${f(rx * 0.92)}" ry="${f(ry * 0.36)}" fill="rgba(60,40,20,.28)"/>`;
      let deco = '';
      if (decor === 'dots') {
        const m = 22;
        for (let i = 0; i < m; i++) {
          const p = pts[Math.round((i / m) * pts.length) % pts.length];
          const px = cx + (p[0] - cx) * 0.82, py = cy + (p[1] - cy) * 0.8;
          deco += `<circle cx="${f(px)}" cy="${f(py)}" r="${i % 2 ? 2.6 : 3.6}" fill="${i % 2 ? ink : dot}"/>`;
        }
      }
      stones += `<g transform="rotate(${rot} ${f(cx)} ${f(cy)})">`
        + `<path d="${d}" fill="${fill}"/>`
        + `<path d="${d}" fill="url(#ns-light)"/>`
        + deco
        + (ch === '♥' ? heart(cx, cy + 4, 40, ink)
          : `<text x="${f(cx)}" y="${f(cy + typo.dy)}" text-anchor="middle" dominant-baseline="central" font-family="'${typo.family}', 'Trebuchet MS', Verdana, sans-serif" font-size="${typo.size}" fill="${ink}" stroke="${ink}" stroke-width="${typo.stroke}" stroke-linejoin="round">${ch === '&' ? '&amp;' : ch === "'" ? '&#39;' : ch}</text>`)
        + '</g>';
      x += W + GAP;
      n++;
    }
  });

  const back = bg === 'bois'
    ? `<rect width="${width}" height="${height}" fill="${BACKGROUNDS.bois}"/>${Array.from({ length: Math.ceil(height / 46) }, (_, i) => `<rect y="${i * 46}" width="${width}" height="46" fill="${i % 2 ? '#a9764a' : '#bd8c5d'}"/><path d="M0 ${i * 46 + 18} q ${width / 4} -6 ${width / 2} 0 t ${width / 2} 0" stroke="rgba(80,50,25,.18)" stroke-width="2" fill="none"/><rect y="${i * 46 + 45}" width="${width}" height="1.5" fill="rgba(60,35,15,.35)"/>`).join('')}`
    : bg === 'plage'
      ? `<rect width="${width}" height="${height}" fill="url(#ns-sand)"/>${Array.from({ length: Math.round(width * height / 900) }, () => `<circle cx="${f(rand() * width)}" cy="${f(rand() * height)}" r="${f(0.6 + rand() * 1.4)}" fill="rgba(120,90,50,${f(0.08 + rand() * 0.14)})"/>`).join('')}`
      : bg === 'blanc' ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${label.replace(/"/g, '&quot;')}">`
    + '<defs><radialGradient id="ns-light" cx="35%" cy="28%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>'
    + '<linearGradient id="ns-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e4cc"/><stop offset="1" stop-color="#e3cfab"/></linearGradient>'
    + '<filter id="ns-blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>'
    + back + `<g filter="url(#ns-blur)">${shadows}</g>` + stones + '</svg>';
}

/** Image PNG (Blob) du prénom en galets, au double de la taille du dessin */
export async function nameStonesPng(svg, scale = 2) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth * scale;
  canvas.height = img.naturalHeight * scale;
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
