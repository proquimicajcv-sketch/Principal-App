import { CHAT_EMBLEM_URL } from '../data/initialData';
import { formatAudioDuration } from '../lib/audioUtils';
import type { GlobalMessageItem, MemberProfile } from '../types/board';
import { Avatar } from './Avatar';

interface ChatUnreadPopupProps {
  unreadMessages: GlobalMessageItem[];
  membersById: Record<string, MemberProfile>;
  soundEnabled: boolean;
  onOpenChat: () => void;
  onMarkRead: () => void;
}

function getMessagePreview(msg: GlobalMessageItem): string {
  if (msg.text && msg.text.trim()) return msg.text.trim();
  if (msg.fileAttachment) {
    return `Envió el documento: ${msg.fileAttachment.name}`;
  }
  if (msg.audioUrl) {
    return `Envió una nota de voz (${formatAudioDuration(msg.audioDurationSec)})`;
  }
  if (msg.medalName) return `Envió reconocimiento: ${msg.medalName}`;
  if (msg.imageUrl) return 'Compartió una imagen en el chat.';
  return 'Nuevo mensaje en el Canal de Coordinación.';
}

function formatShortTime(ms: number): string {
  if (!ms) return 'Ahora';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ChatUnreadPopup({
  unreadMessages,
  membersById,
  soundEnabled,
  onOpenChat,
  onMarkRead,
}: ChatUnreadPopupProps) {
  if (unreadMessages.length === 0) return null;

  const latest = unreadMessages[unreadMessages.length - 1];
  const senderProfile = membersById[latest.authorId];
  const senderPhoto = senderProfile?.photoURL || latest.authorPhoto;
  const senderName = senderProfile?.displayName || latest.authorName;
  const senderRole = senderProfile?.roleName || latest.authorRole;
  const count = unreadMessages.length;
  const isClearedNotice = Boolean(latest.isSystemNotice);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[375px] z-50 rounded-[26px] bg-surface-container-high/98 backdrop-blur-md text-on-surface border-2 shadow-[0_20px_50px_rgba(15,12,24,0.65)] p-4 flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200 ${
        isClearedNotice ? 'border-[#FFB4AB]' : 'border-sage-green'
      }`}
    >
      {/* Top Alert Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-3 w-3 shrink-0">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${
                isClearedNotice ? 'bg-[#FFB4AB]' : 'bg-sage-green'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                isClearedNotice ? 'bg-[#FFB4AB]' : 'bg-sage-green'
              }`}
            />
          </span>
          <img
            src={CHAT_EMBLEM_URL}
            alt=""
            className="w-5 h-5 rounded-full object-cover border border-[#C8AE6B]/80 shrink-0"
          />
          <span
            className={`font-label text-[12px] font-semibold truncate ${
              isClearedNotice ? 'text-[#FFB4AB]' : 'text-sage-green'
            }`}
          >
            {isClearedNotice
              ? count === 1
                ? 'Aviso de Dirección · Chat borrado'
                : `Chat borrado · ${count} avisos sin leer`
              : count === 1
                ? 'Nuevo mensaje en Chat General'
                : `${count} mensajes sin leer en Chat`}
          </span>
        </div>

        <span className="font-mono text-[11px] text-soft-lilac shrink-0">
          {formatShortTime(latest.createdAtMs)}
        </span>
      </div>

      {/* Sender & Preview Body */}
      <div
        onClick={onOpenChat}
        className={`cursor-pointer rounded-[18px] border p-3 flex items-start gap-3 transition-colors ${
          isClearedNotice
            ? 'bg-[#93000A]/22 border-[#FFB4AB]/45 hover:border-[#FFB4AB]'
            : 'bg-surface-container/95 border-outline-variant hover:border-sage-green/70'
        }`}
      >
        {isClearedNotice ? (
          <div className="w-10 h-10 rounded-full bg-[#93000A]/45 border border-[#FFB4AB]/50 flex items-center justify-center shrink-0">
            <span
              className="material-symbols-outlined text-[#FFB4AB] text-[20px]"
              aria-hidden="true"
            >
              delete_sweep
            </span>
          </div>
        ) : (
          <Avatar
            name={senderName}
            photoURL={senderPhoto}
            sizeClass="w-10 h-10"
            borderClass="border-2 border-sage-green"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-title text-[13px] font-semibold text-on-surface truncate">
              {senderName}
            </p>
            {senderRole && (
              <span className="text-[10px] text-soft-lilac truncate">· {senderRole}</span>
            )}
          </div>
          <p
            className={`font-body text-[12px] leading-[17px] mt-1 line-clamp-3 break-words ${
              isClearedNotice ? 'text-[#FFDAD6] font-medium' : 'text-on-surface/90'
            }`}
          >
            {getMessagePreview(latest)}
          </p>
          {latest.medalName && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[#F2CA66]">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                workspace_premium
              </span>
              <span>{latest.medalName}</span>
            </div>
          )}
          {latest.fileAttachment && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#8AB4F8]">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                attach_file
              </span>
              <span className="truncate">
                {latest.fileAttachment.name} ({latest.fileAttachment.sizeLabel})
              </span>
            </div>
          )}
          {latest.audioUrl && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-sage-green">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                mic
              </span>
              <span>Nota de voz ({formatAudioDuration(latest.audioDurationSec)})</span>
            </div>
          )}
          {latest.imageUrl && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-soft-lilac">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                image
              </span>
              <span>Incluye imagen adjunta</span>
            </div>
          )}
        </div>
      </div>

      {/* Persistent Action Buttons (stays visible until opened or marked read) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onMarkRead}
          className="px-3.5 py-2 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface border border-outline-variant font-label text-[12px] transition-colors"
        >
          {isClearedNotice ? 'Entendido' : 'Marcar leído'}
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-secondary text-on-secondary hover:bg-primary-soft font-label text-[12px] font-semibold shadow-md transition-colors"
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
            forum
          </span>
          <span>
            {isClearedNotice ? 'Ver chat' : `Abrir y leer ${count > 1 ? `(${count})` : ''}`}
          </span>
        </button>
      </div>

      {soundEnabled && (
        <p className="text-[10px] text-soft-lilac/70 text-center -mt-1">
          {isClearedNotice
            ? 'Este aviso permanecerá visible hasta que lo confirmes o abras el chat.'
            : 'Este aviso permanecerá visible hasta que leas el mensaje.'}
        </p>
      )}
    </div>
  );
}
