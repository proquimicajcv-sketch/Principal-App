import { useEffect } from 'react';

interface ImageLightboxProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar vista ampliada"
          className="self-end inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:bg-primary-soft hover:text-on-primary-soft transition-colors"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            close
          </span>
        </button>

        <img
          src={src}
          alt={alt || 'Imagen ampliada'}
          referrerPolicy="no-referrer"
          className="max-h-[78vh] max-w-full rounded-[20px] border border-sage-green/50 shadow-2xl object-contain bg-surface-container"
        />

        {alt && (
          <p className="font-body text-[12px] text-soft-lilac text-center max-w-xl">
            {alt}
          </p>
        )}
      </div>
    </div>
  );
}
