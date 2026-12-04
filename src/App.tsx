import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Avatar } from './components/Avatar';
import { GlobalChatDrawer } from './components/GlobalChatDrawer';
import { HelpModal, TeamInfoModal } from './components/InfoModals';
import { NewTaskModal } from './components/NewTaskModal';
import { PebbleCard } from './components/PebbleCard';
import { TaskDetailModal } from './components/TaskDetailModal';
import {
  BACKGROUND_IMAGE_URL,
  COLUMNS,
  INITIAL_GLOBAL_MESSAGES,
  INITIAL_PINNED_ANNOUNCEMENT,
  INITIAL_TASKS,
  TEAM,
} from './data/initialData';
import type { ColumnId, GlobalMessage, TaskItem, TeamMemberId } from './types/board';

const STORAGE_KEY = 'direccion_secundaria_board_v1';

interface PersistedState {
  tasks: TaskItem[];
  globalMessages: GlobalMessage[];
  pinnedAnnouncement: string;
  currentUserId: TeamMemberId;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.tasks) && Array.isArray(parsed.globalMessages)) {
        return {
          tasks: parsed.tasks,
          globalMessages: parsed.globalMessages,
          pinnedAnnouncement:
            typeof parsed.pinnedAnnouncement === 'string'
              ? parsed.pinnedAnnouncement
              : INITIAL_PINNED_ANNOUNCEMENT,
          currentUserId:
            parsed.currentUserId && TEAM[parsed.currentUserId]
              ? parsed.currentUserId
              : 'directora',
        };
      }
    }
  } catch {
    // Fallback to initial data
  }

  return {
    tasks: INITIAL_TASKS,
    globalMessages: INITIAL_GLOBAL_MESSAGES,
    pinnedAnnouncement: INITIAL_PINNED_ANNOUNCEMENT,
    currentUserId: 'directora',
  };
}

function formatCurrentTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [tasks, setTasks] = useState<TaskItem[]>(initial.tasks);
  const [globalMessages, setGlobalMessages] = useState<GlobalMessage[]>(initial.globalMessages);
  const [pinnedAnnouncement, setPinnedAnnouncement] = useState<string>(initial.pinnedAnnouncement);
  const [currentUserId, setCurrentUserId] = useState<TeamMemberId>(initial.currentUserId);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileActiveCol, setMobileActiveCol] = useState<ColumnId>('pendientes');

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [globalChatOpen, setGlobalChatOpen] = useState(false);
  const [newTaskModalState, setNewTaskModalState] = useState<{
    open: boolean;
    defaultColumn: ColumnId;
  }>({ open: false, defaultColumn: 'pendientes' });
  const [helpOpen, setHelpOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnId | null>(null);

  useEffect(() => {
    try {
      const state: PersistedState = {
        tasks,
        globalMessages,
        pinnedAnnouncement,
        currentUserId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [tasks, globalMessages, pinnedAnnouncement, currentUserId]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filterTask = (task: TaskItem) => {
    if (!normalizedQuery) return true;
    return (
      task.title.toLowerCase().includes(normalizedQuery) ||
      task.subtitle.toLowerCase().includes(normalizedQuery) ||
      task.description.toLowerCase().includes(normalizedQuery)
    );
  };

  const handleAdvanceStage = (taskId: string, nextColumn: ColumnId) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const nextProgress =
          nextColumn === 'resuelto'
            ? 100
            : nextColumn === 'validar'
              ? Math.max(task.progress, 85)
              : nextColumn === 'gestion'
                ? Math.min(Math.max(task.progress, 50), 75)
                : 25;
        return {
          ...task,
          column: nextColumn,
          progress: nextProgress,
        };
      })
    );
  };

  const handleToggleMilestone = (taskId: string, milestoneId: string) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const updatedMilestones = task.milestones.map((m) =>
          m.id === milestoneId ? { ...m, done: !m.done } : m
        );
        const doneCount = updatedMilestones.filter((m) => m.done).length;
        const computedProgress =
          updatedMilestones.length > 0
            ? Math.max(15, Math.round((doneCount / updatedMilestones.length) * 100))
            : task.progress;
        return {
          ...task,
          milestones: updatedMilestones,
          progress: computedProgress,
        };
      })
    );
  };

  const handleAddMilestone = (taskId: string, label: string) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const updatedMilestones = [
          ...task.milestones,
          { id: `m-${Date.now()}`, label, done: false },
        ];
        const doneCount = updatedMilestones.filter((m) => m.done).length;
        const computedProgress = Math.max(
          15,
          Math.round((doneCount / updatedMilestones.length) * 100)
        );
        return {
          ...task,
          milestones: updatedMilestones,
          progress: computedProgress,
        };
      })
    );
  };

  const handleSendTaskMessage = (
    taskId: string,
    payload: { text: string; image?: string; imageAlt?: string; attachment?: string }
  ) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          thread: [
            ...task.thread,
            {
              id: `tm-${Date.now()}`,
              author: currentUserId,
              time: formatCurrentTime(),
              text: payload.text,
              image: payload.image,
              imageAlt: payload.imageAlt,
              attachment: payload.attachment,
            },
          ],
        };
      })
    );
  };

  const handleCreateTask = (payload: {
    title: string;
    subtitle: string;
    description: string;
    column: ColumnId;
    icon: string;
    assignees: TeamMemberId[];
  }) => {
    const defaultProgress =
      payload.column === 'resuelto'
        ? 100
        : payload.column === 'validar'
          ? 85
          : payload.column === 'gestion'
            ? 45
            : 15;

    const newTask: TaskItem = {
      id: `t-${Date.now()}`,
      column: payload.column,
      title: payload.title,
      subtitle: payload.subtitle,
      department: `${TEAM[currentUserId].role} · Nueva gestión`,
      icon: payload.icon,
      progress: defaultProgress,
      assignees: payload.assignees,
      description: payload.description,
      milestones: [
        { id: `m-${Date.now()}-1`, label: 'Definir alcance y responsables', done: true },
        { id: `m-${Date.now()}-2`, label: 'Revisar avances con el equipo', done: false },
      ],
      attachments: [],
      thread: [
        {
          id: `tm-${Date.now()}`,
          author: currentUserId,
          time: formatCurrentTime(),
          text: 'Tarjeta creada para seguimiento del equipo.',
        },
      ],
    };

    setTasks((prev) => [...prev, newTask]);
    setMobileActiveCol(payload.column);
  };

  const handleSendGlobalMessage = (text: string, pinAsAnnouncement?: boolean) => {
    const newMsg: GlobalMessage = {
      id: `gm-${Date.now()}`,
      author: currentUserId,
      time: formatCurrentTime(),
      text,
      type: currentUserId === 'directora' ? 'sage' : 'lilac',
    };
    setGlobalMessages((prev) => [...prev, newMsg]);
    if (pinAsAnnouncement) {
      setPinnedAnnouncement(text);
    }
  };

  const handleResetDemo = () => {
    setTasks(INITIAL_TASKS);
    setGlobalMessages(INITIAL_GLOBAL_MESSAGES);
    setPinnedAnnouncement(INITIAL_PINNED_ANNOUNCEMENT);
    setCurrentUserId('directora');
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = (e: DragEvent<HTMLElement>, targetCol: ColumnId) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!id) return;
    handleAdvanceStage(id, targetCol);
  };

  const currentUser = TEAM[currentUserId];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-surface flex flex-col">
      {/* Low-opacity blurred lavender field background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src={BACKGROUND_IMAGE_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20 blur-sm scale-105"
        />
        <div className="absolute inset-0 bg-surface/70" />
      </div>

      {/* Top Navigation & Header */}
      <header className="relative z-20 w-full px-4 md:px-7 pt-4 md:pt-6 pb-3 md:pb-4 flex flex-wrap items-center justify-between gap-3 md:gap-4 border-b border-outline-variant/60">
        {/* Brand Title + Watercolor Brushstroke */}
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-semibold tracking-[-0.25px] md:tracking-[-0.5px] text-on-surface text-balance">
            Dirección Secundaria
          </h1>
          {/* Handcrafted mauve watercolor brushstroke underline */}
          <svg
            className="w-40 md:w-56 h-2.5 md:h-3 text-deep-purple opacity-90"
            viewBox="0 0 240 14"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M3 8.5C44 4.2 108 2.8 164 6.2C196 8.1 219 7.4 237 4.8"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path
              d="M14 11.2C66 8.4 134 9.5 212 10.6"
              stroke="#C3A6D4"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
          </svg>
        </div>

        {/* Right Action Bar */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Expandable Search Input */}
          {searchOpen && (
            <div className="hidden md:flex items-center bg-surface-container border border-outline-variant rounded-full px-4 py-1">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar tarjetas..."
                aria-label="Filtrar tarjetas del tablero"
                className="bg-transparent border-none focus:outline-none text-[12px] text-on-surface placeholder:text-soft-lilac/70 w-44 p-0"
              />
            </div>
          )}

          {/* Search Icon Button */}
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Buscar en el tablero"
            aria-expanded={searchOpen}
            className={`inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-full border transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green ${
              searchOpen
                ? 'bg-surface-container-high text-sage-green border-sage-green'
                : 'bg-surface-container text-soft-lilac border-outline-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[19px] md:text-[20px]" aria-hidden="true">
              search
            </span>
          </button>

          {/* Desktop Global Chat Header Trigger */}
          <button
            type="button"
            onClick={() => setGlobalChatOpen(true)}
            aria-label="Abrir Canal de Coordinación"
            className="hidden md:inline-flex relative items-center justify-center w-10 h-10 rounded-full bg-surface-container text-soft-lilac border border-outline-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              forum
            </span>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sage-green" aria-hidden="true" />
          </button>

          {/* Desktop Primary Action: Nueva Tarea */}
          <button
            type="button"
            onClick={() => setNewTaskModalState({ open: true, defaultColumn: 'pendientes' })}
            className="hidden md:inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full bg-primary-soft text-on-primary-soft font-label text-[14px] leading-[20px] font-medium transition-colors duration-150 hover:bg-sage-green hover:text-on-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              add
            </span>
            <span>Nueva Tarea</span>
          </button>

          {/* Desktop Help Icon Button */}
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Ayuda del tablero"
            className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container text-soft-lilac border border-outline-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              help
            </span>
          </button>

          {/* Desktop Info Icon Button */}
          <button
            type="button"
            onClick={() => setTeamModalOpen(true)}
            aria-label="Información del equipo directivo"
            className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container text-soft-lilac border border-outline-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              info
            </span>
          </button>

          {/* Active User Avatar */}
          <button
            type="button"
            onClick={() => setTeamModalOpen(true)}
            title={`${currentUser.role} ${currentUser.name}`}
            aria-label={`Perfil activo: ${currentUser.name}`}
            className="pl-1 flex items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green"
          >
            <Avatar
              member={currentUser}
              sizeClass="w-9 h-9 md:w-10 md:h-10"
              borderClass="border-2 border-soft-lilac"
              title={`${currentUser.role} ${currentUser.name}`}
            />
          </button>
        </div>
      </header>

      {/* Collapsible Mobile Search */}
      {searchOpen && (
        <div className="md:hidden relative z-20 px-4 pt-2">
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar tareas..."
            aria-label="Filtrar tareas"
            className="w-full rounded-full bg-surface-container border border-outline-variant px-4 py-1.5 text-[12px] text-on-surface placeholder:text-soft-lilac/70 focus:border-sage-green focus:outline-none"
          />
        </div>
      )}

      {/* MOBILE VIEW (< md): 2x2 Column Tabs + Single Column Cards + Floating Dock */}
      <div className="md:hidden relative z-10 flex-1 flex flex-col">
        <nav aria-label="Columnas del tablero" className="px-4 pt-4 pb-2">
          <div className="grid grid-cols-2 gap-2">
            {COLUMNS.map((col) => {
              const isActive = col.id === mobileActiveCol;
              const count = tasks.filter((t) => t.column === col.id && filterTask(t)).length;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setMobileActiveCol(col.id)}
                  className={`flex items-center justify-between gap-1.5 px-4 py-2 rounded-full border transition-colors ${
                    isActive
                      ? 'bg-column-header text-on-column-header border-soft-lilac/40'
                      : 'bg-surface-container text-soft-lilac border-outline-variant'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                      {col.icon}
                    </span>
                    <span className="font-label text-[11px] leading-[16px] font-medium truncate">
                      {col.mobileTitle}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] leading-[16px] tabular-nums shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <main className="flex-1 w-full px-4 pt-2 pb-24 flex flex-col gap-4">
          <div className="flex flex-col gap-4">
            {tasks
              .filter((t) => t.column === mobileActiveCol && filterTask(t))
              .map((task) => (
                <PebbleCard key={task.id} task={task} onOpen={setActiveTaskId} />
              ))}
          </div>

          {tasks.filter((t) => t.column === mobileActiveCol && filterTask(t)).length === 0 && (
            <div className="rounded-[24px] bg-surface-container/70 border border-outline-variant p-6 text-center text-[13px] text-soft-lilac">
              No hay tarjetas visibles en esta columna.
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              setNewTaskModalState({ open: true, defaultColumn: mobileActiveCol })
            }
            className="inline-flex items-center gap-1.5 py-1 text-soft-lilac hover:text-sage-green font-body text-[12px] self-start transition-colors"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              local_florist
            </span>
            <span>+ Add another card</span>
          </button>
        </main>

        {/* Bottom Action Bar (Floating Pill Dock) */}
        <div className="fixed bottom-4 inset-x-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
          <button
            type="button"
            onClick={() =>
              setNewTaskModalState({ open: true, defaultColumn: mobileActiveCol })
            }
            className="pointer-events-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-full bg-primary-soft text-on-primary-soft shadow-lg font-label text-[14px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              add
            </span>
            <span>Nueva Tarea</span>
          </button>

          <button
            type="button"
            onClick={() => setGlobalChatOpen(true)}
            aria-label="Abrir Canal de Coordinación"
            className="pointer-events-auto inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-full bg-secondary text-on-secondary shadow-lg font-label text-[14px] font-medium whitespace-nowrap"
          >
            <span
              className="material-symbols-outlined material-symbols-filled text-[20px]"
              aria-hidden="true"
            >
              chat_bubble
            </span>
            <span>Coordinación</span>
          </button>
        </div>
      </div>

      {/* DESKTOP VIEW (>= md): 4-Column Kanban Grid */}
      <main className="hidden md:block relative z-10 flex-1 w-full px-7 py-6 pb-24">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-6 items-start">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.column === col.id && filterTask(t));
            const isDropTarget = dragOverCol === col.id;

            return (
              <section
                key={col.id}
                aria-label={col.title}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverCol !== col.id) setDragOverCol(col.id);
                }}
                onDragLeave={() => {
                  if (dragOverCol === col.id) setDragOverCol(null);
                }}
                onDrop={(e) => handleDropOnColumn(e, col.id)}
                className={`rounded-[24px] bg-surface-container/85 border p-4 flex flex-col gap-4 transition-colors duration-150 ${
                  isDropTarget ? 'border-sage-green bg-surface-container-high/90' : 'border-outline-variant'
                }`}
              >
                {/* Column Header Pill */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-column-header text-on-column-header">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {col.icon}
                    </span>
                    <h2 className="font-label text-[14px] leading-[20px] font-medium whitespace-nowrap">
                      {col.title}
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] leading-[16px] text-soft-lilac tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                {/* Cards Container */}
                <div className="flex flex-col gap-4">
                  {colTasks.map((task) => (
                    <PebbleCard
                      key={task.id}
                      task={task}
                      onOpen={setActiveTaskId}
                      onDragStart={handleDragStart}
                    />
                  ))}

                  {colTasks.length === 0 && (
                    <div className="rounded-[18px] border border-dashed border-outline-variant px-4 py-6 text-center text-[12px] text-soft-lilac/80">
                      {normalizedQuery
                        ? 'Sin coincidencias en esta columna.'
                        : 'Arrastra una tarjeta aquí o crea una nueva.'}
                    </div>
                  )}
                </div>

                {/* "+ Add another card" Footer Link with floral icon */}
                <button
                  type="button"
                  onClick={() => setNewTaskModalState({ open: true, defaultColumn: col.id })}
                  className="inline-flex items-center gap-1.5 pt-1 text-soft-lilac hover:text-sage-green transition-colors duration-150 font-body text-[12px] leading-[18px] self-start"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    local_florist
                  </span>
                  <span>+ Add another card</span>
                </button>
              </section>
            );
          })}
        </div>
      </main>

      {/* Desktop Floating Sage-Green Global Chat Button (Bottom-Right) */}
      <button
        type="button"
        onClick={() => setGlobalChatOpen(true)}
        aria-label="Abrir chat global de coordinación"
        className="hidden md:inline-flex fixed bottom-6 right-7 z-30 items-center gap-2 px-4 py-2 rounded-full bg-secondary text-on-secondary shadow-lg border border-pebble-card/40 transition-transform duration-150 ease-out hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-soft-lilac"
      >
        <span
          className="material-symbols-outlined material-symbols-filled text-[22px]"
          aria-hidden="true"
        >
          chat_bubble
        </span>
        <span className="font-label text-[14px] leading-[20px] font-medium">Coordinación</span>
      </button>

      {/* LEVEL 1: Global Chat Slide-Over Drawer */}
      <GlobalChatDrawer
        open={globalChatOpen}
        messages={globalMessages}
        pinnedAnnouncement={pinnedAnnouncement}
        currentUserId={currentUserId}
        onClose={() => setGlobalChatOpen(false)}
        onSendMessage={handleSendGlobalMessage}
        onUpdatePinned={setPinnedAnnouncement}
      />

      {/* LEVEL 2: Task Detail Modal with Contextual Thread */}
      <TaskDetailModal
        task={activeTask}
        currentUserId={currentUserId}
        onClose={() => setActiveTaskId(null)}
        onAdvanceStage={handleAdvanceStage}
        onToggleMilestone={handleToggleMilestone}
        onAddMilestone={handleAddMilestone}
        onSendMessage={handleSendTaskMessage}
      />

      {/* Create New Card Modal */}
      <NewTaskModal
        open={newTaskModalState.open}
        defaultColumn={newTaskModalState.defaultColumn}
        currentUserId={currentUserId}
        onClose={() => setNewTaskModalState((prev) => ({ ...prev, open: false }))}
        onCreate={handleCreateTask}
      />

      {/* Help & Team Directory Modals */}
      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onResetDemo={handleResetDemo}
      />

      <TeamInfoModal
        open={teamModalOpen}
        currentUserId={currentUserId}
        onSelectUser={setCurrentUserId}
        onClose={() => setTeamModalOpen(false)}
      />
    </div>
  );
}
