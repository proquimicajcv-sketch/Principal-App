import { useState } from 'react';
import { describeFileType, downloadDocumentFile } from '../lib/fileStorage';
import type { SharedFileRef } from '../types/board';

interface DocumentCardProps {
  file?: SharedFileRef;
  legacyFileName?: string;
  isFirebaseConnected: boolean;
  variant?: 'dark' | 'light';
  onPreview?: (file: SharedFileRef) => void;
  onRemove?: () => void;
}

export function DocumentCard({
  file,
  legacyFileName,
  isFirebaseConnected,
  variant = 'dark',
  onPreview,
  onRemove,
}: DocumentCardProps) {
  const [downloading, setDownloading] = useState(false);
  const [errorText, setErrorText] = useState('');

  const fileName = file?.name || legacyFileName || 'Documento';
  const info = describeFileType(fileName, file?.mimeType);
  const isLight = variant === 'light';

  const handleDownload = async () => {
    if (!file || downloading) return;
    setDownloading(true);
    setErrorText('');
    try {
      await downloadDocumentFile(file, isFirebaseConnected);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'No se pudo descargar el archivo.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className={`rounded-[14px] border p-2.5 flex flex-col gap-2 transition-colors ${
        isLight
          ? 'bg-white/95 border-sage-green/70 text-on-pebble-card'
          : 'bg-[#262330]/92 border-white/15 text-on-surface'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${
            isLight ? 'bg-deep-purple/10 text-deep-purple' : `${info.accentBg} ${info.accentText}`
          }`}
        >
          <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
            {info.icon}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            title={fileName}
            className={`font-title text-[12px] leading-[16px] font-medium truncate ${
              isLight ? 'text-on-pebble-card' : 'text-on-surface'
            }`}
          >
            {fileName}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span
              className={`px-1.5 py-0.5 rounded-md font-mono text-[9px] font-semibold uppercase ${
                isLight
                  ? 'bg-deep-purple/10 text-deep-purple'
                  : `${info.accentBg} ${info.accentText}`
              }`}
            >
              {info.shortTag}
            </span>
            <span
              className={`text-[10px] truncate ${
                isLight ? 'text-pebble-muted' : 'text-soft-lilac'
              }`}
            >
              {file?.sizeLabel ? `${info.label} · ${file.sizeLabel}` : info.label}
            </span>
          </div>
        </div>

        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            title="Quitar documento"
            aria-label={`Quitar ${fileName}`}
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
              isLight
                ? 'text-pebble-muted hover:text-[#9E2A2B] hover:bg-black/5'
                : 'text-soft-lilac hover:text-[#FFB4AB] hover:bg-white/10'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        )}
      </div>

      {file ? (
        <div className="flex items-center gap-1.5 pt-0.5">
          {onPreview && (
            <button
              type="button"
              onClick={() => onPreview(file)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-label text-[11px] font-medium transition-colors ${
                isLight
                  ? 'bg-primary/12 text-deep-purple hover:bg-primary/20'
                  : 'bg-white/10 text-on-surface hover:bg-white/20'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                visibility
              </span>
              <span>Ver</span>
            </button>
          )}
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-label text-[11px] font-medium transition-colors disabled:opacity-60 ${
              isLight
                ? 'bg-primary text-on-primary hover:bg-deep-purple'
                : 'bg-secondary text-on-secondary hover:bg-primary-soft'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[15px] ${downloading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              {downloading ? 'progress_activity' : 'download'}
            </span>
            <span>{downloading ? 'Descargando...' : 'Descargar'}</span>
          </button>
        </div>
      ) : (
        <p className={`text-[10px] ${isLight ? 'text-pebble-muted' : 'text-soft-lilac/80'}`}>
          Adjunto anterior (solo nombre). Vuelve a subir el documento para visualizarlo o descargarlo.
        </p>
      )}

      {errorText && (
        <p className="text-[10px] text-[#FFB4AB] bg-[#93000A]/30 rounded-[8px] px-2 py-1">
          {errorText}
        </p>
      )}
    </div>
  );
}
