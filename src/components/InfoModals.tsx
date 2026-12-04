import { useEffect } from 'react';
import { TEAM } from '../data/initialData';
import type { TeamMemberId } from '../types/board';
import { Avatar } from './Avatar';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onResetDemo: () => void;
}

export function HelpModal({ open, onClose, onResetDemo }: HelpModalProps) {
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
            <h2 id="help-modal-title" className="font-headline text-[18px] font-medium">
              Guía del Tablero Orgánico
            </h2>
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
              touch_app
            </span>
            <span>
              Haz clic en cualquier tarjeta pebble para abrir su detalle, marcar hitos de coordinación y conversar en su hilo dedicado.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-soft-lilac text-[18px] mt-0.5" aria-hidden="true">
              drag_indicator
            </span>
            <span>
              Arrastra una tarjeta entre columnas o usa el botón de avance dentro del detalle para moverla de etapa.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-sage-green text-[18px] mt-0.5" aria-hidden="true">
              forum
            </span>
            <span>
              Abre el <strong>Canal de Coordinación</strong> para enviar avisos rápidos o fijar anuncios generales al equipo directivo.
            </span>
          </li>
        </ul>

        <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
            }}
            className="px-4 py-2 rounded-full bg-surface-container text-soft-lilac text-[12px] font-label hover:text-on-surface transition-colors"
          >
            Restaurar datos iniciales
          </button>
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

interface TeamInfoModalProps {
  open: boolean;
  currentUserId: TeamMemberId;
  onSelectUser: (id: TeamMemberId) => void;
  onClose: () => void;
}

export function TeamInfoModal({
  open,
  currentUserId,
  onSelectUser,
  onClose,
}: TeamInfoModalProps) {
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
        aria-labelledby="team-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 max-w-md w-full shadow-2xl flex flex-col gap-4"
      >
        <header className="flex items-center justify-between pb-3 border-b border-outline-variant">
          <div>
            <h2 id="team-modal-title" className="font-headline text-[18px] font-medium">
              Equipo Directivo
            </h2>
            <p className="text-[12px] text-soft-lilac">
              Selecciona con qué perfil participar en los hilos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar directorio"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex flex-col gap-2">
          {Object.values(TEAM).map((member) => {
            const active = member.id === currentUserId;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  onSelectUser(member.id);
                  onClose();
                }}
                className={`flex items-center justify-between gap-3 p-3 rounded-[18px] border text-left transition-colors ${
                  active
                    ? 'bg-secondary text-on-secondary border-secondary'
                    : 'bg-surface-container text-on-surface border-outline-variant hover:bg-surface'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar
                    member={member}
                    sizeClass="w-10 h-10"
                    borderClass={active ? 'border-2 border-pebble-card' : 'border border-soft-lilac'}
                  />
                  <div>
                    <p className="font-title text-[14px] font-medium">{member.name}</p>
                    <p
                      className={`text-[12px] ${
                        active ? 'text-on-secondary/80' : 'text-soft-lilac'
                      }`}
                    >
                      {member.role} · {member.handle}
                    </p>
                  </div>
                </div>
                {active && (
                  <span className="material-symbols-outlined material-symbols-filled text-[20px]" aria-hidden="true">
                    check_circle
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
