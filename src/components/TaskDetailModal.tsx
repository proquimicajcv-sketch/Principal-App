import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { COLUMNS } from '../data/initialData';
import { db, WORKSPACE_ID } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import { uploadDocumentFile } from '../lib/fileStorage';
import {
  compressImageFileToDataUrl,
  extractImageUrlFromText,
  isLikelyImageUrl,
} from '../lib/imageUtils';
import { describeLink, extractLinksFromText, normalizeExternalUrl } from '../lib/linkUtils';
import { getSelfBubbleClasses } from '../lib/themes';
import type {
  ColumnId,
  MemberProfile,
  SharedFileRef,
  TaskAttachment,
  TaskItem,
  TaskMessageItem,
} from '../types/board';
import { AudioMessagePlayer } from './AudioMessagePlayer';
import { Avatar } from './Avatar';
import { DocumentCard } from './DocumentCard';
import { LinkCard } from './LinkCard';
import { MentionText } from './MentionText';
import { OrganicTwig } from './OrganicTwig';
import { VoiceRecorderBar } from './VoiceRecorderBar';

interface TaskDetailModalProps {
  task: TaskItem | null;
  currentMember: MemberProfile;
  isAdmin: boolean;
  isDirector: boolean;
  directorUnlocked: boolean;
  isFirebaseConnected: boolean;
  localMessages: TaskMessageItem[];
  members: MemberProfile[];
  membersById: Record<string, MemberProfile>;
  onClose: () => void;
  onAdvanceStage: (task: TaskItem, nextColumn: ColumnId) => Promise<void>;
  onToggleMilestone: (task: TaskItem, milestoneId: string) => Promise<void>;
  onAddMilestone: (task: TaskItem, label: string) => Promise<void>;
  onUpdateAssignees: (taskId: string, assignees: string[]) => Promise<void>;
  onUpdateCoverImage: (taskId: string, imageUrl: string) => Promise<void>;
  onUpdateAttachments: (taskId: string, attachments: TaskAttachment[]) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onSendMessage: (payload: {
    taskId: string;
    text: string;
    imageUrl?: string;
    imageAlt?: string;
    attachment?: string;
    fileAttachment?: SharedFileRef;
    audioUrl?: string;
    audioDurationSec?: number;
  }) => Promise<void>;
  onRequestDirectorUnlock: (actionDescription: string, onSuccess: () => void) => void;
  onLockDirectorMode: () => void;
  onEditMessage: (taskId: string, messageId: string, newText: string) => Promise<void>;
  onDeleteMessage: (taskId: string, messageId: string) => Promise<void>;
  onClearThread: (taskId: string) => Promise<void>;
  onOpenLightbox: (src: string, alt?: string) => void;
  onPreviewDocument: (file: SharedFileRef) => void;
  onNotify?: (msg: string) => void;
}

function formatMsgTime(ms: number): string {
  if (!ms) return 'Ahora';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function TaskDetailModal({
  task,
  currentMember,
  isAdmin,
  isDirector,
  directorUnlocked,
  isFirebaseConnected,
  localMessages,
  members,
  membersById,
  onClose,
  onAdvanceStage,
  onToggleMilestone,
  onAddMilestone,
  onUpdateAssignees,
  onUpdateCoverImage,
  onUpdateAttachments,
  onDeleteTask,
  onSendMessage,
  onRequestDirectorUnlock,
  onLockDirectorMode,
  onEditMessage,
  onDeleteMessage,
  onClearThread,
  onOpenLightbox,
  onPreviewDocument,
  onNotify,
}: TaskDetailModalProps) {
  const [firestoreMessages, setFirestoreMessages] = useState<TaskMessageItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [showImageBar, setShowImageBar] = useState(false);
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [threadLinkUrl, setThreadLinkUrl] = useState('');
  const [threadLinkLabel, setThreadLinkLabel] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [showAssigneeEditor, setShowAssigneeEditor] = useState(false);
  const [newMilestone, setNewMilestone] = useState('');
  const [showMilestoneInput, setShowMilestoneInput] = useState(false);
  const [showAddTaskLink, setShowAddTaskLink] = useState(false);
  const [taskLinkUrl, setTaskLinkUrl] = useState('');
  const [taskLinkLabel, setTaskLinkLabel] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingTaskDoc, setUploadingTaskDoc] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState('');
  const [confirmClearThread, setConfirmClearThread] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const taskDocFileRef = useRef<HTMLInputElement>(null);

  const taskId = task?.id ?? null;

  // Real-time Firestore listener ONLY when authenticated with Firebase
  useEffect(() => {
    if (!taskId || !isFirebaseConnected) {
      setFirestoreMessages([]);
      return;
    }

    const path = `tasks/${taskId}/messages`;
    const q = query(
      collection(db, 'tasks', taskId, 'messages'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const list: TaskMessageItem[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const ts = data.createdAt as Timestamp | null | undefined;
            return {
              id: docSnap.id,
              workspaceId: String(data.workspaceId || WORKSPACE_ID),
              taskId: String(data.taskId || taskId),
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || 'Equipo'),
              authorRole: String(data.authorRole || ''),
              authorPhoto: String(data.authorPhoto || ''),
              text: String(data.text || ''),
              imageUrl: String(data.imageUrl || ''),
              imageAlt: String(data.imageAlt || ''),
              attachment: String(data.attachment || ''),
              fileAttachment:
                data.fileAttachment && typeof data.fileAttachment === 'object'
                  ? {
                      fileId: String(data.fileAttachment.fileId || ''),
                      name: String(data.fileAttachment.name || 'Documento'),
                      mimeType: String(
                        data.fileAttachment.mimeType || 'application/octet-stream'
                      ),
                      sizeBytes: Number(data.fileAttachment.sizeBytes || 0),
                      sizeLabel: String(data.fileAttachment.sizeLabel || ''),
                    }
                  : undefined,
              audioUrl: data.audioUrl ? String(data.audioUrl) : undefined,
              audioDurationSec:
                typeof data.audioDurationSec === 'number' ? data.audioDurationSec : undefined,
              createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
              edited: Boolean(data.edited),
              pending: docSnap.metadata.hasPendingWrites,
              isSystemNotice: Boolean(data.isSystemNotice),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setFirestoreMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [taskId, isFirebaseConnected]);

  const messages = isFirebaseConnected ? firestoreMessages : localMessages;

  useEffect(() => {
    if (!taskId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [taskId, onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [taskId, messages.length]);

  useEffect(() => {
    setCommentText('');
    setShowImageBar(false);
    setShowLinkBar(false);
    setShowVoiceRecorder(false);
    setImageUrl('');
    setShowMentionPicker(false);
    setShowAssigneeEditor(false);
    setNewMilestone('');
    setShowMilestoneInput(false);
    setEditingMessageId(null);
    setEditingMessageText('');
    setConfirmClearThread(false);
  }, [taskId]);

  useEffect(() => {
    if (!commentText && inputRef.current) {
      inputRef.current.style.height = '';
    }
  }, [commentText]);

  if (!task) return null;

  const colIndex = COLUMNS.findIndex((c) => c.id === task.column);
  const currentCol = COLUMNS[colIndex] ?? COLUMNS[0];
  const nextCol = colIndex < COLUMNS.length - 1 ? COLUMNS[colIndex + 1] : COLUMNS[1];
  const isLockedForNonAdmin = task.column === 'resuelto' && !isAdmin;

  const getAdvanceLabel = () => {
    if (task.column === 'pendientes') return 'Pasar a En Gestión';
    if (task.column === 'gestion') return 'Enviar a Validación';
    if (task.column === 'validar') return 'Marcar Resuelto';
    return 'Reabrir en Gestión';
  };

  const uniqueParticipants = Array.from(
    new Set([...task.assignees, ...messages.map((m) => m.authorId)])
  ).length;

  const detectedInlineUrl = extractImageUrlFromText(commentText);
  const normalizedThreadLink = normalizeExternalUrl(threadLinkUrl);
  const detectedThreadLinks = extractLinksFromText(commentText, detectedInlineUrl || undefined);
  const normalizedTaskLink = normalizeExternalUrl(taskLinkUrl);

  const handleSubmitMessage = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    const explicitUrl = imageUrl.trim();
    const attachedLink = normalizeExternalUrl(threadLinkUrl);
    if (!trimmed && !explicitUrl && !attachedLink) return;

    const resolvedImg = explicitUrl || detectedInlineUrl || '';
    const linkLabel = threadLinkLabel.trim();
    let finalText = trimmed;
    if (attachedLink) {
      const linkChunk = linkLabel ? `${linkLabel}: ${attachedLink}` : attachedLink;
      finalText = finalText ? `${finalText}\n${linkChunk}` : linkChunk;
    }

    setCommentText('');
    setImageUrl('');
    setThreadLinkUrl('');
    setThreadLinkLabel('');
    setShowImageBar(false);
    setShowLinkBar(false);
    setShowMentionPicker(false);

    await onSendMessage({
      taskId: task.id,
      text: finalText,
      imageUrl: resolvedImg,
      imageAlt: resolvedImg ? 'Imagen compartida en el hilo' : '',
    });
  };

  const handleAddTaskDriveLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!normalizedTaskLink) return;
    const info = describeLink(normalizedTaskLink);
    const nextAttachment: TaskAttachment = {
      name: taskLinkLabel.trim() || info?.providerLabel || 'Enlace de Drive',
      size: info?.providerLabel || 'Enlace',
      url: normalizedTaskLink,
    };
    const nextList = [...task.attachments, nextAttachment].slice(0, 10);
    setTaskLinkUrl('');
    setTaskLinkLabel('');
    setShowAddTaskLink(false);
    await onUpdateAttachments(task.id, nextList);
  };

  const handleRemoveTaskAttachment = async (idx: number) => {
    const nextList = task.attachments.filter((_, i) => i !== idx);
    await onUpdateAttachments(task.id, nextList);
  };

  const handleAttachUrl = async () => {
    const url = imageUrl.trim();
    if (!url) return;
    const text = commentText.trim() || 'Imagen compartida por URL:';
    setImageUrl('');
    setCommentText('');
    setShowImageBar(false);
    await onSendMessage({
      taskId: task.id,
      text,
      imageUrl: url,
      imageAlt: 'Imagen compartida por URL',
    });
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      const caption = commentText.trim() || file.name;
      setCommentText('');
      setShowImageBar(false);
      await onSendMessage({
        taskId: task.id,
        text: caption,
        imageUrl: compressed,
        imageAlt: file.name,
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 900, 0.76);
      await onUpdateCoverImage(task.id, compressed);
    } finally {
      setUploading(false);
      if (coverFileRef.current) coverFileRef.current.value = '';
    }
  };

  const handleAttachDocument = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const uploaded = await uploadDocumentFile(file, {
        isFirebaseConnected,
        uploadedBy: currentMember.uid,
      });
      const text = commentText.trim() || 'Documento compartido para revisión.';
      setCommentText('');
      await onSendMessage({
        taskId: task.id,
        text,
        attachment: uploaded.name,
        fileAttachment: uploaded,
      });
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo subir el documento al hilo.'
      );
    } finally {
      setUploadingDoc(false);
      if (docFileInputRef.current) docFileInputRef.current.value = '';
    }
  };

  const handleUploadTaskDocument = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingTaskDoc(true);
    try {
      const uploaded = await uploadDocumentFile(file, {
        isFirebaseConnected,
        uploadedBy: currentMember.uid,
      });
      const nextAttachment: TaskAttachment = {
        name: uploaded.name,
        size: uploaded.sizeLabel,
        fileId: uploaded.fileId,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
      };
      const nextList = [...task.attachments, nextAttachment].slice(0, 10);
      await onUpdateAttachments(task.id, nextList);
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo adjuntar el documento a la tarea.'
      );
    } finally {
      setUploadingTaskDoc(false);
      if (taskDocFileRef.current) taskDocFileRef.current.value = '';
    }
  };

  const handleInsertMention = (handle: string) => {
    setCommentText((prev) => `${prev ? `${prev.trimEnd()} ` : ''}${handle} `);
    setShowMentionPicker(false);
    inputRef.current?.focus();
  };

  const handleMilestoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const label = newMilestone.trim();
    if (!label) return;
    setNewMilestone('');
    setShowMilestoneInput(false);
    await onAddMilestone(task, label);
  };

  const toggleAssignee = async (memberId: string) => {
    const exists = task.assignees.includes(memberId);
    const updated = exists
      ? task.assignees.filter((id) => id !== memberId)
      : [...task.assignees, memberId].slice(0, 10);
    await onUpdateAssignees(task.id, updated);
  };

  const selfBubbleClasses = getSelfBubbleClasses(currentMember.bubbleColor);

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
                {!isLockedForNonAdmin && (
                  <label
                    title="Agregar o cambiar imagen de portada"
                    className="cursor-pointer inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-soft/25 text-deep-purple hover:bg-primary-soft/45 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                      add_photo_alternate
                    </span>
                    <input
                      ref={coverFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                  </label>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    title="Eliminar tarjeta"
                    aria-label="Eliminar tarjeta"
                    onClick={async () => {
                      await onDeleteTask(task.id);
                      onClose();
                    }}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-error/10 text-error hover:bg-error hover:text-white transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      delete
                    </span>
                  </button>
                )}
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

            {/* Cover Image (clickable for real-time lightbox) */}
            {task.imageUrl && (
              <button
                type="button"
                onClick={() => onOpenLightbox(task.imageUrl, task.title)}
                className="w-full rounded-[18px] overflow-hidden border border-sage-green/60 text-left group relative"
              >
                <img
                  src={task.imageUrl}
                  alt={task.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white text-[10px] font-label">
                  <span className="material-symbols-outlined text-[13px]">zoom_in</span>
                  Ampliar
                </span>
              </button>
            )}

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
              {task.dueDate && (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-deep-purple mt-1">
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    calendar_month
                  </span>
                  <span>
                    Agenda: {task.dueDate}
                    {task.dueTime ? ` · ${task.dueTime}` : ''}
                  </span>
                </div>
              )}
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
                {!isLockedForNonAdmin && (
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
                )}
              </div>

              <ul className="flex flex-col gap-1.5">
                {task.milestones.map((milestone) => (
                  <li key={milestone.id}>
                    <button
                      type="button"
                      disabled={isLockedForNonAdmin}
                      onClick={() => onToggleMilestone(task, milestone.id)}
                      className={`w-full flex items-center gap-2 text-left text-[12px] leading-[18px] rounded-[10px] px-2 py-1 transition-colors hover:bg-surface/5 disabled:cursor-default ${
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
                      <span>{milestone.label}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {showMilestoneInput && !isLockedForNonAdmin && (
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

            {/* Attachments: Uploaded Documents & Google Drive Links */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-pebble-muted flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px] text-deep-purple" aria-hidden="true">
                    folder_open
                  </span>
                  <span>Documentos y Enlaces ({task.attachments.length})</span>
                </span>
                {!isLockedForNonAdmin && (
                  <div className="flex items-center gap-2">
                    <label
                      className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-deep-purple/10 text-deep-purple hover:bg-deep-purple/20 text-[11px] font-label font-medium transition-colors ${
                        uploadingTaskDoc ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[14px] ${uploadingTaskDoc ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      >
                        {uploadingTaskDoc ? 'progress_activity' : 'upload_file'}
                      </span>
                      <span>{uploadingTaskDoc ? 'Subiendo...' : 'Subir archivo'}</span>
                      <input
                        ref={taskDocFileRef}
                        type="file"
                        onChange={handleUploadTaskDocument}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAddTaskLink((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-label font-medium text-deep-purple hover:underline"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {showAddTaskLink ? 'close' : 'add_link'}
                      </span>
                      <span>{showAddTaskLink ? 'Cerrar' : 'Enlace Drive'}</span>
                    </button>
                  </div>
                )}
              </div>

              {showAddTaskLink && !isLockedForNonAdmin && (
                <form
                  onSubmit={handleAddTaskDriveLink}
                  className="rounded-[16px] bg-white/85 border border-sage-green p-2.5 flex flex-col gap-2"
                >
                  <input
                    type="url"
                    required
                    value={taskLinkUrl}
                    onChange={(e) => setTaskLinkUrl(e.target.value)}
                    placeholder="Pega URL de Google Drive, Docs, Sheets o web..."
                    className="rounded-full bg-white border border-sage-green/70 px-3 py-1.5 text-[12px] text-on-pebble-card placeholder:text-pebble-muted/60 focus:outline-none focus:border-primary"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={taskLinkLabel}
                      onChange={(e) => setTaskLinkLabel(e.target.value)}
                      placeholder="Nombre opcional (ej. Planilla de Notas)"
                      className="flex-1 rounded-full bg-white border border-sage-green/70 px-3 py-1.5 text-[12px] text-on-pebble-card placeholder:text-pebble-muted/60 focus:outline-none focus:border-primary"
                    />
                    <button
                      type="submit"
                      disabled={!normalizedTaskLink}
                      className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-[11px] font-label font-medium hover:bg-deep-purple transition-colors disabled:opacity-50"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              {task.attachments.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {task.attachments.map((file, idx) =>
                    file.fileId ? (
                      <DocumentCard
                        key={`${file.fileId}_${idx}`}
                        file={{
                          fileId: file.fileId,
                          name: file.name,
                          mimeType: file.mimeType || 'application/octet-stream',
                          sizeBytes: file.sizeBytes || 0,
                          sizeLabel: file.size,
                        }}
                        isFirebaseConnected={isFirebaseConnected}
                        variant="light"
                        onPreview={onPreviewDocument}
                        onRemove={
                          !isLockedForNonAdmin ? () => handleRemoveTaskAttachment(idx) : undefined
                        }
                      />
                    ) : file.url ? (
                      <LinkCard
                        key={`${file.url}_${idx}`}
                        url={file.url}
                        title={file.name}
                        variant="light"
                        onRemove={
                          !isLockedForNonAdmin ? () => handleRemoveTaskAttachment(idx) : undefined
                        }
                      />
                    ) : (
                      <DocumentCard
                        key={`${file.name}_${idx}`}
                        legacyFileName={file.name}
                        isFirebaseConnected={isFirebaseConnected}
                        variant="light"
                        onRemove={
                          !isLockedForNonAdmin ? () => handleRemoveTaskAttachment(idx) : undefined
                        }
                      />
                    )
                  )}
                </div>
              )}
            </div>

            {/* Admin Assignee Selector */}
            {isAdmin && showAssigneeEditor && (
              <div className="rounded-[16px] bg-white/80 border border-sage-green p-3 flex flex-col gap-2">
                <span className="text-[11px] font-label font-medium text-pebble-muted">
                  Asignar responsables de esta tarea:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const selected = task.assignees.includes(m.uid);
                    return (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={() => toggleAssignee(m.uid)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-label border transition-colors ${
                          selected
                            ? 'bg-column-header text-on-column-header border-column-header'
                            : 'bg-pebble-card text-on-pebble-card border-sage-green'
                        }`}
                      >
                        <Avatar name={m.displayName} photoURL={m.photoURL} sizeClass="w-4 h-4" borderClass="border-0" />
                        <span>{m.displayName.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer: Assignees + Primary Action */}
          <footer className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-sage-green/50">
            <div className="flex items-center gap-2">
              <div className="flex items-center">
                {task.assignees.map((id, idx) => {
                  const m = membersById[id];
                  return (
                    <Avatar
                      key={id}
                      name={m?.displayName || 'Miembro'}
                      photoURL={m?.photoURL}
                      sizeClass="w-8 h-8"
                      borderClass="border-2 border-pebble-card"
                      extraClass={idx > 0 ? '-ml-2' : ''}
                    />
                  );
                })}
              </div>
              <span className="font-body text-[12px] leading-[18px] text-pebble-muted">
                {task.assignees
                  .map((id) => membersById[id]?.displayName.split(' ')[0] || 'Equipo')
                  .join(', ') || 'Sin asignar'}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAssigneeEditor((v) => !v)}
                  title="Editar responsables"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface/10 text-deep-purple hover:bg-primary hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">person_add</span>
                </button>
              )}
            </div>

            {!isLockedForNonAdmin && (
              <button
                type="button"
                onClick={() => onAdvanceStage(task, nextCol.id)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-[11px] leading-[16px] font-medium hover:bg-deep-purple transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>{getAdvanceLabel()}</span>
              </button>
            )}
          </footer>
        </section>

        {/* RIGHT PANE: Real-Time Dedicated Task Chat Thread */}
        <section className="lg:col-span-6 p-6 md:p-8 bg-surface-container text-on-surface-container flex flex-col justify-between gap-4 min-h-[380px] max-h-[44vh] lg:max-h-[92vh]">
          <header className="flex items-center justify-between gap-2 pb-4 border-b border-outline-variant shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-sage-green text-[22px] shrink-0" aria-hidden="true">
                forum
              </span>
              <div className="min-w-0">
                <h3 className="font-title text-[18px] leading-[24px] font-medium text-on-surface-container truncate">
                  Hilo en Tiempo Real
                </h3>
                <p className="font-body text-[12px] leading-[18px] text-soft-lilac truncate">
                  {uniqueParticipants} participantes · Sincronizado en vivo
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isDirector && directorUnlocked && (
                <button
                  type="button"
                  onClick={onLockDirectorMode}
                  title="Bloquear código de Directora"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary/25 text-sage-green border border-sage-green/40 text-[10px] font-label hover:bg-secondary/40 transition-colors"
                >
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    lock_open
                  </span>
                  <span>Directora</span>
                </button>
              )}

              {isDirector && messages.some((m) => !m.isSystemNotice) && (
                <button
                  type="button"
                  onClick={() => {
                    const askConfirm = () => setConfirmClearThread(true);
                    if (directorUnlocked) {
                      askConfirm();
                    } else {
                      onRequestDirectorUnlock('borrar todo este hilo', askConfirm);
                    }
                  }}
                  title="Borrar hilo completo (solo Directora)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high text-[#FFB4AB] border border-[#FFB4AB]/30 hover:bg-[#93000A]/40 text-[11px] font-label transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    delete_sweep
                  </span>
                  <span className="hidden sm:inline">Borrar hilo</span>
                </button>
              )}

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
            </div>
          </header>

          {confirmClearThread && isDirector && (
            <div className="rounded-[16px] bg-[#93000A]/30 border border-[#FFB4AB]/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <p className="text-[12px] text-[#FFDAD6]">
                ¿Eliminar todos los mensajes de este hilo? Se notificará a todo el equipo.
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearThread(false)}
                  className="px-3 py-1 rounded-full bg-surface-container text-[11px] text-on-surface"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmClearThread(false);
                    await onClearThread(task.id);
                  }}
                  className="px-3 py-1 rounded-full bg-[#BA1A1A] text-white text-[11px] font-medium"
                >
                  Sí, borrar hilo
                </button>
              </div>
            </div>
          )}

          {/* Real-Time Chat History */}
          <div className="flex-1 overflow-y-auto organic-scroll flex flex-col gap-4 py-1 pr-1">
            {messages.length === 0 && (
              <div className="my-auto text-center py-6 text-[12px] text-soft-lilac/80">
                Inicia la conversación en tiempo real de esta tarea. Puedes pegar URLs de imágenes o subir fotos directamente.
              </div>
            )}

            {messages.map((msg) => {
              if (msg.isSystemNotice) {
                return (
                  <div
                    key={msg.id}
                    role="status"
                    className="mx-auto w-full max-w-[380px] rounded-[18px] bg-[#93000A]/22 border border-[#FFB4AB]/40 px-4 py-3 flex items-start gap-2.5"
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
                          {msg.pending ? 'Enviando...' : formatMsgTime(msg.createdAtMs)}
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
              const imgBroken = brokenImages[msg.id];
              const inlineImg = !msg.imageUrl ? extractImageUrlFromText(msg.text) : null;
              const displayImage = msg.imageUrl || inlineImg || '';
              const isEditingThis = editingMessageId === msg.id;

              const triggerEdit = () => {
                const startEdit = () => {
                  setEditingMessageId(msg.id);
                  setEditingMessageText(msg.text);
                };
                if (directorUnlocked) {
                  startEdit();
                } else {
                  onRequestDirectorUnlock('editar este mensaje del hilo', startEdit);
                }
              };

              const triggerDelete = () => {
                const runDelete = () => {
                  void onDeleteMessage(task.id, msg.id);
                };
                if (directorUnlocked) {
                  runDelete();
                } else {
                  onRequestDirectorUnlock('borrar este mensaje del hilo', runDelete);
                }
              };

              return (
                <div key={msg.id} className="flex items-start gap-2.5 group">
                  <Avatar
                    name={authorName}
                    photoURL={authorPhoto}
                    sizeClass="w-8 h-8"
                    borderClass={isSelf ? 'border border-sage-green' : 'border border-soft-lilac'}
                  />
                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-label text-[11px] leading-[16px] font-medium truncate ${
                          isSelf ? 'text-sage-green' : 'text-soft-lilac'
                        }`}
                      >
                        {authorName}
                        {authorRole ? ` · ${authorRole}` : ''}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                          {msg.pending ? 'Enviando...' : formatMsgTime(msg.createdAtMs)}
                          {msg.edited ? ' · editado' : ''}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`rounded-[18px] px-4 py-2.5 flex flex-col gap-2 ${
                        isSelf
                          ? selfBubbleClasses
                          : 'bg-surface-container-high border border-outline-variant text-on-surface'
                      }`}
                    >
                      {isEditingThis ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const trimmed = editingMessageText.trim();
                            if (!trimmed) return;
                            await onEditMessage(task.id, msg.id, trimmed);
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
                          <p className="font-body text-[12px] leading-[18px] break-words">
                            <MentionText text={msg.text} />
                          </p>
                        )
                      )}

                      {msg.audioUrl && (
                        <AudioMessagePlayer
                          src={msg.audioUrl}
                          durationSec={msg.audioDurationSec}
                          variant={isSelf ? 'self' : 'other'}
                        />
                      )}

                      {displayImage && !imgBroken && (
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(displayImage, msg.imageAlt || authorName)}
                          className="rounded-[14px] overflow-hidden border border-sage-green/40 bg-surface/20 text-left group relative"
                        >
                          <img
                            src={displayImage}
                            alt={msg.imageAlt || 'Imagen adjunta en el hilo'}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [msg.id]: true }))
                            }
                            className="w-full max-h-48 object-cover transition-transform duration-150 group-hover:scale-[1.02]"
                          />
                        </button>
                      )}

                      {displayImage && imgBroken && (
                        <div className="rounded-[14px] border border-sage-green/40 bg-surface-container px-3 py-2 flex items-center gap-2 text-[12px] text-soft-lilac">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            image
                          </span>
                          <span className="truncate">{msg.imageAlt || 'Imagen no disponible'}</span>
                        </div>
                      )}

                      {msg.fileAttachment ? (
                        <DocumentCard
                          file={msg.fileAttachment}
                          isFirebaseConnected={isFirebaseConnected}
                          variant="dark"
                          onPreview={onPreviewDocument}
                        />
                      ) : msg.attachment ? (
                        normalizeExternalUrl(msg.attachment) ? (
                          <LinkCard url={msg.attachment} variant="dark" />
                        ) : (
                          <DocumentCard
                            legacyFileName={msg.attachment}
                            isFirebaseConnected={isFirebaseConnected}
                            variant="dark"
                          />
                        )
                      ) : null}

                      {/* Rich Clickable Google Drive / Web Link Cards detected in message text */}
                      {!isEditingThis &&
                        extractLinksFromText(msg.text, displayImage || undefined).map((link) => (
                          <LinkCard key={link.url} url={link.url} variant="dark" />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Live Image URL Preview while composing */}
          {(isLikelyImageUrl(imageUrl) || detectedInlineUrl) && (
            <div className="flex items-center gap-3 p-2 rounded-[16px] bg-surface-container-high border border-sage-green/60 shrink-0">
              <img
                src={imageUrl.trim() || detectedInlineUrl || ''}
                alt="Vista previa en vivo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-[10px] object-cover border border-outline-variant shrink-0 bg-surface"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-label text-sage-green">
                  Vista previa de imagen en tiempo real
                </p>
                <p className="text-[11px] text-soft-lilac truncate">
                  {imageUrl.trim() || detectedInlineUrl}
                </p>
              </div>
            </div>
          )}

          {/* Live Google Drive / External Link Preview while composing */}
          {(normalizedThreadLink || detectedThreadLinks.length > 0) && (
            <div className="shrink-0">
              <LinkCard
                url={normalizedThreadLink || detectedThreadLinks[0].url}
                title={threadLinkLabel.trim() || undefined}
                variant="dark"
                onRemove={
                  normalizedThreadLink
                    ? () => {
                        setThreadLinkUrl('');
                        setThreadLinkLabel('');
                      }
                    : undefined
                }
              />
            </div>
          )}

          {/* Google Drive / Web Link Popover Bar */}
          {showLinkBar && (
            <div className="flex flex-col gap-2 p-2.5 rounded-[18px] bg-surface-container-high border border-sage-green/60 shrink-0">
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
                >
                  <span className="material-symbols-outlined text-[15px]">close</span>
                </button>
              </div>
              <input
                type="url"
                value={threadLinkUrl}
                onChange={(e) => setThreadLinkUrl(e.target.value)}
                placeholder="Pega enlace de Google Drive, Docs, Sheets o web..."
                aria-label="Pegar enlace de Google Drive"
                className="w-full rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={threadLinkLabel}
                  onChange={(e) => setThreadLinkLabel(e.target.value)}
                  placeholder="Título opcional (ej. Carpeta Evidencias)"
                  aria-label="Título del enlace"
                  className="flex-1 rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!normalizedThreadLink}
                  onClick={() => {
                    const fakeEvent = { preventDefault: () => {} } as FormEvent;
                    void handleSubmitMessage(fakeEvent);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-secondary text-on-secondary font-label text-[11px] font-medium whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                >
                  Enviar enlace
                </button>
              </div>
            </div>
          )}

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
                Enviar URL
              </button>
              <label className="cursor-pointer inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-label text-[11px] font-medium whitespace-nowrap hover:bg-sage-green transition-colors">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  upload
                </span>
                <span>{uploading ? 'Subiendo...' : 'Subir'}</span>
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
              {members.slice(0, 8).map((member) => (
                <button
                  key={member.uid}
                  type="button"
                  onClick={() => handleInsertMention(member.handle)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-on-surface text-[11px] font-label hover:bg-primary-soft hover:text-on-primary-soft transition-colors"
                >
                  <Avatar name={member.displayName} photoURL={member.photoURL} sizeClass="w-4 h-4" borderClass="border-0" />
                  <span>{member.handle}</span>
                </button>
              ))}
            </div>
          )}

          {/* Voice Note Recorder / Preview Bar */}
          {showVoiceRecorder && (
            <div className="-mx-3">
              <VoiceRecorderBar
                autoStart={true}
                onSendAudio={async ({ audioUrl, audioDurationSec }) => {
                  const caption = commentText.trim();
                  setCommentText('');
                  await onSendMessage({
                    taskId: task.id,
                    text: caption,
                    audioUrl,
                    audioDurationSec,
                  });
                }}
                onCancel={() => setShowVoiceRecorder(false)}
              />
            </div>
          )}

          {/* Composer — Spacious Two-Row Layout with Full-Width Multiline Textarea */}
          <form
            onSubmit={handleSubmitMessage}
            className="pt-3 border-t border-outline-variant flex flex-col gap-2 shrink-0"
          >
            <textarea
              ref={inputRef}
              rows={2}
              value={commentText}
              onChange={(e) => {
                setCommentText(e.target.value);
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${Math.min(130, Math.max(52, e.currentTarget.scrollHeight))}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const fakeEvent = { preventDefault: () => {} } as FormEvent;
                  void handleSubmitMessage(fakeEvent);
                }
              }}
              placeholder="Escribe tu comentario o pega un enlace de Drive... (Enter para enviar)"
              aria-label="Escribir comentario en el hilo"
              className="w-full min-h-[52px] max-h-[130px] rounded-[18px] bg-surface-container-high border border-outline-variant px-4 py-2.5 text-[13px] leading-[19px] text-on-surface placeholder:text-soft-lilac/60 focus:border-sage-green focus:outline-none resize-none organic-scroll"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowLinkBar((v) => !v);
                    setShowImageBar(false);
                    setShowVoiceRecorder(false);
                  }}
                  title="Compartir enlace de Google Drive o documento"
                  aria-label="Compartir enlace de Google Drive o documento"
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant transition-colors shrink-0 ${
                    showLinkBar
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-surface-container-high text-[#79B4FF] hover:bg-secondary hover:text-on-secondary'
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
                    setShowVoiceRecorder(false);
                  }}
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

                <button
                  type="button"
                  onClick={() => {
                    setShowVoiceRecorder((v) => !v);
                    setShowImageBar(false);
                    setShowLinkBar(false);
                  }}
                  title="Grabar o enviar nota de voz"
                  aria-label="Grabar o enviar nota de voz"
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors shrink-0 ${
                    showVoiceRecorder
                      ? 'bg-[#BA1A1A] text-white border-[#FFB4AB] animate-pulse'
                      : 'bg-surface-container-high text-[#FFB4AB] border-outline-variant hover:bg-[#BA1A1A] hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                    mic
                  </span>
                </button>

                <label
                  title="Subir cualquier documento (PDF, Word, Excel, PowerPoint, etc.)"
                  aria-label="Adjuntar archivo"
                  className={`cursor-pointer inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high text-soft-lilac hover:text-on-surface border border-outline-variant transition-colors shrink-0 ${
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
              </div>

              <button
                type="submit"
                disabled={!commentText.trim() && !imageUrl.trim() && !normalizedThreadLink}
                aria-label="Enviar comentario"
                className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-full bg-primary-soft text-on-primary-soft font-label text-[12px] font-medium hover:bg-sage-green hover:text-on-secondary transition-colors duration-150 shrink-0 disabled:opacity-45"
              >
                <span>Enviar</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
              </button>
            </div>
          </form>
        </section>
      </article>
    </div>
  );
}
