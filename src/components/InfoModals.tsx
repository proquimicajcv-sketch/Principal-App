import { useEffect } from 'react';
import { GENERAL_COORDINATOR_NAME, GENERAL_COORDINATOR_TITLE } from '../data/initialData';

interface HelpModalProps {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
}

export function HelpModal({ open, isAdmin, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-mauve-slate/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 max-w-md w-full shadow-2xl flex flex-col gap-4"
      >
        <header className="flex items-center justify-between pb-3 border-b border-outline-variant">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-sage-green text-[22px]" aria-hidden="true">
              local_florist
            </span>
            <div>
              <h2 id="help-modal-title" className="font-headline text-[18px] font-medium">
                Guía del Tablero Orgánico
              </h2>
              <p className="text-[11px] text-soft-lilac">
                {GENERAL_COORDINATOR_NAME} · {GENERAL_COORDINATOR_TITLE}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ayuda"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <ul className="flex flex-col gap-3 text-[13px] leading-[20px] text-on-surface">
          <li className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-sage-green text-[18px] mt-0.5" aria-hidden="true">
              sync
            </span>
            <span>
              <strong>Tiempo real y sin conexión:</strong> Mensajes, tarjetas e imágenes se sincronizan al instante y siguen disponibles sin internet.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-soft-lilac text-[18px] mt-0.5" aria-hidden="true">
              add_photo_alternate
            </span>
            <span>
              <strong>Imágenes en vivo:</strong> Pega cualquier URL de imagen o sube fotos en el chat global o en el hilo de cada tarea para verlas en tiempo real.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-sage-green text-[18px] mt-0.5" aria-hidden="true">
              palette
            </span>
            <span>
              <strong>Mi Perfil:</strong> Toca tu foto en la esquina superior derecha para personalizar tu avatar, colores, intensidad de lavanda y burbujas de chat.
            </span>
          </li>
          {isAdmin && (
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-soft-lilac text-[18px] mt-0.5" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>
                <strong>Coordinación General:</strong> Desde el botón de equipo puedes crear nuevos roles, agregar correos y asignar rangos o tareas.
              </span>
            </li>
          )}
        </ul>

        <div className="flex justify-end pt-3 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-primary-soft text-on-primary-soft text-[13px] font-label font-medium hover:bg-sage-green transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
