import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AVAILABLE_ICONS, COLUMNS } from '../data/initialData';
import { uploadDocumentFile } from '../lib/fileStorage';
import { compressImageFileToDataUrl, isLikelyImageUrl } from '../lib/imageUtils';
import { describeLink, normalizeExternalUrl } from '../lib/linkUtils';
import type {
  ColumnId,
  MemberProfile,
  RoleItem,
  SharedFileRef,
  TaskAttachment,
} from '../types/board';
import { Avatar } from './Avatar';
import { DocumentCard } from './DocumentCard';
import { LinkCard } from './LinkCard';

interface NewTaskModalProps {
  open: boolean;
  defaultColumn: ColumnId;
  defaultDate?: string;
  currentUserId: string;
  isFirebaseConnected: boolean;
  members: MemberProfile[];
  roles: RoleItem[];
  onClose: () => void;
  onNotify?: (msg: string) => void;
  onCreate: (payload: {
    title: string;
    subtitle: string;
    department: string;
    description: string;
    column: ColumnId;
    icon: string;
    assignees: string[];
    imageUrl: string;
    attachments?: TaskAttachment[];
    dueDate?: string;
    dueTime?: string;
  }) => Promise<void>;
}

export function NewTaskModal({
  open,
  defaultColumn,
  defaultDate = '2026-12-04',
  currentUserId,
  isFirebaseConnected,
  members,
  roles,
  onClose,
  onNotify,
  onCreate,
}: NewTaskModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [department, setDepartment] = useState('Dirección Secundaria');
  const [description, setDescription] = useState('');
  const [column, setColumn] = useState<ColumnId>(defaultColumn);
  const [icon, setIcon] = useState('spa');
  const [assignees, setAssignees] = useState<string[]>([currentUserId]);
  const [imageUrl, setImageUrl] = useState('');
  const [driveLinkUrl, setDriveLinkUrl] = useState('');
  const [driveLinkTitle, setDriveLinkTitle] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<SharedFileRef[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [dueDate, setDueDate] = useState(defaultDate);
  const [dueTime, setDueTime] = useState('10:00');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const docUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setColumn(defaultColumn);
    if (open) {
      setDueDate(defaultDate);
      if (assignees.length === 0 && currentUserId) {
        setAssignees([currentUserId]);
      }
    }
  }, [defaultColumn, defaultDate, open, currentUserId, assignees.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleAssignee = (id: string) => {
    setAssignees((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id].slice(0, 10);
    });
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFileToDataUrl(file, 900, 0.76);
    setImageUrl(compressed);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleUploadDocument = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadDocumentFile(file, {
        isFirebaseConnected,
        uploadedBy: currentUserId,
      });
      setUploadedFiles((prev) => [...prev, uploaded].slice(0, 8));
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo subir el documento.'
      );
    } finally {
      setUploadingFile(false);
      if (docUploadRef.current) docUploadRef.current.value = '';
    }
  };

  const normalizedDriveLink = normalizeExternalUrl(driveLinkUrl);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    setSaving(true);
    try {
      const initialAttachments: TaskAttachment[] = uploadedFiles.map((f) => ({
        name: f.name,
        size: f.sizeLabel,
        fileId: f.fileId,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
      }));
      if (normalizedDriveLink) {
        const info = describeLink(normalizedDriveLink);
        initialAttachments.push({
          name: driveLinkTitle.trim() || info?.providerLabel || 'Enlace de Drive',
          size: info?.providerLabel || 'Enlace',
          url: normalizedDriveLink,
        });
      }

      await onCreate({
        title: trimmedTitle,
        subtitle: subtitle.trim() || 'Nueva gestión asignada',
        department: department.trim() || 'Dirección Secundaria',
        description:
          description.trim() || 'Tarea creada desde el tablero de coordinación orgánica.',
        column,
        icon,
        assignees,
        imageUrl: imageUrl.trim(),
        attachments: initialAttachments.slice(0, 10),
        dueDate: dueDate.trim() || undefined,
        dueTime: dueTime.trim() || undefined,
      });
      setTitle('');
      setSubtitle('');
      setDescription('');
      setImageUrl('');
      setDriveLinkUrl('');
      setDriveLinkTitle('');
      setUploadedFiles([]);
      setIcon('spa');
      setAssignees([currentUserId]);
      onClose();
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
        aria-labelledby="new-task-title"
        onClick={(e) => e.stopPropagation()}
        className="rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto organic-scroll shadow-2xl"
      >
        <header className="flex items-center justify-between pb-4 border-b border-outline-variant">
          <h2
            id="new-task-title"
            className="font-headline text-[18px] leading-[24px] font-medium text-on-surface-container-high"
          >
            Nueva Tarjeta y Asignación
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-soft-lilac hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="pt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="new-task-name" className="font-label text-[11px] text-soft-lilac">
              Título de la tarea
            </label>
            <input
              id="new-task-name"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Planificación Día del Libro"
              className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[14px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="new-task-dept" className="font-label text-[11px] text-soft-lilac">
                Área / Comité / Rol
              </label>
              <select
                id="new-task-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              >
                <option value="Dirección Secundaria">Dirección Secundaria</option>
                {roles.map((r) => (
                  <option key={r.id} value={`${r.name} · ${r.rank}`}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="new-task-column" className="font-label text-[11px] text-soft-lilac">
                Columna inicial
              </label>
              <select
                id="new-task-column"
                value={column}
                onChange={(e) => setColumn(e.target.value as ColumnId)}
                className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              >
                {COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="new-task-due-date" className="font-label text-[11px] text-soft-lilac">
                Fecha en Agenda Mensual
              </label>
              <input
                id="new-task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="new-task-due-time" className="font-label text-[11px] text-soft-lilac">
                Hora de entrega / sesión
              </label>
              <input
                id="new-task-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface focus:border-sage-green focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-task-subtitle" className="font-label text-[11px] text-soft-lilac">
              Subtítulo breve
            </label>
            <input
              id="new-task-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Ej. Comité Evaluación · Revisión semestral"
              className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="new-task-desc" className="font-label text-[11px] text-soft-lilac">
              Descripción
            </label>
            <textarea
              id="new-task-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalles clave o acuerdos esperados..."
              className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none resize-none"
            />
          </div>

          {/* Optional cover image URL or file upload with live preview */}
          <div className="flex flex-col gap-1.5">
            <label className="font-label text-[11px] text-soft-lilac">
              Imagen o URL de referencia (opcional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={imageUrl.startsWith('data:image/') ? '(Imagen cargada desde dispositivo)' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (se visualiza en tiempo real)"
                className="flex-1 rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
              />
              <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] font-label font-medium whitespace-nowrap hover:bg-sage-green transition-colors">
                <span className="material-symbols-outlined text-[15px]">upload</span>
                <span>Subir</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>
            {isLikelyImageUrl(imageUrl) && (
              <div className="rounded-[14px] overflow-hidden border border-sage-green/50 mt-1">
                <img
                  src={imageUrl}
                  alt="Vista previa de tarjeta"
                  referrerPolicy="no-referrer"
                  className="w-full h-24 object-cover"
                />
              </div>
            )}
          </div>

          {/* Optional Document Upload & Google Drive Link */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-label text-[11px] text-soft-lilac flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px] text-sage-green" aria-hidden="true">
                  folder_open
                </span>
                <span>Documentos o enlaces de Google Drive (opcional)</span>
              </label>
              <label
                className={`cursor-pointer inline-flex items-center gap-1 px-3 py-1 rounded-full bg-secondary/25 text-sage-green border border-sage-green/45 hover:bg-secondary/40 text-[11px] font-label font-medium transition-colors ${
                  uploadingFile ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[14px] ${uploadingFile ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                >
                  {uploadingFile ? 'progress_activity' : 'upload_file'}
                </span>
                <span>{uploadingFile ? 'Subiendo...' : 'Subir archivo'}</span>
                <input
                  ref={docUploadRef}
                  type="file"
                  onChange={handleUploadDocument}
                  className="hidden"
                />
              </label>
            </div>

            {uploadedFiles.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {uploadedFiles.map((f, idx) => (
                  <DocumentCard
                    key={`${f.fileId}_${idx}`}
                    file={f}
                    isFirebaseConnected={isFirebaseConnected}
                    variant="dark"
                    onRemove={() =>
                      setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                ))}
              </div>
            )}

            <input
              type="url"
              value={driveLinkUrl}
              onChange={(e) => setDriveLinkUrl(e.target.value)}
              placeholder="O pega enlace de Google Drive, Docs, Sheets..."
              className="rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
            />
            {driveLinkUrl.trim() && (
              <input
                type="text"
                value={driveLinkTitle}
                onChange={(e) => setDriveLinkTitle(e.target.value)}
                placeholder="Nombre del documento o carpeta (opcional)"
                className="rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
              />
            )}
            {normalizedDriveLink && (
              <LinkCard
                url={normalizedDriveLink}
                title={driveLinkTitle.trim() || undefined}
                variant="dark"
                onRemove={() => {
                  setDriveLinkUrl('');
                  setDriveLinkTitle('');
                }}
              />
            )}
          </div>

          {/* Dynamic Team Assignees */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-soft-lilac">
              Asignar a integrantes del equipo
            </span>
            <div className="flex flex-wrap gap-2">
              {members.map((member) => {
                const selected = assignees.includes(member.uid);
                return (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => toggleAssignee(member.uid)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-label border transition-colors ${
                      selected
                        ? 'bg-secondary text-on-secondary border-secondary'
                        : 'bg-surface-container text-soft-lilac border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Avatar
                      name={member.displayName}
                      photoURL={member.photoURL}
                      sizeClass="w-5 h-5"
                      borderClass="border-0"
                    />
                    <span>{member.displayName.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-soft-lilac">Ícono temático</span>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_ICONS.map((item) => (
                <button
                  key={item.icon}
                  type="button"
                  title={item.label}
                  onClick={() => setIcon(item.icon)}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
                    icon === item.icon
                      ? 'bg-primary-soft text-on-primary-soft border-primary-soft'
                      : 'bg-surface-container text-soft-lilac border-outline-variant hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-surface-container text-on-surface font-label text-[14px] hover:bg-surface transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 rounded-full bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-deep-purple transition-colors disabled:opacity-60"
            >
              {saving ? 'Creando...' : 'Crear Tarjeta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
