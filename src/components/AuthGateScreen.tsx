import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_EMAIL,
  GENERAL_COORDINATOR_NAME,
  GENERAL_COORDINATOR_TITLE,
  INSTITUTIONAL_DOMAIN,
} from '../data/initialData';
import { normalizeInstitutionalEmail } from '../lib/firebase';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import type { MemberProfile } from '../types/board';
import { Avatar } from './Avatar';
import { LavenderBackdrop } from './LavenderBackdrop';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';

interface AuthGateScreenProps {
  mode: 'signin' | 'onboarding' | 'pending' | 'loading';
  authError?: string;
  signingIn?: boolean;
  pendingProfile?: MemberProfile | null;
  pendingEmail?: string;
  onboardingProfile?: MemberProfile | null;
  onboardingEmail?: string;
  onEmailSignIn?: (email: string, accessCode?: string) => void;
  onGoogleSignIn?: () => void;
  onCompleteOnboarding?: (payload: {
    displayName: string;
    handle: string;
    photoURL: string;
  }) => Promise<void>;
  onSignOut?: () => void;
  onOpenProfile?: () => void;
}

export function AuthGateScreen({
  mode,
  authError,
  signingIn,
  pendingProfile,
  pendingEmail,
  onboardingProfile,
  onboardingEmail,
  onEmailSignIn,
  onGoogleSignIn,
  onCompleteOnboarding,
  onSignOut,
  onOpenProfile,
}: AuthGateScreenProps) {
  const [emailInput, setEmailInput] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [displayName, setDisplayName] = useState(onboardingProfile?.displayName || '');
  const [handle, setHandle] = useState(onboardingProfile?.handle || '');
  const [photoURL, setPhotoURL] = useState(onboardingProfile?.photoURL || '');
  const [photoNotice, setPhotoNotice] = useState('');
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDirectorEmail =
    normalizeInstitutionalEmail(emailInput) === GENERAL_COORDINATOR_EMAIL;

  // Sync onboarding fields if profile changes
  const activeOnboardingName = displayName || onboardingProfile?.displayName || '';
  const activeOnboardingHandle = handle || onboardingProfile?.handle || '';

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !onEmailSignIn) return;
    onEmailSignIn(emailInput.trim(), isDirectorEmail ? accessCode.trim() : undefined);
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPhotoNotice('Procesando foto...');
      const compressed = await compressImageFileToDataUrl(file, 420, 0.82);
      setPhotoURL(compressed);
      setPhotoNotice('¡Foto cargada! Pulsa "Comenzar a interactuar" para entrar.');
    } catch (err) {
      setPhotoNotice(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleFinishOnboarding = async (skipPhoto = false) => {
    if (!onCompleteOnboarding || !onboardingProfile) return;
    setSavingOnboarding(true);
    try {
      await onCompleteOnboarding({
        displayName: activeOnboardingName.trim() || onboardingProfile.displayName,
        handle: activeOnboardingHandle.trim() || onboardingProfile.handle,
        photoURL: skipPhoto ? onboardingProfile.photoURL || '' : photoURL.trim(),
      });
    } finally {
      setSavingOnboarding(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-surface text-on-surface flex flex-col items-center justify-center p-5 sm:p-6">
      <LavenderBackdrop intensity="vivid" themePreset="lavanda" />

      <div className="relative z-10 w-full max-w-lg rounded-[28px] bg-surface-container/92 border border-outline-variant p-7 sm:p-8 shadow-2xl flex flex-col items-center text-center gap-5 backdrop-blur-sm">
        {/* Title + Watercolor Brushstroke */}
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="font-headline text-[30px] sm:text-[34px] leading-[38px] font-semibold tracking-tight text-on-surface text-balance">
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
        {mode !== 'onboarding' && (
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
                Acceso exclusivo para integrantes autorizados
              </p>
            </div>
          </div>
        )}

        {mode === 'loading' && (
          <div className="py-4 flex flex-col items-center gap-2 text-soft-lilac">
            <span className="material-symbols-outlined text-[28px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
            <p className="text-[13px]">Sincronizando sesión y tablero...</p>
          </div>
        )}

        {mode === 'signin' && (
          <div className="w-full flex flex-col gap-4">
            <p className="font-body text-[13px] leading-[20px] text-soft-lilac text-pretty">
              Ingresa con tu correo institucional (<strong className="text-on-surface">{INSTITUTIONAL_DOMAIN}</strong>) previamente registrado por <strong className="text-on-surface">{GENERAL_COORDINATOR_NAME}</strong>.
            </p>

            {authError && (
              <div className="w-full rounded-[16px] bg-[#93000A]/35 border border-[#FFB4AB]/45 px-4 py-2.5 text-[12px] leading-[18px] text-[#FFDAD6] text-left">
                {authError}
              </div>
            )}

            {/* Pre-registered Institutional Email Access Form */}
            <form onSubmit={handleEmailSubmit} className="w-full flex flex-col gap-2.5 text-left">
              <label htmlFor="institutional-email-input" className="font-label text-[11px] text-soft-lilac pl-1">
                Correo institucional registrado
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="institutional-email-input"
                  type="text"
                  autoFocus
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (normalizeInstitutionalEmail(e.target.value) !== GENERAL_COORDINATOR_EMAIL) {
                      setAccessCode('');
                    }
                  }}
                  placeholder={`tu.nombre${INSTITUTIONAL_DOMAIN}`}
                  className="flex-1 rounded-full bg-surface-container-high border border-outline-variant px-4 py-2.5 text-[13px] text-on-surface placeholder:text-soft-lilac/55 focus:border-sage-green focus:outline-none"
                />
                {!isDirectorEmail && (
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors shadow-md whitespace-nowrap"
                  >
                    <span>Ingresar</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                )}
              </div>

              {isDirectorEmail && (
                <div className="flex flex-col gap-2 pt-1">
                  <label htmlFor="director-access-code" className="font-label text-[11px] text-sage-green pl-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      lock
                    </span>
                    <span>Código personal de Dirección</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="director-access-code"
                      type="password"
                      inputMode="numeric"
                      autoComplete="current-password"
                      required
                      maxLength={12}
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="••••"
                      className="flex-1 rounded-full bg-surface-container-high border border-sage-green/70 px-4 py-2.5 text-[14px] tracking-[0.25em] text-on-surface placeholder:text-soft-lilac/45 focus:border-sage-green focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors shadow-md whitespace-nowrap"
                    >
                      <span>Ingresar</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </form>

            <div className="flex items-center gap-3 py-0.5">
              <span className="flex-1 h-px bg-outline-variant" />
              <span className="text-[11px] text-soft-lilac/80">o con Google institucional</span>
              <span className="flex-1 h-px bg-outline-variant" />
            </div>

            <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={signingIn}
                onClick={onGoogleSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:border-sage-green font-label text-[13px] font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px] text-sage-green" aria-hidden="true">
                  login
                </span>
                <span>{signingIn ? 'Conectando...' : `Google ${INSTITUTIONAL_DOMAIN}`}</span>
              </button>

              <PWAInstallButton />
            </div>
          </div>
        )}

        {/* First-Time Colleague Onboarding: Optional Photo Upload & Ready to Interact */}
        {mode === 'onboarding' && onboardingProfile && (
          <div className="w-full flex flex-col items-center gap-4">
            <div className="w-full rounded-[22px] bg-surface-container-high border border-sage-green/45 p-5 flex flex-col items-center gap-3">
              <div className="relative">
                <Avatar
                  name={activeOnboardingName}
                  photoURL={photoURL}
                  sizeClass="w-24 h-24"
                  borderClass="border-3 border-sage-green"
                />
                <label
                  title="Subir foto de perfil"
                  className="cursor-pointer absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-secondary text-on-secondary border-2 border-surface-container-high inline-flex items-center justify-center shadow-md hover:bg-primary-soft transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <h2 className="font-headline text-[19px] font-semibold text-on-surface">
                  ¡Bienvenido(a), {activeOnboardingName}!
                </h2>
                <p className="text-[12px] text-sage-green font-medium mt-0.5">
                  {onboardingProfile.roleName} · {onboardingProfile.rank}
                </p>
                {onboardingEmail && (
                  <p className="font-mono text-[11px] text-soft-lilac mt-0.5">{onboardingEmail}</p>
                )}
              </div>

              <p className="text-[12px] text-soft-lilac leading-[18px]">
                Puedes colocar una foto de perfil ahora <strong className="text-on-surface">(opcional)</strong> o hacerlo más tarde desde <strong>Mi Perfil</strong>.
              </p>

              <div className="w-full flex flex-wrap items-center justify-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[12px] font-medium hover:bg-sage-green transition-colors">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    upload
                  </span>
                  <span>{photoURL ? 'Cambiar foto' : 'Subir foto (opcional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                {photoURL && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoURL('');
                      setPhotoNotice('');
                    }}
                    className="px-3.5 py-2 rounded-full bg-surface-container text-soft-lilac border border-outline-variant text-[12px] hover:text-on-surface"
                  >
                    Quitar foto
                  </button>
                )}
              </div>

              {photoNotice && <p className="text-[11px] text-sage-green">{photoNotice}</p>}

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-left">
                <div className="flex flex-col gap-1">
                  <label htmlFor="onb-name" className="font-label text-[10px] text-soft-lilac pl-1">
                    Nombre visible
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    value={activeOnboardingName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="rounded-[14px] bg-surface-container border border-outline-variant px-3 py-1.5 text-[12px] text-on-surface focus:border-sage-green focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="onb-handle" className="font-label text-[10px] text-soft-lilac pl-1">
                    Etiqueta en menciones (@)
                  </label>
                  <input
                    id="onb-handle"
                    type="text"
                    value={activeOnboardingHandle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="rounded-[14px] bg-surface-container border border-outline-variant px-3 py-1.5 text-[12px] text-on-surface focus:border-sage-green focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={onSignOut}
                className="px-4 py-2 rounded-full bg-surface-container-high border border-outline-variant text-soft-lilac font-label text-[12px] hover:text-on-surface"
              >
                Cambiar correo
              </button>

              <div className="flex items-center gap-2">
                {!photoURL && (
                  <button
                    type="button"
                    disabled={savingOnboarding}
                    onClick={() => handleFinishOnboarding(true)}
                    className="px-4 py-2 rounded-full bg-surface-container-high border border-outline-variant text-on-surface font-label text-[12px] hover:border-sage-green"
                  >
                    Omitir foto
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingOnboarding}
                  onClick={() => handleFinishOnboarding(false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors shadow-md disabled:opacity-60"
                >
                  <span>{savingOnboarding ? 'Entrando...' : 'Comenzar a interactuar'}</span>
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {mode === 'pending' && (
          <>
            <div className="w-full rounded-[20px] bg-surface-container-high border border-outline-variant p-4 flex flex-col gap-2 text-left">
              <div className="flex items-center gap-2 text-sage-green">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  hourglass_top
                </span>
                <span className="font-title text-[14px] font-medium">
                  Correo pendiente de autorización
                </span>
              </div>
              <p className="font-body text-[12px] leading-[19px] text-soft-lilac">
                Hola <strong className="text-on-surface">{pendingProfile?.displayName || 'integrante'}</strong> ({pendingEmail}). Tu correo aún no ha sido activado en el equipo. Solicita a <strong className="text-on-surface">{GENERAL_COORDINATOR_NAME}</strong> que te agregue o asigne tu rol en <strong>Equipo y Roles</strong>.
              </p>
              <p className="font-body text-[11px] text-sage-green">
                Esta pantalla se actualizará automáticamente en cuanto seas habilitado.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[13px] font-medium hover:bg-sage-green transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                  <span>Subir foto / Perfil</span>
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
