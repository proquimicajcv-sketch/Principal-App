import { useEffect, useState } from 'react';
import {
  describeFileType,
  downloadDocumentFile,
  loadDocumentBlob,
} from '../lib/fileStorage';
import type { SharedFileRef } from '../types/board';

interface DocumentViewerModalProps {
  file: SharedFileRef | null;
  isFirebaseConnected: boolean;
  onClose: () => void;
}

function parseCsvRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 120)
    .map((line) => line.split(/[,;]/).map((cell) => cell.replace(/^"|"$/g, '').trim()));
}

export function DocumentViewerModal({
  file,
  isFirebaseConnected,
  onClose,
}: DocumentViewerModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [objectUrl, setObjectUrl] = useState('');
  const [textContent, setTextContent] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onClose]);

  useEffect(() => {
    if (!file) {
      setObjectUrl('');
      setTextContent('');
      setErrorMsg('');
      return;
    }

    let active = true;
    let createdUrl = '';

    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      setTextContent('');
      setObjectUrl('');

      try {
        const { blob, mimeType } = await loadDocumentBlob(file, isFirebaseConnected);
        if (!active) return;

        const info = describeFileType(file.name, mimeType || file.mimeType);
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);

        if (info.previewKind === 'text' || info.previewKind === 'csv') {
          const txt = await blob.text();
          if (active) {
            setTextContent(txt.slice(0, 120000));
          }
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'No se pudo cargar la vista previa del documento.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file, isFirebaseConnected]);

  if (!file) return null;

  const info = describeFileType(file.name, file.mimeType);
  const csvRows = info.previewKind === 'csv' && textContent ? parseCsvRows(textContent) : [];

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadDocumentFile(file, isFirebaseConnected);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo descargar el archivo.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-viewer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] rounded-[26px] bg-surface-container-high text-on-surface border border-outline-variant shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${info.accentBg} ${info.accentText}`}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {info.icon}
              </span>
            </div>
            <div className="min-w-0">
              <h2
                id="doc-viewer-title"
                className="font-headline text-[16px] leading-[22px] font-medium text-on-surface truncate"
              >
                {file.name}
              </h2>
              <p className="text-[11px] text-soft-lilac truncate">
                {info.label} · {file.sizeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft font-label text-[12px] font-medium transition-colors disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[17px] ${downloading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                {downloading ? 'progress_activity' : 'download'}
              </span>
              <span>{downloading ? 'Descargando...' : 'Descargar'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar visor de documento"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high text-soft-lilac hover:text-on-surface border border-outline-variant transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </header>

        {/* Preview Body */}
        <div className="flex-1 min-h-[320px] overflow-auto organic-scroll bg-surface/60 p-4 flex flex-col">
          {loading && (
            <div className="m-auto flex flex-col items-center gap-2 py-12 text-soft-lilac">
              <span className="material-symbols-outlined text-[32px] text-sage-green animate-spin">
                progress_activity
              </span>
              <p className="text-[13px] font-label">Cargando documento...</p>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="m-auto max-w-md text-center rounded-[20px] bg-[#93000A]/30 border border-[#FFB4AB]/35 p-6 flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[36px] text-[#FFB4AB]">error</span>
              <p className="text-[13px] text-[#FFDAD6]">{errorMsg}</p>
            </div>
          )}

          {!loading && !errorMsg && objectUrl && info.previewKind === 'pdf' && (
            <iframe
              src={objectUrl}
              title={file.name}
              className="w-full h-[68vh] rounded-[16px] border border-outline-variant bg-white"
            />
          )}

          {!loading && !errorMsg && objectUrl && info.previewKind === 'image' && (
            <div className="m-auto flex items-center justify-center">
              <img
                src={objectUrl}
                alt={file.name}
                className="max-w-full max-h-[68vh] object-contain rounded-[16px] shadow-lg"
              />
            </div>
          )}

          {!loading && !errorMsg && objectUrl && info.previewKind === 'audio' && (
            <div className="m-auto w-full max-w-md rounded-[20px] bg-surface-container p-6 border border-outline-variant flex flex-col items-center gap-4">
              <span className="material-symbols-outlined text-[42px] text-sage-green">
                audio_file
              </span>
              <audio src={objectUrl} controls className="w-full" />
            </div>
          )}

          {!loading && !errorMsg && objectUrl && info.previewKind === 'video' && (
            <div className="m-auto w-full flex items-center justify-center">
              <video
                src={objectUrl}
                controls
                className="max-w-full max-h-[68vh] rounded-[16px] bg-black"
              />
            </div>
          )}

          {!loading && !errorMsg && info.previewKind === 'csv' && csvRows.length > 0 && (
            <div className="overflow-auto rounded-[16px] border border-outline-variant bg-surface-container">
              <table className="w-full text-left border-collapse text-[12px]">
                <tbody>
                  {csvRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? 'bg-surface-container-high font-semibold text-sage-green border-b border-outline-variant'
                          : 'border-b border-outline-variant/40 text-on-surface/90'
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !errorMsg && info.previewKind === 'text' && (
            <pre className="w-full rounded-[16px] bg-surface-container border border-outline-variant p-4 font-mono text-[12px] leading-[19px] text-on-surface whitespace-pre-wrap break-words">
              {textContent || '(Archivo vacío)'}
            </pre>
          )}

          {!loading && !errorMsg && info.previewKind === 'download_only' && (
            <div className="m-auto max-w-md text-center rounded-[24px] bg-surface-container border border-outline-variant p-8 flex flex-col items-center gap-4">
              <div
                className={`w-16 h-16 rounded-[20px] flex items-center justify-center ${info.accentBg} ${info.accentText}`}
              >
                <span className="material-symbols-outlined text-[38px]" aria-hidden="true">
                  {info.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-headline text-[17px] font-medium text-on-surface break-words">
                  {file.name}
                </h3>
                <p className="text-[12px] text-soft-lilac">
                  {info.label} · {file.sizeLabel}
                </p>
              </div>
              <p className="text-[12px] leading-[18px] text-on-surface/80">
                Los archivos de tipo <strong>{info.shortTag}</strong> se abren directamente en tu
                dispositivo con PowerPoint, Word, Excel o tu programa predeterminado.
              </p>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft font-label text-[13px] font-medium shadow-md transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  download
                </span>
                <span>{downloading ? 'Descargando...' : 'Descargar archivo'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
