import { useEffect, useState, type FormEvent } from 'react';
import { AVAILABLE_ICONS, COLUMNS, TEAM } from '../data/initialData';
import type { ColumnId, TeamMemberId } from '../types/board';
import { Avatar } from './Avatar';

interface NewTaskModalProps {
  open: boolean;
  defaultColumn: ColumnId;
  currentUserId: TeamMemberId;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    subtitle: string;
    description: string;
    column: ColumnId;
    icon: string;
    assignees: TeamMemberId[];
  }) => void;
}

export function NewTaskModal({
  open,
  defaultColumn,
  currentUserId,
  onClose,
  onCreate,
}: NewTaskModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [column, setColumn] = useState<ColumnId>(defaultColumn);
  const [icon, setIcon] = useState('spa');
  const [assignees, setAssignees] = useState<TeamMemberId[]>([currentUserId]);

  useEffect(() => {
    setColumn(defaultColumn);
  }, [defaultColumn, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleAssignee = (id: TeamMemberId) => {
    setAssignees((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    onCreate({
      title: trimmedTitle,
      subtitle: subtitle.trim() || 'Nueva gestión asignada',
      description:
        description.trim() || 'Tarea creada desde el tablero de coordinación orgánica.',
      column,
      icon,
      assignees,
    });
    setTitle('');
    setSubtitle('');
    setDescription('');
    setIcon('spa');
    setAssignees([currentUserId]);
    onClose();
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
        className="rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 max-w-lg w-full shadow-2xl"
      >
        <header className="flex items-center justify-between pb-4 border-b border-outline-variant">
          <h2
            id="new-task-title"
            className="font-headline text-[18px] leading-[24px] font-medium text-on-surface-container-high"
          >
            Nueva Tarjeta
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
              <label htmlFor="new-task-subtitle" className="font-label text-[11px] text-soft-lilac">
                Subtítulo breve
              </label>
              <input
                id="new-task-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ej. Biblioteca y Lenguaje"
                className="rounded-[18px] bg-surface-container border border-outline-variant px-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/50 focus:border-sage-green focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="new-task-column" className="font-label text-[11px] text-soft-lilac">
                Columna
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

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[11px] text-soft-lilac">Responsables</span>
            <div className="flex flex-wrap gap-2">
              {Object.values(TEAM).map((member) => {
                const selected = assignees.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleAssignee(member.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-label border transition-colors ${
                      selected
                        ? 'bg-secondary text-on-secondary border-secondary'
                        : 'bg-surface-container text-soft-lilac border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    <Avatar member={member} sizeClass="w-5 h-5" borderClass="border-0" />
                    <span>{member.shortName}</span>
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
              className="px-6 py-2 rounded-full bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-deep-purple transition-colors"
            >
              Crear Tarjeta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
