/**
 * Client-side image compression (Canvas). Only JPEG/PNG; videos and files
 * under 1 MB are returned untouched. Never returns a larger file than the
 * original, and falls back to the original on any failure.
 */

const SKIP_BELOW = 1024 * 1024;
const TARGET_BYTES = 4 * 1024 * 1024;
const MAX_WIDTH = 1920;

const loadBitmap = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image could not be read'));
    };
    img.src = url;
  });

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export async function compressImage(file) {
  try {
    if (!file || !['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) return file;
    if (file.size < SKIP_BELOW) return file;

    const img = await loadBitmap(file);
    const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Re-encode as JPEG, lowering quality until under the target size.
    let blob = null;
    for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      blob = await toBlob(canvas, 'image/jpeg', quality);
      if (blob && blob.size <= TARGET_BYTES) break;
    }
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}

export default compressImage;
