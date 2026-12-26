// Netteté de photo (outil du back-office).
//  - Netteté classique : masque flou (« unsharp mask »), instantané, sans IA.
//  - Netteté IA : Real-ESRGAN « general x4v3 » (SRVGGNetCompact, licence BSD-3-Clause), qui agrandit l'image par 4 en
//    reconstruisant les détails et en retirant le bruit. La photo est d'abord réduite (le flou disparaît à petite taille),
//    l'IA la regrandit en recréant un détail net, puis elle revient à la taille de travail. Traitement par tuiles.
// Exécution dans le navigateur par ONNX Runtime Web : carte graphique (WebGPU) si possible, sinon processeur (plus lent).
// Le modèle (4,6 Mo) est servi par le site : public/models/realesr-general-x4v3.onnx.

export const SR_MODEL_URL = '/models/realesr-general-x4v3.onnx';
const ORT_VERSION = '1.23.2';
const ORT_DIST = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;

let ortPromise = null;
let sessionPromise = null;

async function loadOrt() {
  if (typeof window !== 'undefined' && window.__dabOrtSr) return window.__dabOrtSr; // tests automatisés
  ortPromise ??= import(/* @vite-ignore */ `${ORT_DIST}ort.webgpu.min.mjs`).then((mod) => {
    const ort = mod.default ?? mod;
    ort.env.wasm.wasmPaths = ORT_DIST;
    ort.env.wasm.numThreads = 1;
    return ort;
  }).catch((e) => { ortPromise = null; throw new Error(`Moteur d’IA non chargé (connexion ?) : ${e.message}`); });
  return ortPromise;
}

async function fetchModel(onProgress) {
  const res = await fetch(SR_MODEL_URL);
  if (!res.ok) throw new Error(`Modèle de netteté introuvable (${SR_MODEL_URL}) : déposez le fichier realesr-general-x4v3.onnx dans public/models/ du site.`);
  const total = Number(res.headers.get('content-length')) || 4_900_000;
  const reader = res.body?.getReader?.();
  if (!reader) return new Uint8Array(await res.arrayBuffer());
  const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    onProgress?.(Math.min(0.99, got / total));
  }
  const bytes = new Uint8Array(got);
  let o = 0; for (const c of chunks) { bytes.set(c, o); o += c.length; }
  return bytes;
}

/** Session chargée une fois : WebGPU si disponible, sinon WebAssembly */
async function loadSession(onProgress) {
  sessionPromise ??= (async () => {
    const ort = await loadOrt();
    const bytes = await fetchModel(onProgress);
    if (bytes.length < 500_000 || bytes[0] === 0x3c) throw new Error('Le fichier du modèle de netteté est invalide (page HTML ou fichier tronqué) : retéléchargez realesr-general-x4v3.onnx.');
    onProgress?.(1);
    const gpu = typeof navigator !== 'undefined' && !!navigator.gpu;
    if (gpu) {
      try { return { ort, gpu: true, session: await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'] }) }; } catch { /* carte graphique indisponible : processeur */ }
    }
    return { ort, gpu: false, session: await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] }) };
  })().catch((e) => { sessionPromise = null; throw e; });
  return sessionPromise;
}

const pause = () => new Promise((r) => setTimeout(r, 0));

/**
 * Image plus nette (pixels RGBA, taille w × h) à partir d'une source (canvas ou image).
 * onProgress({ phase: 'load' | 'run', value: 0…1, gpu }) ; cancelled() → true pour arrêter.
 * @returns {Promise<Uint8ClampedArray>}
 */
export async function aiSharpen(source, w, h, { onProgress, cancelled } = {}) {
  const { ort, gpu, session } = await loadSession((v) => onProgress?.({ phase: 'load', value: v }));
  // 1) photo réduite : 480 px de grand côté (carte graphique) ou 320 px (processeur, beaucoup plus lent)
  const maxIn = gpu ? 480 : 320;
  const k = Math.min(1, maxIn / Math.max(w, h));
  const iw = Math.max(1, Math.round(w * k)); const ih = Math.max(1, Math.round(h * k));
  const small = document.createElement('canvas'); small.width = iw; small.height = ih;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(source, 0, 0, iw, ih);
  const px = sctx.getImageData(0, 0, iw, ih).data;
  // 2) tuiles (bords recouverts pour éviter les coutures), agrandies par 4
  const T = gpu ? 256 : 128;
  const pad = 10;
  const step = T - 2 * pad;
  const ow = iw * 4; const oh = ih * 4;
  const out = new Uint8ClampedArray(ow * oh * 4);
  const tilesX = Math.ceil(iw / step); const tilesY = Math.ceil(ih / step);
  const total = tilesX * tilesY;
  let done = 0;
  const tile = new Float32Array(3 * T * T);
  for (let cy = 0; cy < ih; cy += step) {
    for (let cx = 0; cx < iw; cx += step) {
      if (cancelled?.()) throw new Error('Netteté IA annulée.');
      const x0 = cx - pad; const y0 = cy - pad;
      for (let y = 0; y < T; y += 1) {
        const sy = Math.min(ih - 1, Math.max(0, y0 + y));
        for (let x = 0; x < T; x += 1) {
          const sx = Math.min(iw - 1, Math.max(0, x0 + x));
          const i = (sy * iw + sx) * 4; const p = y * T + x;
          tile[p] = px[i] / 255; tile[T * T + p] = px[i + 1] / 255; tile[2 * T * T + p] = px[i + 2] / 255;
        }
      }
      const res = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', tile, [1, 3, T, T]) });
      const o = res[session.outputNames[0]].data; // [1, 3, 4T, 4T]
      const OT = T * 4; const plane = OT * OT;
      const coreW = Math.min(step, iw - cx); const coreH = Math.min(step, ih - cy);
      for (let y = 0; y < coreH * 4; y += 1) {
        const srcRow = (pad * 4 + y) * OT + pad * 4;
        const dstRow = ((cy * 4 + y) * ow + cx * 4) * 4;
        for (let x = 0; x < coreW * 4; x += 1) {
          const s = srcRow + x; const d = dstRow + x * 4;
          out[d] = o[s] * 255; out[d + 1] = o[plane + s] * 255; out[d + 2] = o[2 * plane + s] * 255; out[d + 3] = 255;
        }
      }
      done += 1;
      onProgress?.({ phase: 'run', value: done / total, gpu });
      await pause();
    }
  }
  // 3) retour à la taille de travail
  const big = document.createElement('canvas'); big.width = ow; big.height = oh;
  big.getContext('2d').putImageData(new ImageData(out, ow, oh), 0, 0);
  const fin = document.createElement('canvas'); fin.width = w; fin.height = h;
  const fctx = fin.getContext('2d', { willReadFrequently: true });
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(big, 0, 0, w, h);
  return fctx.getImageData(0, 0, w, h).data;
}

/** Netteté classique : pixels + amount × (pixels − flou), flou 3 × 3 appliqué deux fois. amount de 0 à 2. */
export function unsharp(data, w, h, amount) {
  const out = new Uint8ClampedArray(data);
  if (amount <= 0) return out;
  const blur = (src) => {
    const dst = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let r = 0; let g = 0; let b = 0; let n = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          const yy = Math.min(h - 1, Math.max(0, y + dy));
          for (let dx = -1; dx <= 1; dx += 1) {
            const xx = Math.min(w - 1, Math.max(0, x + dx));
            const i = (yy * w + xx) * (src.length === w * h * 4 ? 4 : 3);
            r += src[i]; g += src[i + 1]; b += src[i + 2]; n += 1;
          }
        }
        const o = (y * w + x) * 3; dst[o] = r / n; dst[o + 1] = g / n; dst[o + 2] = b / n;
      }
    }
    return dst;
  };
  const bl = blur(blur(data));
  for (let p = 0; p < w * h; p += 1) {
    for (let c = 0; c < 3; c += 1) out[p * 4 + c] = data[p * 4 + c] + amount * (data[p * 4 + c] - bl[p * 3 + c]);
  }
  return out;
}

/** Mélange original / IA (k de 0 à 1) */
export function mix(a, b, k) {
  const out = new Uint8ClampedArray(a.length);
  for (let i = 0; i < a.length; i += 1) out[i] = (i & 3) === 3 ? a[i] : a[i] * (1 - k) + b[i] * k;
  return out;
}
