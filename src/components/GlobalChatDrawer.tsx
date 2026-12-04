import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TEAM } from '../data/initialData';
import type { GlobalMessage, TeamMemberId } from '../types/board';
import { Avatar } from './Avatar';
import { MentionText } from './MentionText';

interface GlobalChatDrawerProps {
  open: boolean;
  messages: GlobalMessage[];
  pinnedAnnouncement: string;
  currentUserId: TeamMemberId;
  onClose: () => void;
  onSendMessage: (text: string, pinAsAnnouncement?: boolean) => void;
  onUpdatePinned: (text: string) => void;
}

export function GlobalChatDrawer({
  open,
  messages,
  pinnedAnnouncement,
  currentUserId,
  onClose,
  onSendMessage,
  onUpdatePinned,
}: GlobalChatDrawerProps) {
  const [draft, setDraft] = useState('');
  const [editingPin, setEditingPin] = useState(false);
  const [pinDraft, setPinDraft] = useState(pinnedAnnouncement);
  const endRef = useRef<HTMLDivElement>(null);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  const handleSavePin = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = pinDraft.trim();
    if (!trimmed) return;
    onUpdatePinned(trimmed);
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
                Equipo Directivo · 4 en línea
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
          {editingPin ? (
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
            </div>
          )}
        </div>

        {/* Chat Message Feed */}
        <div className="flex-1 overflow-y-auto organic-scroll px-6 py-4 flex flex-col gap-4">
          {messages.map((msg) => {
            const member = TEAM[msg.author];
            const isSelf = msg.author === currentUserId || msg.type === 'sage';
            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <Avatar
                  member={member}
                  sizeClass="w-8 h-8"
                  borderClass={isSelf ? 'border border-sage-green' : 'border border-soft-lilac'}
                />
                <div className="flex-1 flex flex-col gap-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-label text-[11px] leading-[16px] font-medium ${
                        isSelf ? 'text-sage-green' : 'text-soft-lilac'
                      }`}
                    >
                      {member.name}
                      {msg.author === 'directora' ? ' · Directora' : ''}
                    </span>
                    <span className="font-mono text-[11px] leading-[16px] text-soft-lilac tabular-nums">
                      {msg.time}
                    </span>
                  </div>
                  <div
                    className={`rounded-[18px] px-4 py-2.5 ${
                      isSelf
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-primary-soft text-on-primary-soft'
                    }`}
                  >
                    <p className="font-body text-[12px] leading-[18px] break-words">
                      <MentionText text={msg.text} />
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Composer Footer */}
        <form
          onSubmit={handleSubmit}
          className="px-6 py-4 border-t border-outline-variant bg-surface-container-high flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribir anuncio al equipo..."
            aria-label="Escribir anuncio al equipo"
            className="flex-1 rounded-full bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const trimmed = draft.trim();
              if (!trimmed) return;
              onSendMessage(trimmed, true);
              setDraft('');
            }}
            title="Enviar y fijar como aviso"
            aria-label="Enviar y fijar como aviso"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container text-soft-lilac border border-outline-variant hover:text-sage-green transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              keep
            </span>
          </button>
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
