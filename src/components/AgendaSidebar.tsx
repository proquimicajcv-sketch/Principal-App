import { useMemo, useState, type FormEvent } from 'react';
import type { CalendarEventItem, TaskItem } from '../types/board';

interface AgendaSidebarProps {
  selectedDate: string; // YYYY-MM-DD
  viewYear: number;
  viewMonth: number; // 0-11
  tasks: TaskItem[];
  localEvents: CalendarEventItem[];
  googleEvents: CalendarEventItem[];
  googleConnected: boolean;
  googleEmail: string | null;
  googleSyncing: boolean;
  googleError: string | null;
  onSelectDate: (isoDate: string) => void;
  onChangeMonth: (year: number, monthIndex: number) => void;
  onSyncGoogleCalendar: () => Promise<void>;
  onDisconnectGoogleCalendar: () => void;
  onOpenTask: (taskId: string) => void;
  onAddLocalEvent: (payload: {
    title: string;
    date: string;
    startTime: string;
    description: string;
  }) => void;
  onRequestGoogleExport: (payload: {
    title: string;
    date: string;
    startTime: string;
    description: string;
  }) => void;
  onCloseMobile?: () => void;
}

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function format12Hour(hhmm?: string): string {
  if (!hhmm || !hhmm.includes(':')) return '9:00 AM';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

function formatSelectedHeading(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const day = parts[2];
  const monthName = MONTH_NAMES_ES[(parts[1] || 1) - 1] || '';
  return `${day} de ${monthName}`;
}

function GoogleCalendarMiniIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="3" y="4" width="18" height="17" rx="3" fill="#FFFFFF" stroke="#DADCE0" />
      <path d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2H3V7z" fill="#4285F4" />
      <path d="M16 4h2a3 3 0 0 1 3 3v2h-5V4z" fill="#1967D2" />
      <path d="M16 16h5v2a3 3 0 0 1-3 3h-2v-5z" fill="#EA4335" />
      <path d="M3 16h5v5H6a3 3 0 0 1-3-3v-2z" fill="#34A853" />
      <path d="M8 16h8v5H8v-5z" fill="#FBBC04" />
      <rect x="7" y="10" width="10" height="7" rx="1" fill="#FFFFFF" />
      <text
        x="12"
        y="15.5"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="700"
        fill="#1A73E8"
        fontFamily="sans-serif"
      >
        31
      </text>
    </svg>
  );
}

function KanbanFourDotsIcon() {
  return (
    <span className="grid grid-cols-2 gap-[3px] w-4 h-4 shrink-0" aria-hidden="true">
      <span className="rounded-[2px] bg-[#9E80C6]" />
      <span className="rounded-[2px] bg-[#9E80C6]" />
      <span className="rounded-[2px] bg-[#669B79]" />
      <span className="rounded-[2px] bg-[#9E80C6]" />
    </span>
  );
}

type DayAgendaEntry =
  | {
      kind: 'event';
      sortKey: string;
      event: CalendarEventItem;
    }
  | {
      kind: 'task';
      sortKey: string;
      task: TaskItem;
    };

export function AgendaSidebar({
  selectedDate,
  viewYear,
  viewMonth,
  tasks,
  localEvents,
  googleEvents,
  googleConnected,
  googleEmail,
  googleSyncing,
  googleError,
  onSelectDate,
  onChangeMonth,
  onSyncGoogleCalendar,
  onDisconnectGoogleCalendar,
  onOpenTask,
  onAddLocalEvent,
  onRequestGoogleExport,
  onCloseMobile,
}: AgendaSidebarProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newDesc, setNewDesc] = useState('');
  const [alsoPushGoogle, setAlsoPushGoogle] = useState(false);

  const allEvents = useMemo(() => {
    return [...googleEvents, ...localEvents];
  }, [googleEvents, localEvents]);

  // Build lookup sets of dates with Kanban tasks vs Google/Agenda events
  const taskDateSet = useMemo(() => {
    const s = new Set<string>();
    tasks.forEach((t) => {
      if (t.dueDate) s.add(t.dueDate);
    });
    return s;
  }, [tasks]);

  const eventDateSet = useMemo(() => {
    const s = new Set<string>();
    allEvents.forEach((ev) => {
      if (ev.date) s.add(ev.date);
    });
    return s;
  }, [allEvents]);

  // Build calendar cells for viewYear / viewMonth
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Chronological agenda items for selectedDate
  const dayAgenda = useMemo<DayAgendaEntry[]>(() => {
    const items: DayAgendaEntry[] = [];
    allEvents
      .filter((ev) => ev.date === selectedDate)
      .forEach((event) => {
        items.push({
          kind: 'event',
          sortKey: event.startTime || '08:00',
          event,
        });
      });

    tasks
      .filter((t) => t.dueDate === selectedDate)
      .forEach((task) => {
        items.push({
          kind: 'task',
          sortKey: task.dueTime || '10:00',
          task,
        });
      });

    return items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [allEvents, tasks, selectedDate]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  };

  const handleCreateEvent = (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const payload = {
      title,
      date: selectedDate,
      startTime: newTime || '09:00',
      description: newDesc.trim(),
    };
    if (alsoPushGoogle) {
      onRequestGoogleExport(payload);
    } else {
      onAddLocalEvent(payload);
    }
    setNewTitle('');
    setNewDesc('');
    setAlsoPushGoogle(false);
    setShowAddForm(false);
  };

  return (
    <aside
      aria-label="Agenda Mensual"
      className="w-full rounded-[28px] bg-[#9E97B1]/92 backdrop-blur-md border border-white/25 shadow-xl p-4 text-[#231F2F] flex flex-col gap-4"
    >
      {/* Top Heading */}
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="font-headline text-[19px] leading-[24px] font-semibold tracking-tight text-[#231F2F]">
          Agenda Mensual
        </h2>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar Agenda Mensual"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/50 text-[#231F2F] hover:bg-white/80 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        )}
      </div>

      {/* Crisp White Organic Mini Monthly Calendar Card */}
      <div className="rounded-[22px] bg-[#FAF9FC] text-[#242131] p-3.5 shadow-sm border border-black/5 flex flex-col gap-3">
        {/* Month / Year & Google Calendar Sync Status */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mes anterior"
              className="w-6 h-6 rounded-full hover:bg-black/5 inline-flex items-center justify-center text-[#5A546A] transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                chevron_left
              </span>
            </button>
            <span className="font-headline text-[14px] font-semibold text-[#242131] truncate">
              {MONTH_NAMES_ES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Mes siguiente"
              className="w-6 h-6 rounded-full hover:bg-black/5 inline-flex items-center justify-center text-[#5A546A] transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSyncGoogleCalendar}
            disabled={googleSyncing}
            title={
              googleConnected
                ? `Sincronizado con ${googleEmail || 'Google Calendar'} (clic para actualizar)`
                : 'Sincronizar con Google Calendar'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-label font-medium border transition-colors shrink-0 ${
              googleConnected
                ? 'bg-[#EEF6F0] text-[#265B3A] border-[#9BC2A8] hover:bg-[#DFEFE4]'
                : 'bg-white text-[#2F2B3D] border-[#D7D2E2] hover:border-[#89AC93] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
            }`}
          >
            <GoogleCalendarMiniIcon />
            <span>
              {googleSyncing
                ? 'Sinc...'
                : googleConnected
                  ? 'Sincronizado'
                  : 'Sincronizar'}
            </span>
          </button>
        </div>

        {/* Google Sync Info / Error Strip */}
        {googleConnected && googleEmail && (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-[10px] bg-[#EEF6F0] text-[10px] text-[#2D5F40]">
            <span className="truncate">{googleEmail}</span>
            <button
              type="button"
              onClick={onDisconnectGoogleCalendar}
              className="underline hover:text-[#183825] shrink-0"
            >
              Salir
            </button>
          </div>
        )}
        {googleError && (
          <p className="text-[10px] leading-[14px] text-[#9E2A2B] bg-[#FDECEC] rounded-[10px] px-2.5 py-1.5">
            {googleError}
          </p>
        )}

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 text-center">
          {WEEKDAYS_ES.map((wd) => (
            <span
              key={wd}
              className="font-label text-[10px] font-medium text-[#7B748B] py-0.5"
            >
              {wd}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty_${idx}`} className="h-9" />;
            }
            const isSelected = cell.iso === selectedDate;
            const hasTask = taskDateSet.has(cell.iso);
            const hasEvent = eventDateSet.has(cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => onSelectDate(cell.iso!)}
                className="flex flex-col items-center justify-start pt-0.5 h-9 group focus:outline-none"
              >
                <span
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-[12px] leading-none transition-colors ${
                    isSelected
                      ? 'bg-[#89AC93] text-[#17281C] font-semibold shadow-sm'
                      : 'text-[#2E2A3B] group-hover:bg-[#ECE8F4]'
                  }`}
                >
                  {cell.day}
                </span>
                <span className="flex items-center justify-center gap-0.5 h-2 mt-0.5">
                  {hasTask && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#7C5BA6]"
                      title="Tarea Kanban"
                    />
                  )}
                  {hasEvent && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#5E9472]"
                      title="Evento Google"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="pt-2 border-t border-[#ECE9F2] flex flex-col gap-1 text-[11px] text-[#3F3A4D]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7C5BA6] shrink-0" />
            <span>Tarea Kanban</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#5E9472] shrink-0" />
            <span>Evento Google</span>
          </div>
        </div>
      </div>

      {/* Selected Day Chronological Agenda Header */}
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="font-headline text-[14px] font-semibold text-[#231F2F] truncate">
          Agenda del Día: {formatSelectedHeading(selectedDate)}
        </h3>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          title="Agregar evento en este día"
          aria-label="Agregar evento en este día"
          className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/75 hover:bg-white text-[#2F2A3E] shadow-xs transition-colors shrink-0"
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
            {showAddForm ? 'close' : 'add'}
          </span>
        </button>
      </div>

      {/* Quick Add Event Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateEvent}
          className="rounded-[18px] bg-[#FAF9FC] p-3 border border-black/5 shadow-sm flex flex-col gap-2"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Título del evento o reunión..."
            className="rounded-[12px] bg-white border border-[#DCD6E6] px-3 py-1.5 text-[12px] text-[#242131] placeholder:text-[#8E86A0] focus:border-[#5E9472] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="rounded-[12px] bg-white border border-[#DCD6E6] px-2.5 py-1 text-[12px] text-[#242131] focus:border-[#5E9472] focus:outline-none"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Nota breve (opcional)"
              className="flex-1 min-w-0 rounded-[12px] bg-white border border-[#DCD6E6] px-2.5 py-1 text-[12px] text-[#242131] placeholder:text-[#8E86A0] focus:border-[#5E9472] focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-[11px] text-[#3F3A4D] cursor-pointer">
            <input
              type="checkbox"
              checked={alsoPushGoogle}
              onChange={(e) => setAlsoPushGoogle(e.target.checked)}
              className="rounded accent-[#5E9472]"
            />
            <span>Subir también a Google Calendar</span>
          </label>
          <button
            type="submit"
            className="w-full py-1.5 rounded-full bg-[#5E9472] text-white font-label text-[12px] font-medium hover:bg-[#4B7E5E] transition-colors"
          >
            Guardar en Agenda
          </button>
        </form>
      )}

      {/* Chronological Cards List */}
      <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto organic-scroll pr-0.5">
        {dayAgenda.length === 0 ? (
          <div className="rounded-[16px] bg-white/60 border border-white/40 px-3.5 py-5 text-center">
            <p className="text-[12px] font-medium text-[#363147]">
              Sin eventos ni entregas este día
            </p>
            <p className="text-[11px] text-[#5B546E] mt-0.5">
              Pulsa + para agendar o sincroniza Google Calendar
            </p>
          </div>
        ) : (
          dayAgenda.map((entry) => {
            if (entry.kind === 'event') {
              const ev = entry.event;
              return (
                <div
                  key={ev.id}
                  className="rounded-[16px] bg-[#FAF9FC] text-[#242131] shadow-sm border border-black/5 overflow-hidden flex items-stretch"
                >
                  <div className="w-2 bg-[#639877] shrink-0" />
                  <div className="flex-1 px-3 py-2.5 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#6E6780]">
                        {format12Hour(ev.startTime)}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ev.source === 'local' && (
                          <button
                            type="button"
                            onClick={() =>
                              onRequestGoogleExport({
                                title: ev.title,
                                date: ev.date,
                                startTime: ev.startTime,
                                description: ev.description || '',
                              })
                            }
                            title="Exportar a Google Calendar"
                            className="text-[10px] font-label text-[#3D7251] hover:underline"
                          >
                            + Google
                          </button>
                        )}
                        <GoogleCalendarMiniIcon />
                      </div>
                    </div>
                    <p className="font-title text-[13px] leading-[18px] font-medium text-[#242131] break-words">
                      {ev.title}
                    </p>
                    {ev.description && (
                      <p className="text-[11px] leading-[15px] text-[#6E6780] line-clamp-2">
                        {ev.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            }

            const task = entry.task;
            return (
              <div
                key={`cal_task_${task.id}`}
                className="rounded-[16px] bg-[#FAF9FC] text-[#242131] shadow-sm border border-black/5 overflow-hidden flex items-stretch group hover:shadow-md transition-shadow"
              >
                <div className="w-2 bg-[#9F82C7] shrink-0" />
                <div className="flex-1 px-3 py-2.5 min-w-0 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#6E6780]">
                      {format12Hour(task.dueTime)}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onRequestGoogleExport({
                            title: `Entrega: ${task.title}`,
                            date: task.dueDate || selectedDate,
                            startTime: task.dueTime || '10:00',
                            description: `${task.department} — ${task.description}`,
                          })
                        }
                        title="Exportar fecha de tarea a Google Calendar"
                        className="text-[10px] font-label text-[#6F5296] hover:underline"
                      >
                        + Google
                      </button>
                      <KanbanFourDotsIcon />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTask(task.id)}
                    className="text-left font-title text-[13px] leading-[18px] font-medium text-[#242131] group-hover:text-[#5B3E85] transition-colors break-words"
                  >
                    {task.title}
                  </button>
                  {/* Subtle Organic Progress Bar matching the mockup */}
                  <div className="w-full h-1.5 rounded-full bg-[#DDD7E8] overflow-hidden mt-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#A58AC9] to-[#7D61A8]"
                      style={{ width: `${Math.max(12, Math.min(100, task.progress))}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
