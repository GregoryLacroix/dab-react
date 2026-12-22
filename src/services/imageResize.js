// Réduit une photo AVANT l'envoi (un téléphone produit des photos de 4000×3000 px et 5 à 10 Mo) : envoi bien plus rapide en 4G,
// et l'API n'a pas à décoder une image énorme. Le serveur ramène de toute façon les photos à 1600 px (ImageOptimizer::MAX_SIDE) :
// envoyer plus grand ne servirait à rien. Les GIF et les navigateurs sans createImageBitmap : fichier tel quel.
export const UPLOAD_MAX_SIDE = 1600;

export async function shrinkImage(file, maxSide = UPLOAD_MAX_SIDE, quality = 0.85) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) || typeof createImageBitmap !== 'function') return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // redresse les photos de téléphone
  } catch {
    return file;
  }
  const { width, height } = bitmap;
  const long = Math.max(width, height);
  const heic = /hei[cf]/.test(file.type);
  if (!heic && long <= maxSide && file.size <= 1024 * 1024) { bitmap.close?.(); return file; } // déjà léger

  const ratio = Math.min(1, maxSide / long);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'; // PNG : on garde la transparence
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob || (!heic && blob.size >= file.size)) return file; // aucun gain : on garde l'original
  return new File([blob], `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.${type === 'image/png' ? 'png' : 'jpg'}`, { type });
}

/** Photo HEIC (format Apple, parfois Android) que ce navigateur n'a pas su convertir : le site ne pourrait pas l'afficher */
export const isUnreadablePhoto = (file) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');

/** « 4,2 Mo », « 380 Ko » */
export const formatBytes = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
