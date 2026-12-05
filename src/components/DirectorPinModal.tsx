import { useEffect, useState, type FormEvent } from 'react';

interface DirectorPinModalProps {
  open: boolean;
  actionDescription: string;
  expectedPin: string;
  onClose: () => void;
  onVerified: () => void;
}

export function DirectorPinModal({
  open,
  actionDescription,
  expectedPin,
  onClose,
  onVerified,
}: DirectorPinModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPinInput('');
    setError('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) {
      setError('Ingresa el código de Directora para continuar.');
      return;
    }
    if (cleaned !== expectedPin) {
      setError('Código incorrecto. Solo la Directora puede editar o borrar hilos.');
      setPinInput('');
      return;
    }
    setError('');
    onVerified();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-mauve-slate/75 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="director-pin-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-primary/20 text-sage-green flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                lock
              </span>
            </div>
            <div>
              <h2 id="director-pin-title" className="font-headline text-[17px] font-semibold">
                Código de Directora
              </h2>
              <p className="text-[11px] text-soft-lilac">Lic. Dhylana Céspedes · Moderación</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar verificación"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <p className="font-body text-[12px] leading-[18px] text-on-surface-container">
          Para <strong>{actionDescription}</strong>, ingresa tu código de seguridad de Directora.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="director-pin-input" className="font-label text-[11px] text-soft-lilac">
              Código personal (puedes cambiarlo en Mi Perfil)
            </label>
            <input
              id="director-pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ingresa tu código..."
              className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2.5 text-center font-mono text-[18px] tracking-[0.35em] text-on-surface placeholder:tracking-normal placeholder:text-[13px] placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-[12px] text-[#FFB4AB] bg-[#93000A]/30 border border-[#FFB4AB]/30 rounded-[14px] px-3 py-2">
              {error}
            </p>
          )}

          {expectedPin === '1111' && (
            <p className="text-[11px] text-soft-lilac/85">
              Código temporal inicial: <span className="font-mono text-sage-green font-semibold">1111</span>. Cámbialo cuando gustes desde <strong>Mi Perfil</strong>.
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-surface-container text-on-surface font-label text-[13px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors"
            >
              Verificar código
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
