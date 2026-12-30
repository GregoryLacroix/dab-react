// Fond d'écran de téléphone (1080 × 2340, format des smartphones récents) à partir d'un dessin SVG :
// fond en dégradé, petits points de couleur façon peinture, dessin centré un peu sous l'horloge, prénom en dessous.
export const WALL_W = 1080;
export const WALL_H = 2340;

const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** Mélange une couleur avec du blanc (t = part de blanc, 0 à 1) */
export const tint = (c, t) => `rgb(${hex(c).map((v) => Math.round(v + (255 - v) * t)).join(',')})`;

function loadSvg(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

/**
 * @param {{svg: string, ratio: number, top: string, bottom: string, dots?: string[], title?: string, subtitle?: string, ink?: string, width?: number, shadow?: boolean}} o
 *   ratio = largeur / hauteur du dessin ; width = part de la largeur de l'écran occupée par le dessin (0 à 1)
 * @returns {Promise<Blob>} image PNG
 */
export async function wallpaperPng({ svg, ratio, top, bottom, dots = [], title = '', subtitle = '', ink = '#2f2b28', width = 0.9, shadow = true }) {
  const canvas = document.createElement('canvas');
  canvas.width = WALL_W; canvas.height = WALL_H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, WALL_H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, WALL_W, WALL_H);

  // petits points discrets (toujours les mêmes pour le même dessin)
  let seed = [...svg.slice(0, 400)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  if (dots.length) {
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = dots[i % dots.length];
      ctx.beginPath(); ctx.arc(rand() * WALL_W, rand() * WALL_H, 3 + rand() * 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const img = await loadSvg(svg);
  const w = WALL_W * width;
  const h = w / ratio;
  const cy = WALL_H * 0.5; // sous l'horloge de l'écran verrouillé
  ctx.save();
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; }
  ctx.drawImage(img, (WALL_W - w) / 2, cy - h / 2, w, h);
  ctx.restore();

  if (title) {
    try { await document.fonts?.ready; } catch { /* polices du site indisponibles : police système */ }
    const display = getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily;
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    let size = 118;
    ctx.font = `${size}px ${display}`;
    while (ctx.measureText(title).width > WALL_W * 0.86 && size > 50) { size -= 6; ctx.font = `${size}px ${display}`; }
    const ty = cy + h / 2 + 170;
    ctx.fillText(title, WALL_W / 2, ty);
    if (subtitle) {
      ctx.globalAlpha = 0.75;
      ctx.font = `44px ${getComputedStyle(document.body).fontFamily}`;
      ctx.fillText(subtitle, WALL_W / 2, ty + 80);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 0.45; ctx.fillStyle = ink; ctx.textAlign = 'center';
  ctx.font = `30px ${getComputedStyle(document.body).fontFamily}`;
  ctx.fillText('lesgaletsdambre.com', WALL_W / 2, WALL_H - 110);
  ctx.globalAlpha = 1;
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Téléchargement d'une image */
export function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
