/**
 * Utilities for real-time image URL detection and client-side image compression
 * so uploaded images stay well below Firestore document size limits and work offline.
 */

const IMAGE_URL_REGEX =
  /(https?:\/\/[^\s"'<>]+(?:\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?[^\s"'<>]*)?|(?:lh3\.googleusercontent\.com|firebasestorage\.googleapis\.com|i\.imgur\.com|images\.pexels\.com|cdn\.[^\s"'<>]+)\/[^\s"'<>]+))/i;

const GENERIC_URL_REGEX = /(https?:\/\/[^\s"'<>]+)/i;

export function extractImageUrlFromText(text: string): string | null {
  const direct = text.match(IMAGE_URL_REGEX);
  if (direct?.[1]) return direct[1];
  return null;
}

export function isLikelyImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return IMAGE_URL_REGEX.test(trimmed) || GENERIC_URL_REGEX.test(trimmed);
}

export function compressImageFileToDataUrl(file: File, maxDimension = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height / width) * maxDimension);
            width = maxDimension;
          } else {
            width = Math.round((width / height) * maxDimension);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexto gráfico no disponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        // Ensure well within 200KB blueprint limit
        if (dataUrl.length > 200000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (dataUrl.length > 215000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(width * 0.65);
          smallCanvas.height = Math.round(height * 0.65);
          const sctx = smallCanvas.getContext('2d');
          if (sctx) {
            sctx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
            dataUrl = smallCanvas.toDataURL('image/jpeg', 0.55);
          }
        }
        resolve(dataUrl);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      } else {
        reject(new Error('Lectura de imagen inesperada.'));
      }
    };
    reader.readAsDataURL(file);
  });
}
