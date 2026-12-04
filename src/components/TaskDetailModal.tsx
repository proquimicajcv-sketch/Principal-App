import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { COLUMNS, TEAM } from '../data/initialData';
import type { ColumnId, TaskItem, TeamMemberId } from '../types/board';
import { Avatar } from './Avatar';
import { MentionText } from './MentionText';
import { OrganicTwig } from './OrganicTwig';

interface TaskDetailModalProps {
  task: TaskItem | null;
  currentUserId: TeamMemberId;
  onClose: () => void;
  onAdvanceStage: (taskId: string, nextColumn: ColumnId) => void;
  onToggleMilestone: (taskId: string, milestoneId: string) => void;
  onAddMilestone: (taskId: string, label: string) => void;
  onSendMessage: (
    taskId: string,
    payload: { text: string; image?: string; imageAlt?: string; attachment?: string }
  ) => void;
}

export function TaskDetailModal({
  task,
  currentUserId,
  onClose,
  onAdvanceStage,
  onToggleMilestone,
  onAddMilestone,
  onSendMessage,
}: TaskDetailModalProps) {
  const [commentText, setCommentText] = useState('');
  const [showImageBar, setShowImageBar] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [newMilestone, setNewMilestone] = useState('');
  const [showMilestoneInput, setShowMilestoneInput] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [task?.id, task?.thread.length]);

  useEffect(() => {
    setCommentText('');
    setShowImageBar(false);
    setImageUrl('');
    setShowMentionPicker(false);
    setNewMilestone('');
    setShowMilestoneInput(false);
  }, [task?.id]);

  if (!task) return null;

  const colIndex = COLUMNS.findIndex((c) => c.id === task.column);
  const currentCol = COLUMNS[colIndex] ?? COLUMNS[0];
  const nextCol = colIndex < COLUMNS.length - 1 ? COLUMNS[colIndex + 1] : COLUMNS[1];

  const getAdvanceLabel = () => {
    if (task.column === 'pendientes') return 'Pasar a En Gestión';
    if (task.column === 'gestion') return 'Enviar a Validación';
    if (task.column === 'validar') return 'Marcar Resuelto';
    return 'Reabrir en Gestión';
  };

  const uniqueParticipants = Array.from(
    new Set([...task.assignees, ...task.thread.map((m) => m.author)])
  ).length;

  const handleSubmitMessage = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onSendMessage(task.id, { text: trimmed });
    setCommentText('');
    setShowMentionPicker(false);
  };

  const handleAttachUrl = () => {
    const url = imageUrl.trim();
    if (!url) return;
    onSendMessage(task.id, {
      text: commentText.trim() || 'Imagen compartida por URL:',
      image: url,
      imageAlt: 'Imagen adjunta en el hilo',
    });
    setImageUrl('');
    setCommentText('');
    setShowImageBar(false);
  };

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (!result) return;
      onSendMessage(task.id, {
        text: commentText.trim() || file.name,
        image: result,
        imageAlt: file.name,
      });
      setCommentText('');
      setShowImageBar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleAttachDocument = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onSendMessage(task.id, {
      text: commentText.trim() || `Documento compartido para revisión.`,
      attachment: file.name,
    });
    setCommentText('');
    if (docFileInputRef.current) docFileInputRef.current.value = '';
  };

  const handleInsertMention = (handle: string) => {
    setCommentText((prev) => `${prev ? `${prev.trimEnd()} ` : ''}${handle} `);
    setShowMentionPicker(false);
    inputRef.current?.focus();
  };

  const handleMilestoneSubmit = (e: FormEvent) => {
    e.preventDefault();
    const label = newMilestone.trim();
    if (!label) return;
    onAddMilestone(task.id, label);
    setNewMilestone('');
    setShowMilestoneInput(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-mauve-slate/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* LEFT PANE: Expanded Pebble Card Details */}
        <section className="lg:col-span-6 p-6 md:p-8 bg-pebble-card text-on-pebble-card flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-sage-green overflow-y-auto organic-scroll max-h-[48vh] lg:max-h-[92vh]">
          <div className="flex flex-col gap-4">
            {/* Column Badge + Thematic Icon */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-column-header text-on-column-header">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {currentCol.icon}
                </span>
                <span className="font-label text-[11px] leading-[16px] tracking-[0.3px] font-medium">
                  {currentCol.title}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-soft/30 text-deep-purple">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    {task.icon}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar modal"
                  className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface/10 text-on-pebble-card hover:bg-surface/20"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* Title & Subtitle */}
            <div className="flex flex-col gap-1">
              <h2
                id="detail-modal-title"
                className="font-headline text-[24px] leading-[30px] tracking-[-0.25px] font-medium text-on-pebble-card text-balance"
              >
                {task.title}
              </h2>
              <p className="font-body text-[12px] leading-[18px] text-pebble-muted">
                {task.department || task.subtitle}
              </p>
            </div>

            {/* Description */}
            <p className="font-body text-[14px] leading-[21px] font-light text-on-pebble-card text-pretty">
              {task.description}
            </p>

            {/* Organic Twig Progress Bar */}
            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-[11px] leading-[16px] tracking-[0.3px] font-medium text-pebble-muted">
                  Progreso orgánico
                </span>
                <span className="font-mono text-[11px] leading-[16px] text-pebble-muted tabular-nums">
                  {task.progress}%
                </span>
              </div>
              <OrganicTwig percent={task.progress} variant="wide" />
            </div>

            {/* Subtasks Checklist */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-[11px] leading-[16px] tracking-[0.3px] font-medium text-pebble-muted">
                  Hitos de coordinación
                </span>
                <button
                  type="button"
                  onClick={() => setShowMilestoneInput((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-label text-deep-purple hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    add
                  </span>
                  Agregar hito
                </button>
              </div>

              <ul className="flex flex-col gap-1.5">
                {task.milestones.map((milestone) => (
                  <li key={milestone.id}>
                    <button
                      type="button"
                      onClick={() => onToggleMilestone(task.id, milestone.id)}
                      className={`w-full flex items-center gap-2 text-left text-[12px] leading-[18px] rounded-[10px] px-2 py-1 transition-colors hover:bg-surface/5 ${
                        milestone.done ? 'text-on-pebble-card' : 'text-pebble-muted'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] shrink-0 ${
                          milestone.done
                            ? 'material-symbols-filled text-secondary-container'
                            : 'text-outline'
                        }`}
                        aria-hidden="true"
                      >
                        {milestone.done ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span className={milestone.done ? '' : ''}>{milestone.label}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {showMilestoneInput && (
                <form onSubmit={handleMilestoneSubmit} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                    placeholder="Nuevo hito de coordinación..."
                    className="flex-1 rounded-full bg-white border border-sage-green px-3 py-1 text-[12px] text-on-pebble-card placeholder:text-pebble-muted/60 focus:outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-full bg-primary text-on-primary text-[11px] font-label font-medium hover:bg-deep-purple transition-colors"
                  >
                    Añadir
                  </button>
                </form>
              )}
            </div>

            {/* Attachment Chips */}
            {task.attachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {task.attachments.map((file) => (
                  <div
                    key={file.name}
                    className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[18px] bg-surface/5 border border-sage-green"
                  >
                    <span
                      className="material-symbols-outlined text-deep-purple text-[18px]"
                      aria-hidden="true"
                    >
                      description
                    </span>
                    <span className="font-body text-[12px] leading-[18px] text-on-pebble-card">
                      {file.name}
                    </span>
                    <span className="font-mono text-[11px] leading-[16px] text-pebble-muted tabular-nums">
                      {file.size}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer: Assignees + Primary Action */}
          <footer className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-sage-green/50">
            <div className="flex items-center gap-2">
              <div className="flex items-center">
                {task.assignees.map((id, idx) => (
                  <Avatar
                    key={id}
                    member={TEAM[id]}
                    sizeClass="w-8 h-8"
                    borderClass="border-2 border-pebble-card"
                    extraClass={idx > 0 ? '-ml-2' : ''}
                  />
                ))}
              </div>
              <span className="font-body text-[12px] leading-[18px] text-pebble-muted">
                {task.assignees.map((id) => TEAM[id].shortName).join(', ')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onAdvanceStage(task.id, nextCol.id)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-[11px] leading-[16px] font-medium hover:bg-deep-purple transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <span>{getAdvanceLabel()}</span>
            </button>
          </footer>
        </section>

        {/* RIGHT PANE: Dedicated Task Chat Thread */}
        <section className="lg:col-span-6 p-6 md:p-8 bg-surface-container text-on-surface-container flex flex-col justify-between gap-4 min-h-[380px] max-h-[44vh] lg:max-h-[92vh]">
          <header className="flex items-center justify-between gap-4 pb-4 border-b border-outline-variant shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-sage-green text-[22px]" aria-hidden="true">
                forum
              </span>
              <div>
                <h3 className="font-title text-[18px] leading-[24px] font-medium text-on-surface-container">
                  Hilo de Conversación
                </h3>
                <p className="font-body text-[12px] leading-[18px] text-soft-lilac">
                  {uniqueParticipants} participantes · Contexto de la tarea
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modal"
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high text-soft-lilac hover:text-on-surface border border-outline-variant transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </header>

          {/* Chat History */}
          <div className="flex-1 overflow-y-auto organic-scroll flex flex-col gap-4 py-1 pr-1">
            {task.thread.map((msg) => {
              const author = TEAM[msg.author];
              const isSelf = msg.author === currentUserId;
              const imgBroken = brokenImages[msg.id];

              return (
                <div key={msg.id} className="flex items-start gap-2.5">
                  <Avatar
                    member={author}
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
                        {author.name}
                      </span>
                      <span className="font-mono text-[11px] leading-[16px] text-soft-lilac tabular-nums">
                        {msg.time}
                      </span>
                    </div>

                    <div
                      className={`rounded-[18px] px-4 py-2.5 flex flex-col gap-2 ${
                        isSelf
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-surface-container-high border border-outline-variant text-on-surface'
                      }`}
                    >
                      {msg.text && (
                        <p className="font-body text-[12px] leading-[18px] break-words">
                          <MentionText text={msg.text} />
                        </p>
                      )}

                      {msg.image && !imgBroken && (
                        <div className="rounded-[14px] overflow-hidden border border-sage-green/40 bg-surface/20">
                          <img
                            src={msg.image}
                            alt={msg.imageAlt || 'Imagen adjunta en el hilo'}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [msg.id]: true }))
                            }
                            className="w-full h-28 object-cover"
                          />
                        </div>
                      )}

                      {msg.image && imgBroken && (
                        <div className="rounded-[14px] border border-sage-green/40 bg-surface-container px-3 py-2 flex items-center gap-2 text-[12px] text-soft-lilac">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            image
                          </span>
                          <span className="truncate">{msg.imageAlt || 'Imagen adjunta'}</span>
                        </div>
                      )}

                      {msg.attachment && (
                        <div
                          className={`inline-flex items-center gap-1.5 font-mono text-[11px] leading-[16px] ${
                            isSelf ? 'text-secondary-container' : 'text-sage-green'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            attach_file
                          </span>
                          <span className="truncate">{msg.attachment}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Image / URL Attachment Popover Bar */}
          {showImageBar && (
            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-[18px] bg-surface-container-high border border-sage-green/60 shrink-0">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Pegar URL de imagen (https://...)"
                aria-label="Pegar URL de imagen"
                className="flex-1 min-w-[150px] rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAttachUrl}
                className="px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary font-label text-[11px] font-medium whitespace-nowrap hover:opacity-90"
              >
                Adjuntar URL
              </button>
              <label className="cursor-pointer inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-label text-[11px] font-medium whitespace-nowrap hover:bg-sage-green transition-colors">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  upload
                </span>
                <span>Subir</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Quick Mention Popover */}
          {showMentionPicker && (
            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-[16px] bg-surface-container-high border border-outline-variant shrink-0">
              <span className="text-[11px] text-soft-lilac px-1.5">Etiquetar:</span>
              {Object.values(TEAM).map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => handleInsertMention(member.handle)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-on-surface text-[11px] font-label hover:bg-primary-soft hover:text-on-primary-soft transition-colors"
                >
                  <Avatar member={member} sizeClass="w-4 h-4" borderClass="border-0" />
                  <span>{member.handle}</span>
                </button>
              ))}
            </div>
          )}

          {/* Composer with Image/URL, Clip & @ Mention */}
          <form
            onSubmit={handleSubmitMessage}
            className="pt-3 border-t border-outline-variant flex items-center gap-1.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setShowImageBar((v) => !v)}
              title="Adjuntar imagen o URL"
              aria-label="Adjuntar imagen o URL"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant transition-colors shrink-0 ${
                showImageBar
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-surface-container-high text-sage-green hover:bg-secondary hover:text-on-secondary'
              }`}
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                add_photo_alternate
              </span>
            </button>

            <label
              title="Adjuntar archivo"
              aria-label="Adjuntar archivo"
              className="cursor-pointer inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high text-soft-lilac hover:text-on-surface border border-outline-variant transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                attach_file
              </span>
              <input
                ref={docFileInputRef}
                type="file"
                onChange={handleAttachDocument}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowMentionPicker((v) => !v)}
              title="Etiquetar miembro con @"
              aria-label="Etiquetar miembro"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant font-label text-[14px] font-medium transition-colors shrink-0 ${
                showMentionPicker
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-surface-container-high text-sage-green hover:bg-secondary hover:text-on-secondary'
              }`}
            >
              @
            </button>

            <input
              ref={inputRef}
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Escribe un comentario o usa @..."
              aria-label="Escribir comentario en el hilo"
              className="flex-1 min-w-0 rounded-full bg-surface-container-high border border-outline-variant px-4 py-2 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
            />

            <button
              type="submit"
              aria-label="Enviar comentario"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-soft text-on-primary-soft hover:bg-sage-green hover:text-on-secondary transition-colors duration-150 shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                send
              </span>
            </button>
          </form>
        </section>
      </article>
    </div>
  );
}
