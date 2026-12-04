import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  compressImageFileToDataUrl,
  extractImageUrlFromText,
  isLikelyImageUrl,
} from '../lib/imageUtils';
import { getSelfBubbleClasses } from '../lib/themes';
import type { GlobalMessageItem, MemberProfile } from '../types/board';
import { Avatar } from './Avatar';
import { MentionText } from './MentionText';

interface GlobalChatDrawerProps {
  open: boolean;
  messages: GlobalMessageItem[];
  pinnedAnnouncement: string;
  currentMember: MemberProfile;
  isAdmin: boolean;
  membersById: Record<string, MemberProfile>;
  activeMemberCount: number;
  onClose: () => void;
  onSendMessage: (payload: {
    text: string;
    imageUrl?: string;
    imageAlt?: string;
    pinAsAnnouncement?: boolean;
  }) => Promise<void>;
  onUpdatePinned: (text: string) => Promise<void>;
  onOpenLightbox: (src: string, alt?: string) => void;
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
  membersById,
  activeMemberCount,
  onClose,
  onSendMessage,
  onUpdatePinned,
  onOpenLightbox,
}: GlobalChatDrawerProps) {
  const [draft, setDraft] = useState('');
  const [showImageBar, setShowImageBar] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editingPin, setEditingPin] = useState(false);
  const [pinDraft, setPinDraft] = useState(pinnedAnnouncement);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  if (!open) return null;

  const detectedInlineUrl = extractImageUrlFromText(draft);
  const selfBubbleClasses = getSelfBubbleClasses(currentMember.bubbleColor);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    const explicitUrl = imageUrl.trim();
    if (!trimmed && !explicitUrl) return;

    const finalImg = explicitUrl || detectedInlineUrl || '';
    setDraft('');
    setImageUrl('');
    setShowImageBar(false);

    await onSendMessage({
      text: trimmed,
      imageUrl: finalImg,
      imageAlt: finalImg ? 'Imagen compartida en Canal de Coordinación' : '',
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
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-secondary text-on-secondary shrink-0">
              <span
                className="material-symbols-outlined material-symbols-filled text-[22px]"
                aria-hidden="true"
              >
                eco
              </span>
            </div>
            <div>
              <h2
                id="drawer-chat-title"
                className="font-headline text-[18px] leading-[24px] font-medium text-on-surface-container"
              >
                Canal de Coordinación
              </h2>
              <p className="font-body text-[12px] leading-[18px] text-soft-lilac">
                Chat en tiempo real · {activeMemberCount} integrantes
              </p>
            </div>
          </div>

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
        </header>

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

        {/* Real-Time Chat Feed */}
        <div className="flex-1 overflow-y-auto organic-scroll px-6 py-4 flex flex-col gap-4">
          {messages.map((msg) => {
            const liveMember = membersById[msg.authorId];
            const authorName = liveMember?.displayName || msg.authorName;
            const authorPhoto = liveMember?.photoURL || msg.authorPhoto;
            const authorRole = liveMember?.roleName || msg.authorRole;
            const isSelf = msg.authorId === currentMember.uid;
            const inlineImg = !msg.imageUrl ? extractImageUrlFromText(msg.text) : null;
            const displayImage = msg.imageUrl || inlineImg || '';
            const imgBroken = brokenImages[msg.id];

            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <Avatar
                  name={authorName}
                  photoURL={authorPhoto}
                  sizeClass="w-8 h-8"
                  borderClass={isSelf ? 'border border-sage-green' : 'border border-soft-lilac'}
                />
                <div className="flex-1 flex flex-col gap-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-label text-[11px] leading-[16px] font-medium truncate ${
                        isSelf || msg.type === 'sage' ? 'text-sage-green' : 'text-soft-lilac'
                      }`}
                    >
                      {authorName}
                      {authorRole ? ` · ${authorRole}` : ''}
                    </span>
                    <span className="font-mono text-[11px] leading-[16px] text-soft-lilac tabular-nums shrink-0">
                      {msg.pending ? 'Enviando...' : formatTime(msg.createdAtMs)}
                    </span>
                  </div>
                  <div
                    className={`rounded-[18px] px-4 py-2.5 flex flex-col gap-2 ${
                      isSelf
                        ? selfBubbleClasses
                        : msg.type === 'sage'
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-primary-soft text-on-primary-soft'
                    }`}
                  >
                    {msg.text && (
                      <p className="font-body text-[12px] leading-[18px] break-words">
                        <MentionText text={msg.text} />
                      </p>
                    )}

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
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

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

        {/* Composer Footer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-outline-variant bg-surface-container-high flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={() => setShowImageBar((v) => !v)}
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

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribir mensaje o pegar URL de imagen..."
            aria-label="Escribir anuncio al equipo"
            className="flex-1 min-w-0 rounded-full bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
          />

          {isAdmin && (
            <button
              type="button"
              onClick={async () => {
                const trimmed = draft.trim();
                if (!trimmed) return;
                setDraft('');
                await onSendMessage({ text: trimmed, pinAsAnnouncement: true });
              }}
              title="Enviar y fijar como aviso"
              aria-label="Enviar y fijar como aviso"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac border border-outline-variant hover:text-sage-green transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                keep
              </span>
            </button>
          )}

          <button
            type="submit"
            aria-label="Enviar anuncio"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft transition-colors duration-150 shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              send
            </span>
          </button>
        </form>
      </aside>
    </div>
  );
}
