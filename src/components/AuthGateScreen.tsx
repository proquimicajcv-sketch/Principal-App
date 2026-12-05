import {
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_NAME,
  GENERAL_COORDINATOR_TITLE,
} from '../data/initialData';
import type { MemberProfile } from '../types/board';
import { Avatar } from './Avatar';
import { LavenderBackdrop } from './LavenderBackdrop';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';

interface AuthGateScreenProps {
  mode: 'signin' | 'pending' | 'loading';
  authError?: string;
  signingIn?: boolean;
  pendingProfile?: MemberProfile | null;
  pendingEmail?: string;
  onGoogleSignIn?: () => void;
  onSignOut?: () => void;
  onOpenProfile?: () => void;
}

export function AuthGateScreen({
  mode,
  authError,
  signingIn,
  pendingProfile,
  pendingEmail,
  onGoogleSignIn,
  onSignOut,
  onOpenProfile,
}: AuthGateScreenProps) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-surface text-on-surface flex flex-col items-center justify-center p-6">
      <LavenderBackdrop intensity="vivid" themePreset="lavanda" />

      <div className="relative z-10 w-full max-w-lg rounded-[28px] bg-surface-container/92 border border-outline-variant p-8 shadow-2xl flex flex-col items-center text-center gap-5 backdrop-blur-sm">
        {/* Title + Watercolor Brushstroke */}
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="font-headline text-[30px] sm:text-[36px] leading-[40px] font-semibold tracking-tight text-on-surface text-balance">
            Dirección Secundaria
          </h1>
          <svg
            className="w-48 h-3 text-deep-purple opacity-90"
            viewBox="0 0 240 14"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M3 8.5C44 4.2 108 2.8 164 6.2C196 8.1 219 7.4 237 4.8"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path
              d="M14 11.2C66 8.4 134 9.5 212 10.6"
              stroke="#C3A6D4"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
          </svg>
        </div>

        {/* General Coordinator Card */}
        <div className="w-full rounded-[22px] bg-pebble-card text-on-pebble-card border border-sage-green p-4 flex items-center gap-3.5 text-left">
          <Avatar
            name={GENERAL_COORDINATOR_NAME}
            photoURL={DHYLANA_PROVISIONAL_AVATAR_URL}
            sizeClass="w-14 h-14"
            borderClass="border-2 border-primary"
          />
          <div className="min-w-0">
            <p className="font-title text-[15px] font-medium text-on-pebble-card">
              {GENERAL_COORDINATOR_NAME}
            </p>
            <p className="font-body text-[12px] text-pebble-muted">
              {GENERAL_COORDINATOR_TITLE}
            </p>
            <p className="font-body text-[11px] text-deep-purple mt-0.5">
              Coordinación orgánica en tiempo real · Modo sin conexión
            </p>
          </div>
        </div>

        {mode === 'loading' && (
          <div className="py-4 flex flex-col items-center gap-2 text-soft-lilac">
            <span className="material-symbols-outlined text-[28px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
            <p className="text-[13px]">Sincronizando sesión y tablero...</p>
          </div>
        )}

        {mode === 'signin' && (
          <>
            <p className="font-body text-[13px] leading-[21px] text-soft-lilac text-pretty">
              Inicia sesión con tu cuenta institucional de Google (<strong className="text-on-surface">@sps.ed.cr</strong>) para acceder al tablero de tareas, medallas, chat global en tiempo real y preferencias personales en Mi Perfil.
            </p>

            {authError && (
              <div className="w-full rounded-[16px] bg-error/15 border border-error/50 px-4 py-2.5 text-[12px] text-on-surface">
                {authError}
              </div>
            )}

            <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={onGoogleSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-primary-soft text-on-primary-soft font-label text-[14px] font-medium hover:bg-sage-green hover:text-on-secondary transition-colors shadow-md disabled:opacity-60 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  login
                </span>
                <span>{signingIn ? 'Conectando...' : 'Iniciar sesión con @sps.ed.cr'}</span>
              </button>

              <PWAInstallButton />
            </div>
          </>
        )}

        {mode === 'pending' && (
          <>
            <div className="w-full rounded-[20px] bg-surface-container-high border border-outline-variant p-4 flex flex-col gap-2 text-left">
              <div className="flex items-center gap-2 text-sage-green">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  hourglass_top
                </span>
                <span className="font-title text-[14px] font-medium">
                  Cuenta registrada · En espera de asignación
                </span>
              </div>
              <p className="font-body text-[12px] leading-[19px] text-soft-lilac">
                Hola <strong className="text-on-surface">{pendingProfile?.displayName || 'integrante'}</strong> ({pendingEmail}). Tu cuenta ya aparece en el directorio para que <strong className="text-on-surface">{GENERAL_COORDINATOR_NAME}</strong> o Coordinación General te asignen tu rol y rango (Secretaría, Comité Evaluación, etc.).
              </p>
              <p className="font-body text-[11px] text-sage-green">
                Esta pantalla se actualizará automáticamente en tiempo real en cuanto seas activado.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[13px] font-medium hover:bg-sage-green transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">tune</span>
                  <span>Editar Mi Perfil</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-high border border-outline-variant text-soft-lilac font-label text-[13px] hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>Cambiar cuenta</span>
              </button>
            </div>
          </>
        )}
      </div>

      <OfflineBanner />
    </div>
  );
}
