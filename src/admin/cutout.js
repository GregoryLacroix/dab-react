// Détourage d'une photo (outil du back-office), entièrement dans le navigateur.
// Principe : le fond est la zone reliée aux bords de la photo dont la couleur reste proche de celle des bords ; on
// l'efface par « remplissage » depuis les bords, en suivant les dégradés doux (ombre, éclairage) sans franchir le contour
// net du galet. Les retouches au pinceau (garder / effacer) priment sur l'automatique ; le contour est ensuite adouci.

/** Distance perçue entre deux couleurs (pondération rapide, proche de la perception) */
const dist = (r1, g1, b1, r2, g2, b2) => Math.sqrt((r1 - r2) ** 2 * 0.3 + (g1 - g2) ** 2 * 0.59 + (b1 - b2) ** 2 * 0.11);

/** Couleur médiane des bords de l'image (anneau de 2 % de large) */
export function borderColor(data, w, h) {
  const ring = Math.max(1, Math.round(Math.min(w, h) * 0.02));
  const rs = []; const gs = []; const bs = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += (y < ring || y >= h - ring) ? 1 : Math.max(1, w - 2 * ring)) {
      if (x >= w) break;
      const i = (y * w + x) * 4;
      rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]);
    }
  }
  const med = (a) => { a.sort((p, q) => p - q); return a[Math.floor(a.length / 2)] ?? 0; };
  return [med(rs), med(gs), med(bs)];
}

/**
 * Masque automatique : Uint8Array (1 = garder, 0 = fond). tolerance de 5 à 80.
 * Un pixel voisin rejoint le fond s'il ressemble au pixel d'où l'on vient (dégradés) ET reste dans une marge élargie
 * de la couleur des bords (on ne « coule » pas à travers tout le galet).
 */
export function autoMask(data, w, h, tolerance) {
  const n = w * h;
  const mask = new Uint8Array(n).fill(1);
  const [br, bg, bb] = borderColor(data, w, h);
  const sm = smooth(data, w, h); // décisions sur une copie légèrement floutée : le grain du papier ou de la photo ne bloque pas
  // Pas local strict (un bord de galet change brusquement, même entre couleurs proches) ; marge globale large (une ombre
  // douce s'éloigne beaucoup de la couleur du fond, mais progressivement).
  const local = tolerance * 0.3;
  const global = tolerance * 2.6;
  const queue = new Int32Array(n);
  let head = 0; let tail = 0;
  const tryPush = (p) => {
    if (!mask[p]) return;
    const i = p * 3;
    if (data[p * 4 + 3] < 10 || dist(sm[i], sm[i + 1], sm[i + 2], br, bg, bb) <= tolerance * 1.2) { mask[p] = 0; queue[tail++] = p; }
  };
  for (let x = 0; x < w; x += 1) { tryPush(x); tryPush((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { tryPush(y * w); tryPush(y * w + w - 1); }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const i = p * 3;
    const r = sm[i]; const g = sm[i + 1]; const b = sm[i + 2];
    const visit = (q) => {
      if (!mask[q]) return;
      const j = q * 3;
      if (data[q * 4 + 3] < 10 || (dist(sm[j], sm[j + 1], sm[j + 2], r, g, b) <= local && dist(sm[j], sm[j + 1], sm[j + 2], br, bg, bb) <= global)) {
        mask[q] = 0; queue[tail++] = q;
      }
    };
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < n - w) visit(p + w);
  }
  removeSpecks(mask, w, h);
  return mask;
}

/** Copie RGB floutée (moyenne 3 × 3) */
function smooth(data, w, h) {
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let r = 0; let g = 0; let b = 0; let k = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx; if (xx < 0 || xx >= w) continue;
          const i = (yy * w + xx) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; k += 1;
        }
      }
      const o = (y * w + x) * 3; out[o] = r / k; out[o + 1] = g / k; out[o + 2] = b / k;
    }
  }
  return out;
}

/**
 * Tolérance conseillée pour une photo : on essaie des valeurs croissantes et on garde la plus haute avant que la surface
 * gardée ne s'effondre (signe que le remplissage a « coulé » dans le galet, s'il est proche de la couleur du fond).
 */
export function suggestTolerance(data, w, h) {
  const steps = [6, 8, 10, 13, 16, 19, 22, 26];
  let best = steps[0];
  let prev = null;
  for (const t of steps) {
    const m = autoMask(data, w, h, t);
    let kept = 0;
    for (let p = 0; p < m.length; p += 1) kept += m[p];
    const f = kept / m.length;
    if (f < 0.01 || (prev !== null && f < prev * 0.6)) break;
    best = t;
    prev = f;
  }
  return best;
}

/** Retire les îlots « gardés » minuscules (poussières, grain du fond) : moins de 0,05 % de l'image */
function removeSpecks(mask, w, h) {
  const n = w * h;
  const seen = new Uint8Array(n);
  const minSize = Math.max(12, Math.round(n * 0.0005));
  const stack = new Int32Array(n);
  for (let s = 0; s < n; s += 1) {
    if (!mask[s] || seen[s]) continue;
    let top = 0; const comp = [];
    stack[top++] = s; seen[s] = 1;
    while (top) {
      const p = stack[--top]; comp.push(p);
      const x = p % w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < n - w ? p + w : -1];
      for (const q of nb) if (q >= 0 && mask[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
    }
    // îlot parcouru en entier (s'arrêter en route ferait passer le reste d'un grand îlot pour des poussières)
    if (comp.length <= minSize) for (const p of comp) mask[p] = 0;
  }
}

/** Rogne le contour de `px` pixels (enlève le liseré de couleur du fond) */
export function erode(mask, w, h, px) {
  let m = mask;
  for (let k = 0; k < px; k += 1) {
    const out = new Uint8Array(m);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const p = y * w + x;
        if (m[p] && ((x > 0 && !m[p - 1]) || (x < w - 1 && !m[p + 1]) || (y > 0 && !m[p - w]) || (y < h - 1 && !m[p + w]))) out[p] = 0;
      }
    }
    m = out;
  }
  return m;
}

/** Alpha final (0 à 255) : masque, retouches (1 = garder, 2 = effacer), contour rogné puis adouci (flou de `soft` px) */
export function finalAlpha(auto, edits, w, h, { soft = 1, shrink = 1 } = {}) {
  const n = w * h;
  let m = new Uint8Array(n);
  for (let p = 0; p < n; p += 1) m[p] = edits[p] === 1 ? 1 : edits[p] === 2 ? 0 : auto[p];
  if (shrink > 0) m = erode(m, w, h, shrink);
  const a = new Float32Array(n);
  for (let p = 0; p < n; p += 1) a[p] = m[p] * 255;
  if (soft > 0) {
    const r = soft;
    const tmp = new Float32Array(n);
    for (let y = 0; y < h; y += 1) { // flou horizontal puis vertical (moyenne glissante)
      let acc = 0; const row = y * w;
      for (let x = -r; x <= r; x += 1) acc += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x += 1) {
        tmp[row + x] = acc / (2 * r + 1);
        acc += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x += 1) {
      let acc = 0;
      for (let y = -r; y <= r; y += 1) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y += 1) {
        a[y * w + x] = acc / (2 * r + 1);
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
  }
  const out = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p += 1) out[p] = Math.round(a[p]);
  return out;
}

/** Cadre du sujet (pixels visibles), avec une marge ; option carré centré. null si tout est effacé. */
export function contentBox(alpha, w, h, { margin = 0.06, square = true } = {}) {
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (alpha[y * w + x] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  let bw = x1 - x0 + 1; let bh = y1 - y0 + 1;
  const pad = Math.round(Math.max(bw, bh) * margin);
  let cx = x0 + bw / 2; let cy = y0 + bh / 2;
  bw += pad * 2; bh += pad * 2;
  if (square) { const s = Math.max(bw, bh); bw = s; bh = s; }
  return { x: Math.round(cx - bw / 2), y: Math.round(cy - bh / 2), w: Math.round(bw), h: Math.round(bh) };
}
