export const MAX_AUDIO_RECORDING_SEC = 45;
export const MAX_AUDIO_DATA_URL_LENGTH = 500000;
export const MAX_AUDIO_FILE_BYTES = 360 * 1024; // ~480 KB base64, safely under Firestore limits

const PREFERRED_AUDIO_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/webm',
];

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : 'audio/webm';
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function getSupportedAudioMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return '';
  }
  for (const mime of PREFERRED_AUDIO_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore unsupported probe
    }
  }
  return '';
}

export function isValidAudioUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_AUDIO_DATA_URL_LENGTH + 20000) return false;
  if (/^data:audio\/[a-zA-Z0-9.+-]+(?:;[a-zA-Z0-9=._+-]+)*;base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatAudioDuration(seconds?: number): string {
  const safe = Number.isFinite(seconds) && (seconds ?? 0) >= 0 ? Math.round(seconds ?? 0) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer el archivo de audio.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al procesar la nota de voz.'));
    reader.readAsDataURL(blob);
  });
}

export function probeAudioDuration(audioUrl: string): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(0);
      return;
    }
    const audio = new Audio();
    let settled = false;
    const finish = (val: number) => {
      if (settled) return;
      settled = true;
      audio.src = '';
      resolve(Number.isFinite(val) && val > 0 ? Math.min(600, Math.round(val)) : 0);
    };

    const timer = window.setTimeout(() => finish(0), 2500);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      if (audio.duration === Infinity) {
        // Chrome WebM quirk: seek to large number to resolve duration
        audio.currentTime = 1e6;
        audio.ontimeupdate = () => {
          audio.ontimeupdate = null;
          finish(audio.duration);
        };
      } else {
        finish(audio.duration);
      }
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = audioUrl;
  });
}

export async function processUploadedAudioFile(
  file: File
): Promise<{ audioUrl: string; durationSec: number }> {
  if (!file.type.startsWith('audio/')) {
    throw new Error('Selecciona un archivo de audio válido (MP3, M4A, OGG, WAV o WEBM).');
  }
  if (file.size > MAX_AUDIO_FILE_BYTES) {
    throw new Error(
      'El archivo de audio supera el límite de 360 KB. Graba una nota de voz directa o usa un audio más corto.'
    );
  }
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
    throw new Error('El audio es demasiado grande para enviarse en el chat.');
  }
  const durationSec = await probeAudioDuration(dataUrl);
  return {
    audioUrl: dataUrl,
    durationSec: durationSec || 1,
  };
}
