import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import type { SharedFileRef } from '../types/board';
import { db, WORKSPACE_ID } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';

const IDB_NAME = 'secundaria_documents_db_v1';
const IDB_STORE = 'files';

export const MAX_CLOUD_FILE_BYTES = 7.5 * 1024 * 1024; // 7.5 MB (fits cleanly in <= 22 Firestore chunks)
export const MAX_LOCAL_FILE_BYTES = 20 * 1024 * 1024; // 20 MB in IndexedDB
const CHUNK_BASE64_LEN = 480000; // ~360 KB raw per Firestore chunk doc (well under 1 MB limit)

export type FilePreviewKind =
  | 'pdf'
  | 'image'
  | 'text'
  | 'csv'
  | 'audio'
  | 'video'
  | 'download_only';

export interface FileTypeDescriptor {
  label: string;
  shortTag: string;
  icon: string;
  accentBg: string;
  accentText: string;
  previewKind: FilePreviewKind;
}

interface StoredIdbRecord {
  fileId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  savedAt: number;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function describeFileType(name: string, mimeType = ''): FileTypeDescriptor {
  const lowerName = (name || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.split('.').pop() || '' : '';

  if (ext === 'pdf' || lowerMime === 'application/pdf') {
    return {
      label: 'Documento PDF',
      shortTag: 'PDF',
      icon: 'picture_as_pdf',
      accentBg: 'bg-[#D93025]/20',
      accentText: 'text-[#F28B82]',
      previewKind: 'pdf',
    };
  }
  if (
    ext === 'pptx' ||
    ext === 'ppt' ||
    ext === 'ppsx' ||
    lowerMime.includes('presentation') ||
    lowerMime.includes('powerpoint')
  ) {
    return {
      label: 'Presentación PowerPoint',
      shortTag: ext.toUpperCase() || 'PPTX',
      icon: 'slideshow',
      accentBg: 'bg-[#E67C23]/20',
      accentText: 'text-[#FFB77C]',
      previewKind: 'download_only',
    };
  }
  if (
    ext === 'docx' ||
    ext === 'doc' ||
    ext === 'odt' ||
    ext === 'rtf' ||
    lowerMime.includes('wordprocessingml') ||
    lowerMime.includes('msword')
  ) {
    return {
      label: 'Documento Word',
      shortTag: ext.toUpperCase() || 'DOCX',
      icon: 'description',
      accentBg: 'bg-[#2B6CB0]/25',
      accentText: 'text-[#8AB4F8]',
      previewKind: 'download_only',
    };
  }
  if (
    ext === 'xlsx' ||
    ext === 'xls' ||
    ext === 'ods' ||
    lowerMime.includes('spreadsheet') ||
    lowerMime.includes('excel')
  ) {
    return {
      label: 'Hoja de cálculo Excel',
      shortTag: ext.toUpperCase() || 'XLSX',
      icon: 'table_chart',
      accentBg: 'bg-[#188038]/25',
      accentText: 'text-[#81C995]',
      previewKind: 'download_only',
    };
  }
  if (ext === 'csv' || lowerMime === 'text/csv') {
    return {
      label: 'Tabla CSV',
      shortTag: 'CSV',
      icon: 'table_view',
      accentBg: 'bg-[#188038]/25',
      accentText: 'text-[#81C995]',
      previewKind: 'csv',
    };
  }
  if (
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext) ||
    lowerMime.startsWith('image/')
  ) {
    return {
      label: 'Imagen',
      shortTag: ext.toUpperCase() || 'IMG',
      icon: 'image',
      accentBg: 'bg-[#7A5AF8]/20',
      accentText: 'text-[#CBB5FF]',
      previewKind: 'image',
    };
  }
  if (
    ['txt', 'md', 'json', 'xml', 'log', 'ini', 'yaml', 'yml'].includes(ext) ||
    lowerMime.startsWith('text/')
  ) {
    return {
      label: 'Documento de texto',
      shortTag: ext.toUpperCase() || 'TXT',
      icon: 'article',
      accentBg: 'bg-[#6D5F8A]/30',
      accentText: 'text-[#D6C7F7]',
      previewKind: 'text',
    };
  }
  if (
    ['mp3', 'wav', 'm4a', 'ogg', 'webm', 'aac'].includes(ext) ||
    lowerMime.startsWith('audio/')
  ) {
    return {
      label: 'Archivo de audio',
      shortTag: ext.toUpperCase() || 'AUDIO',
      icon: 'audio_file',
      accentBg: 'bg-[#A160B8]/25',
      accentText: 'text-[#E5B8F4]',
      previewKind: 'audio',
    };
  }
  if (['mp4', 'mov', 'mkv', 'avi', 'ogv'].includes(ext) || lowerMime.startsWith('video/')) {
    return {
      label: 'Video',
      shortTag: ext.toUpperCase() || 'VIDEO',
      icon: 'video_file',
      accentBg: 'bg-[#A160B8]/25',
      accentText: 'text-[#E5B8F4]',
      previewKind: 'video',
    };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || lowerMime.includes('zip')) {
    return {
      label: 'Archivo comprimido',
      shortTag: ext.toUpperCase() || 'ZIP',
      icon: 'folder_zip',
      accentBg: 'bg-[#D69E2E]/25',
      accentText: 'text-[#FBD38D]',
      previewKind: 'download_only',
    };
  }

  return {
    label: ext ? `Archivo .${ext.toUpperCase()}` : 'Documento adjunto',
    shortTag: ext ? ext.toUpperCase().slice(0, 5) : 'DOC',
    icon: 'draft',
    accentBg: 'bg-white/15',
    accentText: 'text-sage-green',
    previewKind: 'download_only',
  };
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(IDB_STORE)) {
        database.createObjectStore(IDB_STORE, { keyPath: 'fileId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir el almacenamiento local.'));
  });
}

async function putBlobInIdb(record: StoredIdbRecord): Promise<void> {
  try {
    const database = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  } catch {
    // Non-fatal if browser blocks IndexedDB (e.g. strict private mode)
  }
}

async function getBlobFromIdb(fileId: string): Promise<StoredIdbRecord | null> {
  try {
    const database = await openIdb();
    const record = await new Promise<StoredIdbRecord | null>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(fileId);
      req.onsuccess = () => resolve((req.result as StoredIdbRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    database.close();
    return record;
  } catch {
    return null;
  }
}

function fileToBase64Raw(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(blob);
  });
}

function base64RawToBlob(base64: string, mimeType: string): Blob {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

export async function uploadDocumentFile(
  file: File,
  options: { isFirebaseConnected: boolean; uploadedBy: string }
): Promise<SharedFileRef> {
  const maxBytes = options.isFirebaseConnected ? MAX_CLOUD_FILE_BYTES : MAX_LOCAL_FILE_BYTES;
  if (file.size > maxBytes) {
    const limitLabel = formatFileSize(maxBytes);
    throw new Error(
      `El archivo "${file.name}" pesa ${formatFileSize(file.size)} y supera el límite directo de ${limitLabel}. Para archivos más grandes, súbelo a Google Drive y pega el enlace.`
    );
  }

  const fileId = `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = (file.name || 'documento').trim().slice(0, 140);
  const mimeType = (file.type || 'application/octet-stream').slice(0, 120);
  const sizeBytes = file.size;
  const sizeLabel = formatFileSize(sizeBytes);

  // Always cache locally in IndexedDB for instant offline viewing & downloading
  await putBlobInIdb({
    fileId,
    name: cleanName,
    mimeType,
    sizeBytes,
    blob: file,
    savedAt: Date.now(),
  });

  if (options.isFirebaseConnected) {
    const base64 = await fileToBase64Raw(file);
    const totalChunks = Math.max(1, Math.ceil(base64.length / CHUNK_BASE64_LEN));
    if (totalChunks > 22) {
      throw new Error(
        `El archivo es demasiado grande para sincronización directa. Compártelo como enlace de Google Drive.`
      );
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'files', fileId), {
      workspaceId: WORKSPACE_ID,
      name: cleanName,
      mimeType,
      sizeBytes,
      chunkCount: totalChunks,
      uploadedBy: options.uploadedBy,
      createdAt: serverTimestamp(),
    });

    for (let i = 0; i < totalChunks; i++) {
      const slice = base64.slice(i * CHUNK_BASE64_LEN, (i + 1) * CHUNK_BASE64_LEN);
      batch.set(doc(collection(db, 'files', fileId, 'chunks'), `c_${i}`), {
        workspaceId: WORKSPACE_ID,
        fileId,
        index: i,
        data: slice,
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `files/${fileId}`);
    }
  }

  return {
    fileId,
    name: cleanName,
    mimeType,
    sizeBytes,
    sizeLabel,
  };
}

export async function loadDocumentBlob(
  fileRef: SharedFileRef,
  isFirebaseConnected: boolean
): Promise<{ blob: Blob; name: string; mimeType: string }> {
  // 1. Check fast local IndexedDB cache first
  const cached = await getBlobFromIdb(fileRef.fileId);
  if (cached && cached.blob) {
    return {
      blob: cached.blob,
      name: cached.name || fileRef.name,
      mimeType: cached.mimeType || fileRef.mimeType || cached.blob.type,
    };
  }

  // 2. Otherwise fetch from Firestore chunks
  if (isFirebaseConnected) {
    try {
      const metaSnap = await getDoc(doc(db, 'files', fileRef.fileId));
      if (!metaSnap.exists()) {
        throw new Error('Este documento ya no está disponible en el servidor.');
      }
      const meta = metaSnap.data();
      const chunksSnap = await getDocs(collection(db, 'files', fileRef.fileId, 'chunks'));
      const ordered = chunksSnap.docs
        .map((d) => ({
          index: Number(d.data().index ?? 0),
          data: String(d.data().data ?? ''),
        }))
        .sort((a, b) => a.index - b.index);

      const fullBase64 = ordered.map((c) => c.data).join('');
      const mimeType = String(meta.mimeType || fileRef.mimeType || 'application/octet-stream');
      const name = String(meta.name || fileRef.name || 'documento');
      const blob = base64RawToBlob(fullBase64, mimeType);

      // Cache in IndexedDB for future instant opens
      await putBlobInIdb({
        fileId: fileRef.fileId,
        name,
        mimeType,
        sizeBytes: blob.size,
        blob,
        savedAt: Date.now(),
      });

      return { blob, name, mimeType };
    } catch (error) {
      if (error instanceof Error && error.message.includes('ya no está disponible')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.GET, `files/${fileRef.fileId}`);
    }
  }

  throw new Error(
    'Este documento fue guardado en otro dispositivo en modo local. Inicia sesión con Firebase o vuelve a subir el archivo.'
  );
}

export async function downloadDocumentFile(
  fileRef: SharedFileRef,
  isFirebaseConnected: boolean
): Promise<void> {
  const { blob, name } = await loadDocumentBlob(fileRef, isFirebaseConnected);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = name || fileRef.name || 'documento';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
