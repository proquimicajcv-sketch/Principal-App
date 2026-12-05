import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { DEFAULT_AI_MEDALS, NORMAL_RECOGNITION_ICONS } from '../data/initialData';
import type {
  MedalAwardItem,
  MedalCatalogItem,
  MemberProfile,
} from '../types/board';
import { Avatar } from './Avatar';

interface MedalsModalProps {
  open: boolean;
  isAdmin: boolean;
  members: MemberProfile[];
  customMedals: MedalCatalogItem[];
  awards: MedalAwardItem[];
  initialRecipientId?: string | null;
  onClose: () => void;
  onGrantMedal: (payload: {
    recipientId: string;
    recipientName: string;
    medal: MedalCatalogItem;
    reason: string;
    postToGlobalChat: boolean;
  }) => Promise<void>;
  onCreateCustomMedal: (payload: {
    name: string;
    subtitle: string;
    imageUrl: string;
  }) => Promise<void>;
  onOpenLightbox: (src: string, alt?: string) => void;
}

type ModalTab = 'grant' | 'wall' | 'add_medal';

export function MedalsModal({
  open,
  isAdmin,
  members,
  customMedals,
  awards,
  initialRecipientId,
  onClose,
  onGrantMedal,
  onCreateCustomMedal,
  onOpenLightbox,
}: MedalsModalProps) {
  const allAiMedals = [...DEFAULT_AI_MEDALS, ...customMedals];
  const [tab, setTab] = useState<ModalTab>(isAdmin ? 'grant' : 'wall');
  const [catalogView, setCatalogView] = useState<'ai_medal' | 'icon'>('ai_medal');
  const [selectedMedal, setSelectedMedal] = useState<MedalCatalogItem>(DEFAULT_AI_MEDALS[0]);
  const [recipientId, setRecipientId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [postToGlobalChat, setPostToGlobalChat] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Custom medal form
  const [customName, setCustomName] = useState('');
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [customImageUrl, setCustomImageUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTab(isAdmin ? 'grant' : 'wall');
    setFeedback('');
    if (initialRecipientId && members.some((m) => m.uid === initialRecipientId)) {
      setRecipientId(initialRecipientId);
    } else if (members.length > 0 && !recipientId) {
      const firstNonDirector =
        members.find((m) => m.id !== 'lic_dhylana_cespedes') || members[0];
      setRecipientId(firstNonDirector.uid);
    }
  }, [open, initialRecipientId, isAdmin, members, recipientId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeRecipient =
    members.find((m) => m.uid === recipientId || m.id === recipientId) || members[0];

  const handleGrantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRecipient || !selectedMedal) return;
    setBusy(true);
    setFeedback('');
    try {
      await onGrantMedal({
        recipientId: activeRecipient.uid,
        recipientName: activeRecipient.displayName,
        medal: selectedMedal,
        reason:
          reason.trim() ||
          `¡Felicitaciones ${activeRecipient.handle}! ${selectedMedal.subtitle}.`,
        postToGlobalChat,
      });
      setReason('');
      setFeedback(
        postToGlobalChat
          ? `Reconocimiento "${selectedMedal.name}" entregado a ${activeRecipient.displayName} y publicado en el Chat General.`
          : `Reconocimiento "${selectedMedal.name}" entregado a ${activeRecipient.displayName}.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo otorgar el reconocimiento.');
    } finally {
      setBusy(false);
    }
  };

  const handleCustomPngUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 360;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        // Preserve PNG transparency!
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const pngData = canvas.toDataURL('image/png');
        if (pngData.length <= 210_000) {
          setCustomImageUrl(pngData);
        } else {
          setCustomImageUrl(canvas.toDataURL('image/webp', 0.82));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleCreateMedalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customImageUrl.trim()) return;
    setBusy(true);
    setFeedback('');
    try {
      await onCreateCustomMedal({
        name: customName.trim(),
        subtitle: customSubtitle.trim() || 'Distinción especial de Dirección Secundaria',
        imageUrl: customImageUrl.trim(),
      });
      setCustomName('');
      setCustomSubtitle('');
      setCustomImageUrl('');
      setFeedback('Nueva medalla añadida a la galería.');
      setTab('grant');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo guardar la medalla.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-mauve-slate/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="medals-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/assets/medals/medalla_colaboracion.png"
              alt="Medalla de Dirección Académica"
              className="w-11 h-11 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] shrink-0"
            />
            <div>
              <h2 id="medals-modal-title" className="font-headline text-[20px] font-semibold">
                Medallas IA y Reconocimientos
              </h2>
              <p className="text-[12px] text-soft-lilac">
                Destaca la buena labor del equipo con medallas sin fondo e iconos en el chat
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar medallas"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-outline-variant/60 flex items-center gap-2 overflow-x-auto shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('grant')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
                tab === 'grant'
                  ? 'bg-column-header text-on-column-header'
                  : 'bg-surface-container text-soft-lilac hover:text-on-surface'
              }`}
            >
              Otorgar Medalla / Icono
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('wall')}
            className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
              tab === 'wall'
                ? 'bg-column-header text-on-column-header'
                : 'bg-surface-container text-soft-lilac hover:text-on-surface'
            }`}
          >
            Muro de Reconocimientos ({awards.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('add_medal')}
              className={`px-4 py-1.5 rounded-full text-[12px] font-label font-medium whitespace-nowrap transition-colors ${
                tab === 'add_medal'
                  ? 'bg-column-header text-on-column-header'
                  : 'bg-surface-container text-soft-lilac hover:text-on-surface'
              }`}
            >
              + Subir Medalla PNG
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto organic-scroll p-6 flex flex-col gap-5">
          {feedback && (
            <div className="rounded-[16px] bg-secondary-container text-on-secondary-container px-4 py-2.5 text-[12px] flex items-center justify-between gap-2">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback('')}>
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          {/* TAB 1: GRANT MEDAL OR NORMAL ICON */}
          {tab === 'grant' && isAdmin && (
            <form onSubmit={handleGrantSubmit} className="flex flex-col gap-5">
              {/* Recipient picker */}
              <div className="flex flex-col gap-2">
                <label className="font-label text-[12px] text-soft-lilac">
                  1. Selecciona a quién felicitar
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {members.map((member) => {
                    const selected = activeRecipient?.uid === member.uid;
                    return (
                      <button
                        key={member.uid}
                        type="button"
                        onClick={() => setRecipientId(member.uid)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-[16px] border text-left transition-colors ${
                          selected
                            ? 'bg-surface border-sage-green'
                            : 'bg-surface-container border-outline-variant hover:border-soft-lilac/60'
                        }`}
                      >
                        <Avatar
                          name={member.displayName}
                          photoURL={member.photoURL}
                          sizeClass="w-9 h-9"
                          borderClass={
                            selected ? 'border-2 border-sage-green' : 'border border-soft-lilac'
                          }
                        />
                        <div className="min-w-0">
                          <p className="font-title text-[13px] font-medium text-on-surface truncate">
                            {member.displayName}
                          </p>
                          <p className="text-[11px] text-soft-lilac truncate">
                            {member.roleName} · {member.handle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Medal vs Icon Toggle */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-label text-[12px] text-soft-lilac">
                    2. Elige una Medalla IA (transparente) o un Icono normal
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container border border-outline-variant">
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogView('ai_medal');
                        if (selectedMedal.kind !== 'ai_medal') {
                          setSelectedMedal(allAiMedals[0]);
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-label font-medium transition-colors ${
                        catalogView === 'ai_medal'
                          ? 'bg-primary text-on-primary'
                          : 'text-soft-lilac hover:text-on-surface'
                      }`}
                    >
                      Medallas IA ({allAiMedals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogView('icon');
                        if (selectedMedal.kind !== 'icon') {
                          setSelectedMedal(NORMAL_RECOGNITION_ICONS[0]);
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-label font-medium transition-colors ${
                        catalogView === 'icon'
                          ? 'bg-secondary text-on-secondary'
                          : 'text-soft-lilac hover:text-on-surface'
                      }`}
                    >
                      Iconos normales ({NORMAL_RECOGNITION_ICONS.length})
                    </button>
                  </div>
                </div>

                {catalogView === 'ai_medal' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {allAiMedals.map((medal) => {
                      const active = selectedMedal.id === medal.id;
                      return (
                        <button
                          key={medal.id}
                          type="button"
                          onClick={() => setSelectedMedal(medal)}
                          className={`p-3 rounded-[20px] border flex flex-col items-center text-center gap-2 transition-all ${
                            active
                              ? 'bg-surface border-sage-green shadow-lg scale-[1.01]'
                              : 'bg-surface-container/60 border-outline-variant hover:border-soft-lilac/70'
                          }`}
                        >
                          {/* Transparent medal floating cleanly without white background */}
                          <img
                            src={medal.imageUrl}
                            alt={medal.name}
                            className="w-24 h-24 object-contain bg-transparent drop-shadow-[0_6px_14px_rgba(0,0,0,0.48)]"
                          />
                          <div>
                            <p className="font-title text-[12px] font-medium text-on-surface leading-[16px]">
                              {medal.name}
                            </p>
                            <p className="text-[10px] text-soft-lilac line-clamp-2 mt-0.5">
                              {medal.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {NORMAL_RECOGNITION_ICONS.map((item) => {
                      const active = selectedMedal.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedMedal(item)}
                          className={`p-3 rounded-[18px] border flex flex-col items-center text-center gap-1.5 transition-colors ${
                            active
                              ? 'bg-surface border-sage-green'
                              : 'bg-surface-container border-outline-variant hover:border-soft-lilac/70'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined material-symbols-filled text-[32px]"
                            style={{ color: item.accentColor || '#E8B84B' }}
                          >
                            {item.icon}
                          </span>
                          <span className="font-title text-[12px] font-medium text-on-surface">
                            {item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Reason & Publish option */}
              <div className="flex flex-col gap-2">
                <label htmlFor="medal-reason" className="font-label text-[12px] text-soft-lilac">
                  3. Mensaje de reconocimiento
                </label>
                <textarea
                  id="medal-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={`Ej. ¡Gracias ${activeRecipient?.handle || ''} por tu excelente labor en equipo!`}
                  className="rounded-[16px] bg-surface-container border border-outline-variant px-4 py-2.5 text-[13px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none resize-none"
                />

                <label className="inline-flex items-center gap-2 text-[12px] text-sage-green cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={postToGlobalChat}
                    onChange={(e) => setPostToGlobalChat(e.target.checked)}
                    className="rounded border-outline-variant bg-surface text-secondary focus:ring-0"
                  />
                  <span>Enviar esta medalla automáticamente al Chat General del equipo</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full bg-surface-container text-soft-lilac font-label text-[13px]"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={busy || !activeRecipient}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
                  <span>{busy ? 'Otorgando...' : 'Otorgar Reconocimiento'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: RECOGNITION WALL */}
          {tab === 'wall' && (
            <div className="flex flex-col gap-3">
              {awards.length === 0 ? (
                <p className="text-[13px] text-soft-lilac text-center py-8">
                  Aún no hay medallas otorgadas. ¡Destaca el buen trabajo de tu equipo desde la pestaña anterior!
                </p>
              ) : (
                awards.map((award) => (
                  <div
                    key={award.id}
                    className="rounded-[20px] bg-surface-container border border-outline-variant p-4 flex items-center gap-4"
                  >
                    {award.medalKind === 'ai_medal' && award.medalImageUrl ? (
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(award.medalImageUrl, award.medalName)}
                        className="shrink-0 bg-transparent"
                      >
                        <img
                          src={award.medalImageUrl}
                          alt={award.medalName}
                          className="w-20 h-20 object-contain bg-transparent drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] hover:scale-105 transition-transform"
                        />
                      </button>
                    ) : (
                      <span
                        className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-surface-container-high border border-outline-variant shrink-0"
                        style={{ color: award.medalAccent || '#E8B84B' }}
                      >
                        <span className="material-symbols-outlined material-symbols-filled text-[36px]">
                          {award.medalIcon || 'star'}
                        </span>
                      </span>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-title text-[14px] font-semibold text-on-surface">
                          {award.medalName}
                        </span>
                        <span className="text-[12px] text-sage-green font-medium">
                          para {award.recipientName}
                        </span>
                      </div>
                      <p className="font-body text-[12px] text-on-surface-container mt-1 leading-[18px]">
                        {award.reason}
                      </p>
                      <p className="text-[11px] text-soft-lilac mt-1.5">
                        Otorgada por {award.awardedByName}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: UPLOAD CUSTOM TRANSPARENT MEDAL */}
          {tab === 'add_medal' && isAdmin && (
            <form onSubmit={handleCreateMedalSubmit} className="flex flex-col gap-4">
              <p className="text-[12px] text-soft-lilac">
                Sube cualquier medalla elaborada con IA en formato PNG transparente (o pega su URL) para añadirla a la galería oficial de Dirección Secundaria.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-label text-soft-lilac">
                    Nombre de la medalla
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Ej. Espiritu Deportivo, Mentoría..."
                    className="rounded-[14px] bg-surface-container border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-label text-soft-lilac">
                    Descripción / Motivo breve
                  </label>
                  <input
                    type="text"
                    value={customSubtitle}
                    onChange={(e) => setCustomSubtitle(e.target.value)}
                    placeholder="Por tu valioso aporte..."
                    className="rounded-[14px] bg-surface-container border border-outline-variant px-3.5 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[12px] font-medium hover:bg-sage-green transition-colors">
                  <span className="material-symbols-outlined text-[18px]">upload</span>
                  <span>Subir PNG transparente</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/webp,image/*"
                    onChange={handleCustomPngUpload}
                    className="hidden"
                  />
                </label>

                <input
                  type="url"
                  value={customImageUrl.startsWith('data:image/') ? '' : customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                  placeholder="O pega URL directa de medalla PNG..."
                  className="flex-1 min-w-[200px] rounded-full bg-surface-container border border-outline-variant px-4 py-2 text-[12px] text-on-surface focus:border-sage-green focus:outline-none"
                />
              </div>

              {customImageUrl && (
                <div className="flex items-center gap-4 p-4 rounded-[20px] bg-surface-container border border-sage-green/60">
                  <img
                    src={customImageUrl}
                    alt="Vista previa medalla transparente"
                    className="w-24 h-24 object-contain bg-transparent drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                  />
                  <div>
                    <p className="font-title text-[14px] font-medium text-on-surface">
                      {customName || 'Vista previa de medalla'}
                    </p>
                    <p className="text-[12px] text-soft-lilac">
                      {customSubtitle || 'Fondo transparente preservado listo para enviar al chat'}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy || !customName.trim() || !customImageUrl.trim()}
                  className="px-5 py-2 rounded-full bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-deep-purple transition-colors disabled:opacity-50"
                >
                  Guardar en galería de medallas
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
