// Détourage par IA (outil du back-office) : modèle U²-Net-p (« objet principal » d'une image, licence Apache 2.0),
// exécuté dans le navigateur par ONNX Runtime Web (licence MIT). Rien n'est envoyé à un service extérieur.
//  - le modèle (4,6 Mo) est servi par le site lui-même : public/models/u2netp.onnx ;
//  - le moteur est chargé à la première utilisation depuis le CDN jsDelivr (version figée), uniquement dans le back-office.
// Prétraitement identique à rembg : image 320 × 320, valeurs divisées par le maximum, puis moyenne / écart-type ImageNet ;
// sortie ramenée entre 0 et 1, puis agrandie à la taille de la photo.

export const MODEL_URL = '/models/u2netp.onnx';
const ORT_VERSION = '1.23.2';
const ORT_DIST = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const SIZE = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

let ortPromise = null;
let sessionPromise = null;

async function loadOrt() {
  if (typeof window !== 'undefined' && window.__dabOrt) return window.__dabOrt; // tests automatisés
  ortPromise ??= import(/* @vite-ignore */ `${ORT_DIST}ort.wasm.min.mjs`).then((mod) => {
    const ort = mod.default ?? mod;
    ort.env.wasm.wasmPaths = ORT_DIST; // fichiers .wasm / .mjs du moteur, même version
    ort.env.wasm.numThreads = 1;       // pas besoin d'en-têtes d'isolation spéciaux sur l'hébergement
    return ort;
  }).catch((e) => { ortPromise = null; throw new Error(`Moteur d’IA non chargé (connexion ?) : ${e.message}`); });
  return ortPromise;
}

/** Charge le modèle une seule fois (progression : onProgress(0…1)) */
async function loadSession(onProgress) {
  sessionPromise ??= (async () => {
    const ort = await loadOrt();
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`Modèle d’IA introuvable (${MODEL_URL}) : déposez le fichier u2netp.onnx dans public/models/ du site.`);
    const total = Number(res.headers.get('content-length')) || 4_600_000;
    let bytes;
    if (res.body?.getReader) {
      const reader = res.body.getReader();
      const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        onProgress?.(Math.min(0.99, got / total));
      }
      bytes = new Uint8Array(got);
      let o = 0; for (const c of chunks) { bytes.set(c, o); o += c.length; }
    } else {
      bytes = new Uint8Array(await res.arrayBuffer());
    }
    if (bytes.length < 100_000 || bytes[0] === 0x3c) throw new Error('Le fichier du modèle d’IA est invalide (page HTML ou fichier tronqué) : retéléchargez u2netp.onnx.');
    onProgress?.(1);
    return { ort, session: await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }) };
  })().catch((e) => { sessionPromise = null; throw e; });
  return sessionPromise;
}

/**
 * Probabilité « sujet » pour chaque pixel d'une image (canvas ou image chargée), à la taille w × h demandée.
 * @returns {Promise<Float32Array>} valeurs de 0 (fond) à 1 (galet)
 */
export async function aiProbability(source, w, h, onProgress) {
  const { ort, session } = await loadSession(onProgress);
  // image réduite à 320 × 320
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, SIZE, SIZE);
  const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
  let max = 1e-6;
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
  const plane = SIZE * SIZE;
  const input = new Float32Array(3 * plane);
  for (let p = 0; p < plane; p += 1) {
    for (let ch = 0; ch < 3; ch += 1) input[ch * plane + p] = (px[p * 4 + ch] / max - MEAN[ch]) / STD[ch];
  }
  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) };
  const out = await session.run(feeds);
  const pred = out[session.outputNames[0]].data; // [1, 1, 320, 320]
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < plane; i += 1) { if (pred[i] < lo) lo = pred[i]; if (pred[i] > hi) hi = pred[i]; }
  const span = hi - lo || 1;
  // agrandissement bilinéaire à la taille de travail
  const prob = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const fy = Math.min(SIZE - 1, Math.max(0, ((y + 0.5) / h) * SIZE - 0.5));
    const y0 = Math.floor(fy); const y1 = Math.min(SIZE - 1, y0 + 1); const ty = fy - y0;
    for (let x = 0; x < w; x += 1) {
      const fx = Math.min(SIZE - 1, Math.max(0, ((x + 0.5) / w) * SIZE - 0.5));
      const x0 = Math.floor(fx); const x1 = Math.min(SIZE - 1, x0 + 1); const tx = fx - x0;
      const v = (pred[y0 * SIZE + x0] * (1 - tx) + pred[y0 * SIZE + x1] * tx) * (1 - ty) + (pred[y1 * SIZE + x0] * (1 - tx) + pred[y1 * SIZE + x1] * tx) * ty;
      prob[y * w + x] = (v - lo) / span;
    }
  }
  return prob;
}

/** Masque binaire (1 = garder) à partir des probabilités et d'un seuil (0,05 à 0,95) */
export function maskFromProbability(prob, threshold) {
  const m = new Uint8Array(prob.length);
  for (let i = 0; i < prob.length; i += 1) m[i] = prob[i] >= threshold ? 1 : 0;
  return m;
}
