import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { INSTITUTIONAL_DOMAIN } from '../data/initialData';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import { THEME_PRESETS } from '../lib/themes';
import type {
  BubbleColor,
  FloralIntensity,
  MedalAwardItem,
  MemberProfile,
  ThemePresetId,
} from '../types/board';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  open: boolean;
  profile: MemberProfile | null;
  email: string;
  isSignedIn: boolean;
  isDirector?: boolean;
  currentDirectorPin?: string;
  myAwards: MedalAwardItem[];
  onClose: () => void;
  onSave: (payload: {
    displayName: string;
    handle: string;
    photoURL: string;
    themePreset: ThemePresetId;
    floralIntensity: FloralIntensity;
    bubbleColor: BubbleColor;
  }) => Promise<void>;
  onUpdateDirectorPin?: (newPin: string) => Promise<void>;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onOpenLightbox: (src: string, alt?: string) => void;
}

export function ProfileModal({
  open,
  profile,
  email,
  isSignedIn,
  isDirector = false,
  currentDirectorPin = '1111',
  myAwards,
  onClose,
  onSave,
  onUpdateDirectorPin,
  onSignInGoogle,
  onSignOut,
  onOpenLightbox,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [themePreset, setThemePreset] = useState<ThemePresetId>('lavanda');
  const [floralIntensity, setFloralIntensity] = useState<FloralIntensity>('medium');
  const [bubbleColor, setBubbleColor] = useState<BubbleColor>('sage');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || !profile) return;
    setDisplayName(profile.displayName);
    setHandle(profile.handle);
    setPhotoURL(profile.photoURL);
    setThemePreset(profile.themePreset);
    setFloralIntensity(profile.floralIntensity);
    setBubbleColor(profile.bubbleColor);
    setFeedback('');
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setPinFeedback(null);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !profile) return null;

  const isUploadedDataUrl = photoURL.startsWith('data:image/');

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setFeedback('Optimizando imagen...');
      const compressed = await compressImageFileToDataUrl(file, 420, 0.82);
      setPhotoURL(compressed);
      setFeedback('Foto lista. Guarda los cambios para aplicarla.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setFeedback('');
    try {
      await onSave({
        displayName: displayName.trim(),
        handle: handle.trim() || '@Usuario',
        photoURL: photoURL.trim(),
        themePreset,
        floralIntensity,
        bubbleColor,
      });
      setFeedback('Preferencias guardadas correctamente.');
      setTimeout(() => {
        onClose();
      }, 350);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-mauve-slate/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mi-perfil-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto organic-scroll rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 shadow-2xl flex flex-col gap-5"
      >
        <header className="flex items-center justify-between pb-4 border-b border-outline-variant">
          <div>
            <h2 id="mi-perfil-title" className="font-headline text-[20px] font-semibold">
              Mi Perfil y Preferencias
            </h2>
            <p className="text-[12px] text-soft-lilac">
              Personaliza tu foto, colores, bordes florales y revisa tus medallas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Mi Perfil"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Assigned Institutional Role & Rank Summary */}
        <div className="rounded-[20px] bg-surface-container border border-outline-variant p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={displayName || profile.displayName}
              photoURL={photoURL}
              sizeClass="w-14 h-14"
              borderClass="border-2 border-sage-green"
            />
            <div className="min-w-0">
              <p className="font-title text-[15px] font-medium truncate">
                {displayName || profile.displayName}
              </p>
              <p className="text-[12px] text-soft-lilac truncate">{email}</p>
              <p className="text-[11px] text-sage-green font-medium mt-0.5">
                {profile.roleName} · {profile.rank}
              </p>
            </div>
          </div>

          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[12px] font-medium hover:bg-sage-green transition-colors whitespace-nowrap">
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              photo_camera
            </span>
            <span>Cambiar foto</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Earned Medals Showcase */}
        {myAwards.length > 0 && (
          <div className="rounded-[20px] bg-surface-container border border-outline-variant p-4 flex flex-col gap-2.5">
            <p className="font-label text-[12px] text-soft-lilac">
              Mis Medallas y Reconocimientos ({myAwards.length})
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              {myAwards.map((aw) =>
                aw.medalKind === 'ai_medal' && aw.medalImageUrl ? (
                  <button
                    key={aw.id}
                    type="button"
                    onClick={() => onOpenLightbox(aw.medalImageUrl, aw.medalName)}
                    title={`${aw.medalName}: ${aw.reason}`}
                    className="flex flex-col items-center gap-1 bg-transparent"
                  >
                    <img
                      src={aw.medalImageUrl}
                      alt={aw.medalName}
                      className="w-14 h-14 object-contain bg-transparent drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] hover:scale-105 transition-transform"
                    />
                    <span className="text-[10px] text-on-surface max-w-[76px] truncate">
                      {aw.medalName}
                    </span>
                  </button>
                ) : (
                  <div
                    key={aw.id}
                    title={`${aw.medalName}: ${aw.reason}`}
                    className="flex flex-col items-center gap-1 px-2 py-1"
                  >
                    <span
                      className="material-symbols-outlined material-symbols-filled text-[28px]"
                      style={{ color: aw.medalAccent || '#E8B84B' }}
                    >
                      {aw.medalIcon || 'star'}
                    </span>
                    <span className="text-[10px] text-on-surface max-w-[76px] truncate">
                      {aw.medalName}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Name & Handle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="profile-name" className="font-label text-[11px] text-soft-lilac">
                Nombre para mostrar
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="rounded-[16px] bg-surface-container border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="profile-handle" className="font-label text-[11px] text-soft-lilac">
                Etiqueta en menciones (@)
              </label>
              <input
                id="profile-handle"
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@Nombre"
                className="rounded-[16px] bg-surface-container border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              />
            </div>
          </div>

          {/* Photo URL (Bug-fixed for data:image uploads) */}
          <div className="flex flex-col gap-1">
            <label htmlFor="profile-photo-url" className="font-label text-[11px] text-soft-lilac">
              URL de foto de perfil (o sube una imagen desde tu dispositivo arriba)
            </label>
            {isUploadedDataUrl ? (
              <div className="flex items-center justify-between gap-2 rounded-[16px] bg-surface-container border border-sage-green/60 px-3.5 py-2 text-[12px]">
                <span className="text-sage-green">Imagen cargada desde tu dispositivo</span>
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  className="text-[11px] text-soft-lilac hover:text-on-surface underline"
                >
                  Cambiar a URL
                </button>
              </div>
            ) : (
              <input
                id="profile-photo-url"
                type="text"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://... o /assets/dhylana_perfil.png"
                className="rounded-[16px] bg-surface-container border border-outline-variant px-3.5 py-2 text-[12px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
              />
            )}
          </div>

          {/* Personal Color Theme */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-[11px] text-soft-lilac">
              Paleta de colores personal
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(THEME_PRESETS).map((preset) => {
                const active = themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setThemePreset(preset.id)}
                    className={`p-3 rounded-[18px] border text-left transition-colors flex flex-col gap-2 ${
                      active
                        ? 'bg-surface border-sage-green'
                        : 'bg-surface-container border-outline-variant hover:border-soft-lilac/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[13px] font-medium text-on-surface">
                        {preset.name}
                      </span>
                      <div className="flex items-center gap-1">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-[11px] text-soft-lilac leading-[15px]">
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lavender Floral Edge Intensity & Chat Bubble Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11px] text-soft-lilac">
                Intensidad bordes de lavanda
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[16px] bg-surface-container border border-outline-variant">
                {(
                  [
                    { id: 'soft', label: 'Suave' },
                    { id: 'medium', label: 'Media' },
                    { id: 'vivid', label: 'Intensa' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFloralIntensity(opt.id)}
                    className={`py-1.5 rounded-[12px] text-[12px] font-label transition-colors ${
                      floralIntensity === opt.id
                        ? 'bg-primary text-on-primary'
                        : 'text-soft-lilac hover:text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11px] text-soft-lilac">
                Color de mis burbujas en chat
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[16px] bg-surface-container border border-outline-variant">
                {(
                  [
                    { id: 'sage', label: 'Salvia' },
                    { id: 'lilac', label: 'Lila' },
                    { id: 'plum', label: 'Ciruela' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBubbleColor(opt.id)}
                    className={`py-1.5 rounded-[12px] text-[12px] font-label transition-colors ${
                      bubbleColor === opt.id
                        ? 'bg-secondary text-on-secondary font-medium'
                        : 'text-soft-lilac hover:text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {feedback && (
            <p className="text-[12px] text-sage-green font-body">{feedback}</p>
          )}

          {/* Director-only PIN Management Section */}
          {isDirector && onUpdateDirectorPin && (
            <div className="rounded-[20px] bg-surface-container border border-sage-green/45 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[19px] text-sage-green" aria-hidden="true">
                    shield_lock
                  </span>
                  <div>
                    <p className="font-title text-[13px] font-medium text-on-surface">
                      Código de Directora (Editar / Borrar Hilos)
                    </p>
                    <p className="text-[11px] text-soft-lilac">
                      {currentDirectorPin === '1111'
                        ? 'Código temporal activo: 1111. Puedes cambiarlo a tu gusto aquí.'
                        : 'Código personalizado activo para moderar hilos.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="password"
                  value={oldPin}
                  onChange={(e) => setOldPin(e.target.value)}
                  placeholder="Código actual"
                  aria-label="Código actual de Directora"
                  className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/55 focus:border-sage-green focus:outline-none"
                />
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Nuevo código (4-12)"
                  aria-label="Nuevo código de Directora"
                  className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/55 focus:border-sage-green focus:outline-none"
                />
                <input
                  type="password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Confirmar nuevo"
                  aria-label="Confirmar nuevo código de Directora"
                  className="rounded-[14px] bg-surface-container-high border border-outline-variant px-3 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/55 focus:border-sage-green focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {pinFeedback ? (
                  <p
                    className={`text-[11px] ${
                      pinFeedback.ok ? 'text-sage-green' : 'text-[#FFB4AB]'
                    }`}
                  >
                    {pinFeedback.text}
                  </p>
                ) : (
                  <span className="text-[11px] text-soft-lilac/75">
                    Solo la Directora puede editar o eliminar hilos.
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingPin}
                  onClick={async () => {
                    setPinFeedback(null);
                    if (oldPin.trim() !== currentDirectorPin) {
                      setPinFeedback({
                        ok: false,
                        text: 'El código actual no coincide.',
                      });
                      return;
                    }
                    const cleanedNew = newPin.trim();
                    if (cleanedNew.length < 4 || cleanedNew.length > 12) {
                      setPinFeedback({
                        ok: false,
                        text: 'El nuevo código debe tener entre 4 y 12 caracteres.',
                      });
                      return;
                    }
                    if (cleanedNew !== confirmPin.trim()) {
                      setPinFeedback({
                        ok: false,
                        text: 'La confirmación no coincide con el nuevo código.',
                      });
                      return;
                    }
                    setSavingPin(true);
                    try {
                      await onUpdateDirectorPin(cleanedNew);
                      setOldPin('');
                      setNewPin('');
                      setConfirmPin('');
                      setPinFeedback({
                        ok: true,
                        text: 'Código de Directora actualizado correctamente.',
                      });
                    } catch (err) {
                      setPinFeedback({
                        ok: false,
                        text:
                          err instanceof Error
                            ? err.message
                            : 'No se pudo actualizar el código.',
                      });
                    } finally {
                      setSavingPin(false);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium hover:bg-deep-purple transition-colors disabled:opacity-60"
                >
                  {savingPin ? 'Actualizando...' : 'Actualizar código'}
                </button>
              </div>
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant">
            {isSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container text-soft-lilac border border-outline-variant text-[12px] font-label hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  logout
                </span>
                <span>Cerrar sesión</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container text-sage-green border border-sage-green/50 text-[12px] font-label hover:bg-secondary hover:text-on-secondary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  login
                </span>
                <span>Conectar Google {INSTITUTIONAL_DOMAIN}</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-surface-container text-on-surface font-label text-[13px]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors disabled:opacity-60"
              >
                {saving ? 'Guardando...' : 'Guardar Perfil'}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}
