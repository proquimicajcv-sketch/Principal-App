import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CHAT_EMBLEM_URL,
  DEFAULT_AI_MEDALS,
  NORMAL_RECOGNITION_ICONS,
} from '../data/initialData';
import { uploadDocumentFile } from '../lib/fileStorage';
import {
  compressImageFileToDataUrl,
  extractImageUrlFromText,
  isLikelyImageUrl,
} from '../lib/imageUtils';
import { extractLinksFromText, normalizeExternalUrl } from '../lib/linkUtils';
import { getSelfBubbleClasses } from '../lib/themes';
import type {
  GlobalMessageItem,
  MedalCatalogItem,
  MemberProfile,
  SharedFileRef,
} from '../types/board';
import { AudioMessagePlayer } from './AudioMessagePlayer';
import { Avatar } from './Avatar';
import { DocumentCard } from './DocumentCard';
import { LinkCard } from './LinkCard';
import { MentionText } from './MentionText';
import { VoiceRecorderBar } from './VoiceRecorderBar';

interface GlobalChatDrawerProps {
  open: boolean;
  messages: GlobalMessageItem[];
  pinnedAnnouncement: string;
  currentMember: MemberProfile;
  isAdmin: boolean;
  isDirector: boolean;
  directorUnlocked: boolean;
  isFirebaseConnected: boolean;
  members: MemberProfile[];
  membersById: Record<string, MemberProfile>;
  customMedals: MedalCatalogItem[];
  activeMemberCount: number;
  soundEnabled: boolean;
  browserNotifPermission: NotificationPermission | 'unsupported';
  onToggleSound: () => void;
  onRequestBrowserNotif: () => void;
  onClose: () => void;
  onSendMessage: (payload: {
    text: string;
    imageUrl?: string;
    imageAlt?: string;
    fileAttachment?: SharedFileRef;
    audioUrl?: string;
    audioDurationSec?: number;
    medal?: MedalCatalogItem;
    medalRecipientId?: string;
    medalRecipientName?: string;
    pinAsAnnouncement?: boolean;
  }) => Promise<void>;
  onUpdatePinned: (text: string) => Promise<void>;
  onRequestDirectorUnlock: (actionDescription: string, onSuccess: () => void) => void;
  onLockDirectorMode: () => void;
  onEditMessage: (messageId: string, newText: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onClearGlobalChat: () => Promise<void>;
  onOpenLightbox: (src: string, alt?: string) => void;
  onPreviewDocument: (file: SharedFileRef) => void;
  onNotify?: (msg: string) => void;
}

function formatTime(ms: number): string {
  if (!ms) return 'Ahora';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function GlobalChatDrawer({
  open,
  messages,
  pinnedAnnouncement,
  currentMember,
  isAdmin,
  isDirector,
  directorUnlocked,
  isFirebaseConnected,
  members,
  membersById,
  customMedals,
  activeMemberCount,
  soundEnabled,
  browserNotifPermission,
  onToggleSound,
  onRequestBrowserNotif,
  onClose,
  onSendMessage,
  onUpdatePinned,
  onRequestDirectorUnlock,
  onLockDirectorMode,
  onEditMessage,
  onDeleteMessage,
  onClearGlobalChat,
  onOpenLightbox,
  onPreviewDocument,
  onNotify,
}: GlobalChatDrawerProps) {
  const [draft, setDraft] = useState('');
  const [showImageBar, setShowImageBar] = useState(false);
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [driveLinkUrl, setDriveLinkUrl] = useState('');
  const [driveLinkLabel, setDriveLinkLabel] = useState('');
  const [showMedalTray, setShowMedalTray] = useState(false);
  const [medalTrayTab, setMedalTrayTab] = useState<'ai_medal' | 'icon'>('ai_medal');
  const [selectedMedal, setSelectedMedal] = useState<MedalCatalogItem | null>(null);
  const [medalRecipientId, setMedalRecipientId] = useState<string>('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [editingPin, setEditingPin] = useState(false);
  const [pinDraft, setPinDraft] = useState(pinnedAnnouncement);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState('');
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const docFileRef = useRef<HTMLInputElement>(null);
  const draftTextareaRef = useRef<HTMLTextAreaElement>(null);

  const allAiMedals = [...DEFAULT_AI_MEDALS, ...customMedals];

  useEffect(() => {
    setPinDraft(pinnedAnnouncement);
  }, [pinnedAnnouncement]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, messages.length, onClose]);

  useEffect(() => {
    if (!draft && draftTextareaRef.current) {
      draftTextareaRef.current.style.height = '';
    }
  }, [draft]);

  if (!open) return null;

  const detectedInlineUrl = extractImageUrlFromText(draft);
  const normalizedDraftDriveLink = normalizeExternalUrl(driveLinkUrl);
  const detectedDraftLinks = extractLinksFromText(draft, detectedInlineUrl || undefined);
  const selfBubbleClasses = getSelfBubbleClasses(currentMember.bubbleColor);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    const explicitUrl = imageUrl.trim();
    const attachedLink = normalizeExternalUrl(driveLinkUrl);
    if (!trimmed && !explicitUrl && !selectedMedal && !attachedLink) return;

    const finalImg = explicitUrl || detectedInlineUrl || '';
    const recipient = members.find((m) => m.uid === medalRecipientId);
    const chosenMedal = selectedMedal ?? undefined;
    const linkLabel = driveLinkLabel.trim();

    let combinedText = trimmed;
    if (attachedLink) {
      const linkChunk = linkLabel ? `${linkLabel}: ${attachedLink}` : attachedLink;
      combinedText = combinedText ? `${combinedText}\n${linkChunk}` : linkChunk;
    }

    setDraft('');
    setImageUrl('');
    setDriveLinkUrl('');
    setDriveLinkLabel('');
    setSelectedMedal(null);
    setShowImageBar(false);
    setShowLinkBar(false);
    setShowMedalTray(false);

    await onSendMessage({
      text:
        combinedText ||
        (chosenMedal
          ? recipient
            ? `¡Felicitaciones ${recipient.handle}! ${chosenMedal.subtitle}.`
            : `${chosenMedal.name} — ${chosenMedal.subtitle}`
          : ''),
      imageUrl: finalImg,
      imageAlt: finalImg ? 'Imagen compartida en Canal de Coordinación' : '',
      medal: chosenMedal,
      medalRecipientId: recipient?.uid,
      medalRecipientName: recipient?.displayName,
    });
  };

  const handleQuickSendMedal = async (item: MedalCatalogItem) => {
    const recipient = members.find((m) => m.uid === medalRecipientId);
    const caption =
      draft.trim() ||
      (recipient
        ? `¡Felicitaciones ${recipient.handle}! ${item.subtitle}.`
        : `${item.name} — ${item.subtitle}`);
    setDraft('');
    setSelectedMedal(null);
    setShowMedalTray(false);
    await onSendMessage({
      text: caption,
      medal: item,
      medalRecipientId: recipient?.uid,
      medalRecipientName: recipient?.displayName,
    });
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      const caption = draft.trim() || file.name;
      setDraft('');
      setShowImageBar(false);
      await onSendMessage({
        text: caption,
        imageUrl: compressed,
        imageAlt: file.name,
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleUploadDocument = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const uploaded = await uploadDocumentFile(file, {
        isFirebaseConnected,
        uploadedBy: currentMember.uid,
      });
      const caption = draft.trim() || `Documento compartido: ${uploaded.name}`;
      setDraft('');
      setShowImageBar(false);
      setShowLinkBar(false);
      setShowMedalTray(false);
      setShowVoiceRecorder(false);
      await onSendMessage({
        text: caption,
        fileAttachment: uploaded,
      });
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo subir el documento seleccionado.'
      );
    } finally {
      setUploadingDoc(false);
      if (docFileRef.current) docFileRef.current.value = '';
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = pinDraft.trim();
    if (!trimmed) return;
    await onUpdatePinned(trimmed);
    setEditingPin(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-mauve-slate/45 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-chat-title"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md bg-surface-container text-on-surface-container border-l border-outline-variant shadow-2xl flex flex-col justify-between"
      >
        {/* Drawer Header */}
        <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-outline-variant bg-surface-container-high shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() =>
                onOpenLightbox(CHAT_EMBLEM_URL, 'Serimus ut Metamus · Cultura et Sapientia')
              }
              title="Ver escudo del Canal de Coordinación"
              className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#C8AE6B]/80 shadow-md shrink-0 hover:scale-105 transition-transform"
            >
              <img
                src={CHAT_EMBLEM_URL}
                alt="Serimus ut Metamus · Cultura et Sapientia"
                className="w-full h-full object-cover"
              />
            </button>
            <div className="min-w-0">
              <h2
                id="drawer-chat-title"
                className="font-headline text-[18px] leading-[24px] font-medium text-on-surface-container truncate"
              >
                Canal de Coordinación
              </h2>
              <p className="font-body text-[11px] leading-[16px] text-soft-lilac truncate">
                Serimus ut Metamus · {activeMemberCount} integrantes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              title={
                soundEnabled
                  ? 'Sonido y vibración de mensajes activos (clic para silenciar)'
                  : 'Activar sonido y vibración de nuevos mensajes'
              }
              aria-label={soundEnabled ? 'Silenciar alertas del chat' : 'Activar alertas del chat'}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors ${
                soundEnabled
                  ? 'bg-secondary/25 text-sage-green border-sage-green/45 hover:bg-secondary/40'
                  : 'bg-surface-container text-soft-lilac border-outline-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {soundEnabled ? 'notifications_active' : 'notifications_off'}
              </span>
            </button>
            {isDirector && directorUnlocked && (
              <button
                type="button"
                onClick={onLockDirectorMode}
                title="Bloquear código de Directora"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-secondary/25 text-sage-green border border-sage-green/40 hover:bg-secondary/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  lock_open
                </span>
              </button>
            )}
            {isDirector && messages.some((m) => !m.isSystemNotice) && (
              <button
                type="button"
                onClick={() => {
                  const askConfirm = () => setConfirmClearChat(true);
                  if (directorUnlocked) {
                    askConfirm();
                  } else {
                    onRequestDirectorUnlock('limpiar el hilo del chat general', askConfirm);
                  }
                }}
                title="Limpiar hilo del chat (solo Directora)"
                aria-label="Limpiar hilo del chat"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container text-[#FFB4AB] border border-[#FFB4AB]/30 hover:bg-[#93000A]/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  delete_sweep
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar canal de coordinación"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </header>

        {browserNotifPermission === 'default' && (
          <div className="px-5 py-2 bg-secondary/15 border-b border-sage-green/30 flex items-center justify-between gap-2 shrink-0">
            <p className="text-[11px] text-on-surface/90">
              Activa avisos del navegador para recibir alertas incluso si cambias de pestaña.
            </p>
            <button
              type="button"
              onClick={onRequestBrowserNotif}
              className="px-3 py-1 rounded-full bg-secondary text-on-secondary font-label text-[11px] font-medium hover:bg-primary-soft transition-colors whitespace-nowrap shrink-0"
            >
              Activar avisos
            </button>
          </div>
        )}

        {confirmClearChat && isDirector && (
          <div className="px-5 py-2.5 bg-[#93000A]/35 border-b border-[#FFB4AB]/35 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <p className="text-[12px] text-[#FFDAD6]">
              ¿Borrar todos los mensajes del canal? Todo el equipo recibirá un aviso.
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className="px-2.5 py-1 rounded-full bg-surface-container text-[11px] text-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClearChat(false);
                  await onClearGlobalChat();
                }}
                className="px-3 py-1 rounded-full bg-[#BA1A1A] text-white text-[11px] font-medium"
              >
                Sí, borrar
              </button>
            </div>
          </div>
        )}

        {/* Pinned Announcement Banner */}
        <div className="px-6 py-2.5 bg-secondary-container text-on-secondary-container border-b border-outline-variant shrink-0">
          {editingPin && isAdmin ? (
            <form onSubmit={handleSavePin} className="flex items-center gap-2">
              <input
                type="text"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                aria-label="Editar aviso fijado"
                className="flex-1 rounded-full bg-surface-container/90 border border-sage-green/60 px-3 py-1 text-[12px] text-on-surface focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-full bg-secondary text-on-secondary text-[11px] font-label font-medium"
              >
                Fijar
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinDraft(pinnedAnnouncement);
                  setEditingPin(false);
                }}
                className="text-[11px] text-on-secondary-container/80 hover:text-white px-1"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  campaign
                </span>
                <p className="font-body text-[12px] leading-[18px]">
                  <span className="font-medium">Aviso fijado:</span> {pinnedAnnouncement}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setEditingPin(true)}
                  title="Editar aviso fijado"
                  aria-label="Editar aviso fijado"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10 text-on-secondary-container shrink-0"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    edit
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Real-Time Chat Feed with Subtle Institutional Emblem Watermark */}
        <div className="relative flex-1 overflow-y-auto organic-scroll px-6 py-4 flex flex-col gap-4">
          <div
            aria-hidden="true"
            className="pointer-events-none sticky top-1/2 -translate-y-1/2 h-0 flex items-center justify-center z-0"
          >
            <img
              src={CHAT_EMBLEM_URL}
              alt=""
              className="w-56 h-56 rounded-full object-cover opacity-[0.11] select-none"
            />
          </div>
          {messages.map((msg) => {
            if (msg.isSystemNotice) {
              return (
                <div
                  key={msg.id}
                  role="status"
                  className="relative z-10 mx-auto w-full max-w-[360px] rounded-[18px] bg-[#93000A]/22 border border-[#FFB4AB]/40 px-4 py-3 flex items-start gap-2.5 shadow-sm"
                >
                  <span
                    className="material-symbols-outlined text-[#FFB4AB] text-[18px] shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    delete_sweep
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[10px] uppercase tracking-wider font-semibold text-[#FFB4AB]">
                        Aviso de Dirección
                      </span>
                      <span className="font-mono text-[10px] text-soft-lilac tabular-nums">
                        {msg.pending ? 'Enviando...' : formatTime(msg.createdAtMs)}
                      </span>
                    </div>
                    <p className="font-body text-[12px] leading-[17px] text-[#FFDAD6] mt-0.5 break-words">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            }

            const liveMember = membersById[msg.authorId];
            const authorName = liveMember?.displayName || msg.authorName;
            const authorPhoto = liveMember?.photoURL || msg.authorPhoto;
            const authorRole = liveMember?.roleName || msg.authorRole;
            const isSelf = msg.authorId === currentMember.uid;
            const inlineImg = !msg.imageUrl ? extractImageUrlFromText(msg.text) : null;
            const displayImage = msg.imageUrl || inlineImg || '';
            const imgBroken = brokenImages[msg.id];
            const isAiMedalMsg = Boolean(msg.medalId && msg.medalKind === 'ai_medal' && msg.medalImageUrl);
            const isIconMedalMsg = Boolean(msg.medalId && msg.medalKind === 'icon' && msg.medalIcon);
            const isEditingThis = editingMessageId === msg.id;

            const triggerEdit = () => {
              const startEdit = () => {
                setEditingMessageId(msg.id);
                setEditingMessageText(msg.text);
              };
              if (directorUnlocked) {
                startEdit();
              } else {
                onRequestDirectorUnlock('editar este mensaje del canal', startEdit);
              }
            };

            const triggerDelete = () => {
              const runDelete = () => {
                void onDeleteMessage(msg.id);
              };
              if (directorUnlocked) {
                runDelete();
              } else {
                onRequestDirectorUnlock('borrar este mensaje del canal', runDelete);
              }
            };

            return (
              <div key={msg.id} className="relative z-10 flex items-start gap-2.5 group">
                <Avatar
                  name={authorName}
                  photoURL={authorPhoto}
                  sizeClass="w-8 h-8"
                  borderClass={isSelf ? 'border border-sage-green' : 'border border-soft-lilac'}
                />
                <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-label text-[11px] leading-[16px] font-medium truncate ${
                        isSelf || msg.type === 'sage' ? 'text-sage-green' : 'text-soft-lilac'
                      }`}
                    >
                      {authorName}
                      {authorRole ? ` · ${authorRole}` : ''}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {isDirector && !isEditingThis && (
                        <div className="inline-flex items-center gap-0.5 opacity-75 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={triggerEdit}
                            title="Editar mensaje (solo Directora)"
                            aria-label="Editar mensaje"
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-soft-lilac hover:text-sage-green hover:bg-surface-container-high transition-colors"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={triggerDelete}
                            title="Eliminar mensaje (solo Directora)"
                            aria-label="Eliminar mensaje"
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-soft-lilac hover:text-[#FFB4AB] hover:bg-surface-container-high transition-colors"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      )}
                      <span className="font-mono text-[11px] leading-[16px] text-soft-lilac tabular-nums">
                        {msg.pending ? 'Enviando...' : formatTime(msg.createdAtMs)}
                        {msg.edited ? ' · editado' : ''}
                      </span>
                    </div>
                  </div>

                  {/* Transparent AI Medal floats cleanly with NO background box */}
                  {isAiMedalMsg && (
                    <div className="flex flex-col items-center gap-1.5 py-1.5 bg-transparent">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(msg.medalImageUrl || '', msg.medalName || 'Medalla IA')
                        }
                        className="bg-transparent border-0 p-0 focus:outline-none group"
                        title="Ampliar medalla"
                      >
                        <img
                          src={msg.medalImageUrl}
                          alt={msg.medalName || 'Medalla de reconocimiento'}
                          className="w-32 h-32 object-contain bg-transparent drop-shadow-[0_10px_20px_rgba(0,0,0,0.52)] group-hover:scale-105 transition-transform"
                        />
                      </button>
                      <div className="text-center">
                        <p className="font-headline text-[13px] font-semibold text-on-surface">
                          {msg.medalName}
                        </p>
                        {msg.medalRecipientName && (
                          <p className="text-[11px] text-sage-green font-medium">
                            Reconocimiento para {msg.medalRecipientName}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Normal Recognition Icon badge */}
                  {isIconMedalMsg && (
                    <div className="flex items-center gap-2.5 px-3 py-2 rounded-[16px] bg-surface-container-high border border-outline-variant/80">
                      <span
                        className="material-symbols-outlined material-symbols-filled text-[28px] shrink-0"
                        style={{ color: msg.medalAccent || '#E8B84B' }}
                      >
                        {msg.medalIcon}
                      </span>
                      <div className="min-w-0">
                        <p className="font-title text-[12px] font-medium text-on-surface">
                          {msg.medalName}
                        </p>
                        {msg.medalRecipientName && (
                          <p className="text-[11px] text-sage-green truncate">
                            Para: {msg.medalRecipientName}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Text / Audio / Document / Image Bubble */}
                  {(msg.text ||
                    msg.audioUrl ||
                    msg.fileAttachment ||
                    isEditingThis ||
                    (displayImage && !imgBroken)) && (
                    <div
                      className={`rounded-[18px] px-4 py-2.5 flex flex-col gap-2 ${
                        isSelf
                          ? selfBubbleClasses
                          : msg.type === 'sage'
                            ? 'bg-secondary text-on-secondary'
                            : 'bg-primary-soft text-on-primary-soft'
                      }`}
                    >
                      {isEditingThis ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const trimmed = editingMessageText.trim();
                            if (!trimmed) return;
                            await onEditMessage(msg.id, trimmed);
                            setEditingMessageId(null);
                            setEditingMessageText('');
                          }}
                          className="flex flex-col gap-2"
                        >
                          <textarea
                            rows={2}
                            autoFocus
                            value={editingMessageText}
                            onChange={(e) => setEditingMessageText(e.target.value)}
                            className="w-full rounded-[12px] bg-surface-container text-on-surface border border-sage-green px-3 py-1.5 text-[12px] focus:outline-none resize-none"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(null);
                                setEditingMessageText('');
                              }}
                              className="px-2.5 py-1 rounded-full bg-surface-container text-soft-lilac text-[11px]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-full bg-primary text-on-primary text-[11px] font-medium"
                            >
                              Guardar
                            </button>
                          </div>
                        </form>
                      ) : (
                        msg.text && (
                          <p className="font-body text-[12px] leading-[18px] break-words whitespace-pre-line">
                            <MentionText text={msg.text} />
                          </p>
                        )
                      )}

                      {/* Voice Note Player */}
                      {msg.audioUrl && (
                        <AudioMessagePlayer
                          src={msg.audioUrl}
                          durationSec={msg.audioDurationSec}
                          variant={isSelf ? 'self' : 'other'}
                        />
                      )}

                      {/* Attached Document Card (View + Download) */}
                      {msg.fileAttachment && (
                        <DocumentCard
                          file={msg.fileAttachment}
                          isFirebaseConnected={isFirebaseConnected}
                          variant="dark"
                          onPreview={onPreviewDocument}
                        />
                      )}

                      {/* Rich Clickable Google Drive / Web Link Cards */}
                      {!isEditingThis &&
                        extractLinksFromText(msg.text, displayImage || undefined).map((link) => (
                          <LinkCard key={link.url} url={link.url} variant="dark" />
                        ))}

                      {displayImage && !imgBroken && (
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(displayImage, msg.imageAlt || authorName)}
                          className="rounded-[12px] overflow-hidden border border-black/15 text-left"
                        >
                          <img
                            src={displayImage}
                            alt={msg.imageAlt || 'Imagen compartida'}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [msg.id]: true }))
                            }
                            className="w-full max-h-48 object-cover"
                          />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Medal & Normal Icon Picker Tray */}
        {showMedalTray && (
          <div className="mx-3 mb-2 rounded-[20px] bg-surface-container-high border border-sage-green/60 p-3 flex flex-col gap-2.5 shadow-xl shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-surface-container border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setMedalTrayTab('ai_medal')}
                  className={`px-3 py-1 rounded-full text-[11px] font-label font-medium transition-colors ${
                    medalTrayTab === 'ai_medal'
                      ? 'bg-primary text-on-primary'
                      : 'text-soft-lilac hover:text-on-surface'
                  }`}
                >
                  Medallas IA
                </button>
                <button
                  type="button"
                  onClick={() => setMedalTrayTab('icon')}
                  className={`px-3 py-1 rounded-full text-[11px] font-label font-medium transition-colors ${
                    medalTrayTab === 'icon'
                      ? 'bg-secondary text-on-secondary'
                      : 'text-soft-lilac hover:text-on-surface'
                  }`}
                >
                  Iconos normales
                </button>
              </div>

              <select
                value={medalRecipientId}
                onChange={(e) => setMedalRecipientId(e.target.value)}
                aria-label="Destinatario del reconocimiento"
                className="max-w-[165px] rounded-full bg-surface-container border border-outline-variant px-2.5 py-1 text-[11px] text-on-surface focus:border-sage-green focus:outline-none"
              >
                <option value="">Para todo el equipo</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    Para: {m.displayName}
                  </option>
                ))}
              </select>
            </div>

            {medalTrayTab === 'ai_medal' ? (
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto organic-scroll pr-1">
                {allAiMedals.map((medal) => (
                  <button
                    key={medal.id}
                    type="button"
                    onClick={() => handleQuickSendMedal(medal)}
                    title={`Enviar medalla "${medal.name}" al chat`}
                    className="p-2 rounded-[16px] bg-surface-container/60 hover:bg-surface border border-outline-variant hover:border-sage-green flex flex-col items-center text-center gap-1 transition-all"
                  >
                    <img
                      src={medal.imageUrl}
                      alt={medal.name}
                      className="w-16 h-16 object-contain bg-transparent drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                    />
                    <span className="text-[10px] font-label text-on-surface leading-tight line-clamp-2">
                      {medal.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {NORMAL_RECOGNITION_ICONS.map((iconItem) => (
                  <button
                    key={iconItem.id}
                    type="button"
                    onClick={() => handleQuickSendMedal(iconItem)}
                    title={`Enviar icono "${iconItem.name}" al chat`}
                    className="p-2 rounded-[14px] bg-surface-container/70 hover:bg-surface border border-outline-variant hover:border-sage-green flex flex-col items-center text-center gap-1 transition-colors"
                  >
                    <span
                      className="material-symbols-outlined material-symbols-filled text-[24px]"
                      style={{ color: iconItem.accentColor || '#E8B84B' }}
                    >
                      {iconItem.icon}
                    </span>
                    <span className="text-[10px] font-label text-on-surface leading-tight truncate w-full">
                      {iconItem.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Selected Medal Preview Chip */}
        {selectedMedal && (
          <div className="mx-4 mb-2 flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] bg-surface-container-high border border-sage-green/60 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {selectedMedal.kind === 'ai_medal' && selectedMedal.imageUrl ? (
                <img
                  src={selectedMedal.imageUrl}
                  alt={selectedMedal.name}
                  className="w-9 h-9 object-contain bg-transparent"
                />
              ) : (
                <span
                  className="material-symbols-outlined material-symbols-filled text-[22px]"
                  style={{ color: selectedMedal.accentColor || '#E8B84B' }}
                >
                  {selectedMedal.icon}
                </span>
              )}
              <span className="text-[12px] text-on-surface truncate">{selectedMedal.name}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMedal(null)}
              className="text-soft-lilac hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        )}

        {/* Live Image URL Preview */}
        {(isLikelyImageUrl(imageUrl) || detectedInlineUrl) && (
          <div className="mx-4 mb-2 flex items-center gap-2.5 p-2 rounded-[14px] bg-surface-container-high border border-sage-green/60 shrink-0">
            <img
              src={imageUrl.trim() || detectedInlineUrl || ''}
              alt="Vista previa en vivo"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-[10px] object-cover border border-outline-variant shrink-0 bg-surface"
            />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-label text-sage-green">Imagen lista para enviar</p>
              <p className="text-[11px] text-soft-lilac truncate">
                {imageUrl.trim() || detectedInlineUrl}
              </p>
            </div>
          </div>
        )}

        {/* Image Upload / URL Bar */}
        {showImageBar && (
          <div className="mx-4 mb-2 flex flex-wrap items-center gap-2 p-2.5 rounded-[16px] bg-surface-container-high border border-sage-green/60 shrink-0">
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="URL de imagen (https://...)"
              aria-label="URL de imagen para el chat"
              className="flex-1 min-w-[140px] rounded-full bg-surface-container border border-outline-variant px-3.5 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
            />
            <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-label text-[11px] font-medium whitespace-nowrap hover:bg-sage-green transition-colors">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                upload
              </span>
              <span>{uploading ? 'Subiendo...' : 'Subir foto'}</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Live Google Drive / External Link Preview */}
        {(normalizedDraftDriveLink || detectedDraftLinks.length > 0) && (
          <div className="mx-4 mb-2 shrink-0">
            <LinkCard
              url={normalizedDraftDriveLink || detectedDraftLinks[0].url}
              title={driveLinkLabel.trim() || undefined}
              variant="dark"
              onRemove={
                normalizedDraftDriveLink
                  ? () => {
                      setDriveLinkUrl('');
                      setDriveLinkLabel('');
                    }
                  : undefined
              }
            />
          </div>
        )}

        {/* Google Drive / Web Link Attachment Bar */}
        {showLinkBar && (
          <div className="mx-4 mb-2 flex flex-col gap-2 p-2.5 rounded-[16px] bg-surface-container-high border border-sage-green/60 shrink-0">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="font-label text-[11px] text-sage-green font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  add_to_drive
                </span>
                <span>Compartir enlace de Google Drive o documento</span>
              </span>
              <button
                type="button"
                onClick={() => setShowLinkBar(false)}
                className="text-soft-lilac hover:text-on-surface"
                aria-label="Cerrar barra de enlace"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            </div>
            <input
              type="url"
              value={driveLinkUrl}
              onChange={(e) => setDriveLinkUrl(e.target.value)}
              placeholder="Pega enlace de Google Drive, Docs, Sheets o web..."
              aria-label="URL de Google Drive o enlace web"
              className="w-full rounded-full bg-surface-container border border-outline-variant px-3.5 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={driveLinkLabel}
                onChange={(e) => setDriveLinkLabel(e.target.value)}
                placeholder="Título opcional (ej. Carpeta Actas 2026)"
                aria-label="Título del enlace"
                className="flex-1 rounded-full bg-surface-container border border-outline-variant px-3.5 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
              />
              <button
                type="button"
                disabled={!normalizedDraftDriveLink}
                onClick={() => {
                  const fakeEvent = { preventDefault: () => {} } as FormEvent;
                  void handleSubmit(fakeEvent);
                }}
                className="px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary font-label text-[11px] font-medium hover:bg-primary-soft transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                Enviar enlace
              </button>
            </div>
          </div>
        )}

        {/* Voice Note Recorder / Preview Bar */}
        {showVoiceRecorder && (
          <VoiceRecorderBar
            autoStart={true}
            onSendAudio={async ({ audioUrl, audioDurationSec }) => {
              const caption = draft.trim();
              setDraft('');
              await onSendMessage({
                text: caption,
                audioUrl,
                audioDurationSec,
              });
            }}
            onCancel={() => setShowVoiceRecorder(false)}
          />
        )}

        {/* Composer Footer — Spacious Two-Row Layout */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-outline-variant bg-surface-container-high flex flex-col gap-2 shrink-0"
        >
          <textarea
            ref={draftTextareaRef}
            rows={2}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              e.currentTarget.style.height = 'auto';
              e.currentTarget.style.height = `${Math.min(130, Math.max(54, e.currentTarget.scrollHeight))}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const fakeEvent = { preventDefault: () => {} } as FormEvent;
                void handleSubmit(fakeEvent);
              }
            }}
            placeholder="Escribe tu mensaje, pega un enlace de Drive o URL... (Enter para enviar)"
            aria-label="Escribir anuncio al equipo"
            className="w-full min-h-[54px] max-h-[130px] rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2.5 text-[13px] leading-[19px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none resize-none organic-scroll"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowMedalTray((v) => !v);
                  setShowImageBar(false);
                  setShowLinkBar(false);
                  setShowVoiceRecorder(false);
                }}
                title="Enviar Medalla IA o Icono"
                aria-label="Enviar Medalla IA o Icono"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant transition-colors shrink-0 ${
                  showMedalTray
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-[#E8B84B] hover:bg-primary hover:text-on-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  workspace_premium
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLinkBar((v) => !v);
                  setShowImageBar(false);
                  setShowMedalTray(false);
                  setShowVoiceRecorder(false);
                }}
                title="Compartir enlace de Google Drive o documento"
                aria-label="Compartir enlace de Google Drive o documento"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant transition-colors shrink-0 ${
                  showLinkBar
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container text-[#79B4FF] hover:bg-secondary hover:text-on-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  add_link
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowImageBar((v) => !v);
                  setShowLinkBar(false);
                  setShowMedalTray(false);
                  setShowVoiceRecorder(false);
                }}
                title="Enviar imagen o URL"
                aria-label="Enviar imagen o URL"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant transition-colors shrink-0 ${
                  showImageBar
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container text-sage-green hover:bg-secondary hover:text-on-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  add_photo_alternate
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowVoiceRecorder((v) => !v);
                  setShowImageBar(false);
                  setShowLinkBar(false);
                  setShowMedalTray(false);
                }}
                title="Grabar o enviar nota de voz"
                aria-label="Grabar o enviar nota de voz"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors shrink-0 ${
                  showVoiceRecorder
                    ? 'bg-[#BA1A1A] text-white border-[#FFB4AB] animate-pulse'
                    : 'bg-surface-container text-[#FFB4AB] border-outline-variant hover:bg-[#BA1A1A] hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  mic
                </span>
              </button>

              <label
                title="Subir cualquier documento (PDF, Word, Excel, PowerPoint, etc.)"
                aria-label="Subir documento"
                className={`cursor-pointer inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface hover:bg-secondary/30 border border-outline-variant transition-colors shrink-0 ${
                  uploadingDoc ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[19px] ${uploadingDoc ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                >
                  {uploadingDoc ? 'progress_activity' : 'attach_file'}
                </span>
                <input
                  ref={docFileRef}
                  type="file"
                  onChange={handleUploadDocument}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={async () => {
                    const trimmed = draft.trim();
                    if (!trimmed) return;
                    setDraft('');
                    await onSendMessage({ text: trimmed, pinAsAnnouncement: true });
                  }}
                  title="Enviar y fijar como aviso"
                  aria-label="Enviar y fijar como aviso"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac border border-outline-variant hover:text-sage-green transition-colors shrink-0 disabled:opacity-45"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    keep
                  </span>
                </button>
              )}

              <button
                type="submit"
                disabled={
                  !draft.trim() && !imageUrl.trim() && !selectedMedal && !normalizedDraftDriveLink
                }
                aria-label="Enviar anuncio"
                className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-full bg-secondary text-on-secondary font-label text-[12px] font-medium hover:bg-primary-soft transition-colors duration-150 shrink-0 disabled:opacity-45"
              >
                <span>Enviar</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
