// Mises en scène (back-office) : un galet détouré (fond transparent) posé sur une photo de décor, avec ombre de contact
// et ombre portée selon la lumière du décor. Calculé dans le navigateur.

const OUT_MAX = 1600;

/** Cadre des pixels visibles d'une image (fond transparent retiré) */
export function trimBox(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = c.width; let y0 = c.height; let x1 = -1; let y1 = -1; let clear = 0;
  for (let y = 0; y < c.height; y += 1) {
    for (let x = 0; x < c.width; x += 1) {
      const a = data[(y * c.width + x) * 4 + 3];
      if (a < 20) clear += 1;
      else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  return { canvas: c, transparent: clear / (c.width * c.height) > 0.04, box: x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

/** Taille du galet dans le décor : largeur d'un galet de 8 cm (réglée sur le décor), au prorata de la largeur du produit */
export const scaleFor = (widthCm) => Math.min(3, Math.max(0.4, (Number(widthCm) || 8) / 8));

/**
 * Compose une mise en scène.
 * @param {HTMLImageElement} sceneImg photo du décor
 * @param {{ canvas, box }} pebble galet détouré (résultat de trimBox)
 * @param {{ x, y, size, light }} scene x, y : point de contact en % ; size : largeur d'un galet de 8 cm en % ; light : left | top | right
 * @param {{ widthCm?, zoom?, maxSize? }} opts
 * @returns {HTMLCanvasElement}
 */
export function compose(sceneImg, pebble, scene, { widthCm = null, zoom = 1, maxSize = OUT_MAX } = {}) {
  const sw = sceneImg.naturalWidth || sceneImg.width; const sh = sceneImg.naturalHeight || sceneImg.height;
  const k = Math.min(1, maxSize / Math.max(sw, sh));
  const W = Math.round(sw * k); const H = Math.round(sh * k);
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sceneImg, 0, 0, W, H);
  if (!pebble?.box) return out;

  const { box } = pebble;
  const tw = Math.max(4, (W * scene.size * scaleFor(widthCm) * zoom) / 100);
  const th = tw * (box.h / box.w);
  const cx = (W * scene.x) / 100; const cy = (H * scene.y) / 100;
  const left = cx - tw / 2; const top = cy - th * 0.96; // le point le plus bas du galet touche la surface
  const dir = scene.light === 'right' ? -1 : scene.light === 'top' ? 0 : 1; // l'ombre part à l'opposé de la lumière

  // silhouette noire du galet (pour l'ombre portée)
  const sil = document.createElement('canvas');
  sil.width = Math.ceil(tw); sil.height = Math.ceil(th);
  const sctx = sil.getContext('2d');
  sctx.drawImage(pebble.canvas, box.x, box.y, box.w, box.h, 0, 0, tw, th);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#000';
  sctx.fillRect(0, 0, sil.width, sil.height);

  const canFilter = 'filter' in ctx;
  // 1) ombre portée : silhouette aplatie sur la surface, décalée à l'opposé de la lumière, floutée
  ctx.save();
  ctx.globalAlpha = canFilter ? 0.32 : 0.18;
  if (canFilter) ctx.filter = `blur(${Math.max(2, tw * 0.05)}px)`;
  ctx.translate(cx + dir * tw * 0.16, cy);
  ctx.transform(1, 0, -dir * 0.55, 0.32, 0, 0); // aplatie et inclinée : ombre « couchée » sur la surface
  ctx.drawImage(sil, -tw / 2, -th);
  ctx.restore();
  // 2) ombre de contact : petite ellipse sombre juste sous le galet
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, tw * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0.42)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.translate(cx, cy);
  ctx.scale(1, 0.16);
  ctx.translate(-cx, -cy);
  ctx.beginPath(); ctx.arc(cx, cy, tw * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 3) le galet
  ctx.drawImage(pebble.canvas, box.x, box.y, box.w, box.h, left, top, tw, th);
  return out;
}

/** Galet d'exemple (8 cm) pour régler un décor : image SVG peinte, fond transparent */
export const SAMPLE_PEBBLE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260">
<defs><radialGradient id="g" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#6fb8a8"/><stop offset="1" stop-color="#2f7f70"/></radialGradient></defs>
<ellipse cx="200" cy="130" rx="190" ry="122" fill="url(#g)"/>
<g fill="#fff">${[[200, 130, 14], [150, 130, 9], [250, 130, 9], [200, 85, 9], [200, 175, 9], [165, 95, 6], [235, 165, 6], [235, 95, 6], [165, 165, 6], [110, 130, 5], [290, 130, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
<g fill="#f6b2af">${[[125, 105], [275, 105], [125, 155], [275, 155]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>
</svg>`)}`;

export function loadImage(src) {
  return new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image illisible.')); i.src = src; });
}

/** Image depuis un Blob (photo envoyée, récupérée par l'API) */
export async function imageFromBlob(blob) {
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}
