import { useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Instalar aplicación para uso sin conexión"
        className="inline-flex items-center justify-center gap-1.5 h-9 md:h-10 px-3 rounded-full bg-surface-container text-sage-green border border-sage-green/60 font-label text-[12px] font-medium hover:bg-secondary hover:text-on-secondary transition-colors whitespace-nowrap shrink-0"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          download
        </span>
        <span className="hidden sm:inline">Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Instalar en iPhone / iPad"
          className="inline-flex items-center justify-center gap-1.5 h-9 md:h-10 px-3 rounded-full bg-surface-container text-sage-green border border-sage-green/60 font-label text-[12px] font-medium hover:bg-secondary hover:text-on-secondary transition-colors whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            ios_share
          </span>
          <span className="hidden sm:inline">Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-mauve-slate/75 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[24px] bg-surface-container-high border border-outline-variant p-6 shadow-2xl text-on-surface"
            >
              <h3 className="font-headline text-[18px] font-medium">
                Instalar en iPhone / iPad
              </h3>
              <p className="mt-2 font-body text-[13px] leading-[20px] text-soft-lilac">
                1. Toca el botón <strong className="text-on-surface">Compartir</strong> en la barra de Safari.
                <br />
                2. Desliza y elige <strong className="text-on-surface">Agregar a pantalla de inicio</strong> para usar el tablero incluso sin conexión.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-full bg-primary-soft py-2 text-[13px] font-label font-medium text-on-primary-soft hover:bg-sage-green transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-secondary-container text-on-secondary-container border border-sage-green/60 px-4 py-2 text-[12px] font-label shadow-lg"
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        cloud_off
      </span>
      <span>Modo sin conexión — Los cambios se sincronizarán al reconectar</span>
    </div>
  );
}
