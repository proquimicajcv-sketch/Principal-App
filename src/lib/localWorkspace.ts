import {
  DEFAULT_ROLES_SEED,
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_EMAIL,
  GENERAL_COORDINATOR_NAME,
  INITIAL_PINNED_ANNOUNCEMENT,
  SCIENCE_FAIR_PLAN_URL,
} from '../data/initialData';
import type {
  CalendarEventItem,
  GlobalMessageItem,
  InvitationItem,
  MedalAwardItem,
  MedalCatalogItem,
  MemberProfile,
  RoleItem,
  TaskItem,
  TaskMessageItem,
} from '../types/board';
import { WORKSPACE_ID } from './firebase';

const STORAGE_KEY = 'secundaria_direct_workspace_v2';
const CHANNEL_NAME = 'secundaria-coord-realtime-v2';

export const DEFAULT_DIRECTOR_PIN = '1111';

export interface LocalWorkspaceState {
  pinnedAnnouncement: string;
  directorPin: string;
  roles: RoleItem[];
  members: MemberProfile[];
  memberEmails: Record<string, string>;
  invitations: InvitationItem[];
  tasks: TaskItem[];
  taskMessages: Record<string, TaskMessageItem[]>;
  globalMessages: GlobalMessageItem[];
  customMedals: MedalCatalogItem[];
  awards: MedalAwardItem[];
  calendarEvents: CalendarEventItem[];
}

export function createDefaultLocalWorkspace(): LocalWorkspaceState {
  const now = Date.now();

  const roles: RoleItem[] = DEFAULT_ROLES_SEED.map((r) => ({
    id: r.id,
    workspaceId: WORKSPACE_ID,
    name: r.name,
    rank: r.rank,
    level: r.level,
    color: r.color,
    icon: r.icon,
    description: r.description,
    createdBy: 'lic_dhylana_cespedes',
  }));

  const members: MemberProfile[] = [
    {
      id: 'lic_dhylana_cespedes',
      workspaceId: WORKSPACE_ID,
      uid: 'lic_dhylana_cespedes',
      displayName: GENERAL_COORDINATOR_NAME,
      photoURL: DHYLANA_PROVISIONAL_AVATAR_URL,
      roleId: 'directora_secundaria',
      roleName: 'Directora Secundaria',
      rank: 'Coordinación General',
      handle: '@Dhylana',
      isAdmin: true,
      status: 'active',
      themePreset: 'lavanda',
      floralIntensity: 'medium',
      bubbleColor: 'sage',
      email: GENERAL_COORDINATOR_EMAIL,
    },
    {
      id: 'co_admin_local',
      workspaceId: WORKSPACE_ID,
      uid: 'co_admin_local',
      displayName: 'Co-Coordinación Académica',
      photoURL: '',
      roleId: 'co_coordinacion',
      roleName: 'Co-Coordinación',
      rank: 'Dirección y Administración',
      handle: '@Coordinacion',
      isAdmin: true,
      status: 'active',
      themePreset: 'lavanda',
      floralIntensity: 'medium',
      bubbleColor: 'lilac',
      email: 'coordinacion@sps.ed.cr',
    },
    {
      id: 'mem_secretaria',
      workspaceId: WORKSPACE_ID,
      uid: 'mem_secretaria',
      displayName: 'Secretaría Secundaria',
      photoURL: '',
      roleId: 'secretaria',
      roleName: 'Secretaría',
      rank: 'Gestión Administrativa',
      handle: '@Secretaria',
      isAdmin: false,
      status: 'active',
      themePreset: 'lavanda',
      floralIntensity: 'medium',
      bubbleColor: 'lilac',
      email: 'secretaria@sps.ed.cr',
    },
    {
      id: 'mem_evaluacion',
      workspaceId: WORKSPACE_ID,
      uid: 'mem_evaluacion',
      displayName: 'Comité de Evaluación',
      photoURL: '',
      roleId: 'comite_evaluacion',
      roleName: 'Comité Evaluación',
      rank: 'Comité Académico',
      handle: '@Evaluacion',
      isAdmin: false,
      status: 'active',
      themePreset: 'lavanda',
      floralIntensity: 'medium',
      bubbleColor: 'sage',
      email: 'evaluacion@sps.ed.cr',
    },
  ];

  const memberEmails: Record<string, string> = {};
  members.forEach((m) => {
    if (m.email) memberEmails[m.uid] = m.email;
  });

  const tasks: TaskItem[] = [
    {
      id: 't_circulares',
      workspaceId: WORKSPACE_ID,
      column: 'pendientes',
      title: 'Revisión Circulares Mensuales',
      subtitle: 'Secretaría · Comunicados a familias',
      department: 'Secretaría · Dirección Secundaria',
      icon: 'description',
      progress: 30,
      assignees: ['lic_dhylana_cespedes', 'mem_secretaria'],
      description:
        'Revisar redacción y fechas clave de las circulares antes de la firma de Lic. Dhylana Céspedes.',
      milestones: [
        { id: 'm1', label: 'Redactar borrador en Secretaría', done: true },
        { id: 'm2', label: 'Visto bueno Dirección Secundaria', done: false },
        { id: 'm3', label: 'Difusión oficial a apoderados', done: false },
      ],
      attachments: [{ name: 'Circulares_Borrador.pdf', size: '185 KB' }],
      imageUrl: '',
      commentCount: 1,
      createdBy: 'lic_dhylana_cespedes',
      dueDate: '2026-12-04',
      dueTime: '10:30',
    },
    {
      id: 't_feria_ciencias',
      workspaceId: WORKSPACE_ID,
      column: 'gestion',
      title: 'Aprobación Feria de Ciencias',
      subtitle: 'Comité Evaluación · Patio central',
      department: 'Comité Evaluación · Secundaria',
      icon: 'science',
      progress: 65,
      assignees: ['lic_dhylana_cespedes', 'mem_evaluacion'],
      description:
        'Validar lista de materiales, distribución de mesas en el patio central y protocolo de evaluación formativa.',
      milestones: [
        { id: 'm4', label: 'Cotización de materiales reciclables', done: true },
        { id: 'm5', label: 'Confirmación de estudiantes guías', done: true },
        { id: 'm6', label: 'Aprobación final plano del patio', done: false },
      ],
      attachments: [{ name: 'Presupuesto_Feria.pdf', size: '240 KB' }],
      imageUrl: SCIENCE_FAIR_PLAN_URL,
      commentCount: 1,
      createdBy: 'lic_dhylana_cespedes',
      dueDate: '2026-12-08',
      dueTime: '14:00',
    },
    {
      id: 't_rubrica_eval',
      workspaceId: WORKSPACE_ID,
      column: 'validar',
      title: 'Rúbrica Comité Evaluación',
      subtitle: 'Criterios interdisciplinarios',
      department: 'Comité Evaluación · Dirección',
      icon: 'fact_check',
      progress: 85,
      assignees: ['lic_dhylana_cespedes', 'mem_evaluacion'],
      description:
        'Validar criterios de evaluación formativa del trimestre para publicación oficial al cuerpo docente.',
      milestones: [
        { id: 'm7', label: 'Alinear indicadores por asignatura', done: true },
        { id: 'm8', label: 'Revisión Comité Evaluación', done: true },
        { id: 'm9', label: 'Validación final Dirección Secundaria', done: false },
      ],
      attachments: [{ name: 'Rubrica_Evaluacion.pdf', size: '210 KB' }],
      imageUrl: '',
      commentCount: 0,
      createdBy: 'lic_dhylana_cespedes',
      dueDate: '2026-12-15',
      dueTime: '11:00',
    },
    {
      id: 't_acta_consejo',
      workspaceId: WORKSPACE_ID,
      column: 'resuelto',
      title: 'Acta Consejo Directivo',
      subtitle: 'Archivada y comunicada',
      department: 'Dirección Secundaria · Secretaría',
      icon: 'verified',
      progress: 100,
      assignees: ['lic_dhylana_cespedes', 'mem_secretaria'],
      description:
        'Acuerdos firmados del equipo directivo y plan de coordinación del periodo escolar.',
      milestones: [
        { id: 'm10', label: 'Consolidar acuerdos de jefaturas', done: true },
        { id: 'm11', label: 'Firma Lic. Dhylana Céspedes', done: true },
      ],
      attachments: [{ name: 'Acta_Directiva_Firmada.pdf', size: '310 KB' }],
      imageUrl: '',
      commentCount: 0,
      createdBy: 'lic_dhylana_cespedes',
      dueDate: '2026-12-04',
      dueTime: '16:15',
    },
  ];

  const taskMessages: Record<string, TaskMessageItem[]> = {
    t_circulares: [
      {
        id: 'tm_seed_1',
        workspaceId: WORKSPACE_ID,
        taskId: 't_circulares',
        authorId: 'lic_dhylana_cespedes',
        authorName: GENERAL_COORDINATOR_NAME,
        authorRole: 'Directora Secundaria',
        authorPhoto: DHYLANA_PROVISIONAL_AVATAR_URL,
        text: '@Secretaria por favor confirmar la fecha de reunión de apoderados antes de enviar la circular.',
        imageUrl: '',
        imageAlt: '',
        attachment: '',
        createdAtMs: now - 3600_000,
      },
    ],
    t_feria_ciencias: [
      {
        id: 'tm_seed_2',
        workspaceId: WORKSPACE_ID,
        taskId: 't_feria_ciencias',
        authorId: 'mem_evaluacion',
        authorName: 'Comité de Evaluación',
        authorRole: 'Comité Evaluación',
        authorPhoto: '',
        text: 'Compartimos el borrador del plano de stands en el patio central para revisión de @Dhylana.',
        imageUrl: SCIENCE_FAIR_PLAN_URL,
        imageAlt: 'Plano de distribución Feria de Ciencias',
        attachment: '',
        createdAtMs: now - 1800_000,
      },
    ],
  };

  const awards: MedalAwardItem[] = [
    {
      id: 'award_seed_1',
      workspaceId: WORKSPACE_ID,
      recipientId: 'mem_evaluacion',
      recipientName: 'Comité de Evaluación',
      medalId: 'medal_colaboracion',
      medalName: 'Colaboración y Equipo',
      medalKind: 'ai_medal',
      medalImageUrl: '/assets/medals/medalla_colaboracion.png',
      medalIcon: '',
      medalAccent: '#E8B84B',
      reason: 'Por su excelente coordinación y espíritu colaborativo en la organización de la Feria de Ciencias.',
      awardedById: 'lic_dhylana_cespedes',
      awardedByName: GENERAL_COORDINATOR_NAME,
      createdAtMs: now - 900_000,
    },
  ];

  const globalMessages: GlobalMessageItem[] = [
    {
      id: 'gm_welcome',
      workspaceId: WORKSPACE_ID,
      authorId: 'lic_dhylana_cespedes',
      authorName: GENERAL_COORDINATOR_NAME,
      authorRole: 'Directora Secundaria',
      authorPhoto: DHYLANA_PROVISIONAL_AVATAR_URL,
      text: 'Bienvenidos al Canal de Coordinación de Dirección Secundaria. Aquí compartimos avisos, imágenes en vivo y medallas de reconocimiento.',
      imageUrl: '',
      imageAlt: '',
      type: 'sage',
      createdAtMs: now - 1200_000,
    },
    {
      id: 'gm_seed_medal',
      workspaceId: WORKSPACE_ID,
      authorId: 'lic_dhylana_cespedes',
      authorName: GENERAL_COORDINATOR_NAME,
      authorRole: 'Directora Secundaria',
      authorPhoto: DHYLANA_PROVISIONAL_AVATAR_URL,
      text: '¡Felicitaciones a @Evaluacion por su excelente desempeño en el equipo de trabajo!',
      imageUrl: '',
      imageAlt: '',
      medalId: 'medal_colaboracion',
      medalName: 'Colaboración y Equipo',
      medalKind: 'ai_medal',
      medalImageUrl: '/assets/medals/medalla_colaboracion.png',
      medalIcon: '',
      medalAccent: '#E8B84B',
      medalRecipientName: 'Comité de Evaluación',
      type: 'sage',
      createdAtMs: now - 900_000,
    },
  ];

  const calendarEvents: CalendarEventItem[] = [
    {
      id: 'ev_consejo_docentes',
      title: 'Reunión Consejo Docentes',
      date: '2026-12-04',
      startTime: '08:00',
      endTime: '09:30',
      description: 'Coordinación general con jefaturas de Secundaria.',
      source: 'local',
    },
    {
      id: 'ev_feria_ciencias',
      title: 'Feria Ciencias',
      date: '2026-12-04',
      startTime: '14:00',
      endTime: '15:30',
      description: 'Recorrido y validación de stands en el patio central.',
      source: 'local',
    },
    {
      id: 'ev_notas_parciales',
      title: 'Entrega de Actas y Notas',
      date: '2026-12-10',
      startTime: '09:00',
      endTime: '10:30',
      description: 'Cierre de actas con Comité de Evaluación.',
      source: 'local',
    },
    {
      id: 'ev_clausura',
      title: 'Acto de Clausura Secundaria',
      date: '2026-12-19',
      startTime: '10:00',
      endTime: '12:00',
      description: 'Ceremonia institucional de cierre del ciclo.',
      source: 'local',
    },
    {
      id: 'ev_planificacion',
      title: 'Planificación Anual Directivos',
      date: '2026-12-26',
      startTime: '09:00',
      endTime: '11:00',
      description: 'Lineamientos estratégicos del nuevo periodo escolar.',
      source: 'local',
    },
  ];

  return {
    pinnedAnnouncement: INITIAL_PINNED_ANNOUNCEMENT,
    directorPin: DEFAULT_DIRECTOR_PIN,
    roles,
    members,
    memberEmails,
    invitations: [],
    tasks,
    taskMessages,
    globalMessages,
    customMedals: [],
    awards,
    calendarEvents,
  };
}

export function loadLocalWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultLocalWorkspace();
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const defaults = createDefaultLocalWorkspace();
    const members = Array.isArray(parsed.members) && parsed.members.length > 0
      ? parsed.members.map((m) => {
          // Ensure Lic. Dhylana uses her uploaded photo if she still had the old placeholder path
          if (
            m.id === 'lic_dhylana_cespedes' &&
            (!m.photoURL || m.photoURL.includes('avatar_dhylana_'))
          ) {
            return { ...m, photoURL: DHYLANA_PROVISIONAL_AVATAR_URL };
          }
          return m;
        })
      : defaults.members;

    const defaultDueById = new Map(
      defaults.tasks.map((t) => [t.id, { dueDate: t.dueDate, dueTime: t.dueTime }])
    );
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map((t) => {
          if (!t.dueDate && defaultDueById.has(t.id)) {
            const fallback = defaultDueById.get(t.id);
            return { ...t, dueDate: fallback?.dueDate, dueTime: fallback?.dueTime };
          }
          return t;
        })
      : defaults.tasks;

    return {
      pinnedAnnouncement:
        typeof parsed.pinnedAnnouncement === 'string'
          ? parsed.pinnedAnnouncement
          : defaults.pinnedAnnouncement,
      directorPin:
        typeof parsed.directorPin === 'string' && parsed.directorPin.trim().length >= 4
          ? parsed.directorPin.trim()
          : DEFAULT_DIRECTOR_PIN,
      roles: Array.isArray(parsed.roles) && parsed.roles.length > 0 ? parsed.roles : defaults.roles,
      members,
      memberEmails: parsed.memberEmails && typeof parsed.memberEmails === 'object'
        ? parsed.memberEmails
        : defaults.memberEmails,
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      tasks,
      taskMessages:
        parsed.taskMessages && typeof parsed.taskMessages === 'object'
          ? parsed.taskMessages
          : defaults.taskMessages,
      globalMessages: Array.isArray(parsed.globalMessages)
        ? parsed.globalMessages
        : defaults.globalMessages,
      customMedals: Array.isArray(parsed.customMedals) ? parsed.customMedals : [],
      awards: Array.isArray(parsed.awards) ? parsed.awards : defaults.awards,
      calendarEvents:
        Array.isArray(parsed.calendarEvents) && parsed.calendarEvents.length > 0
          ? parsed.calendarEvents
          : defaults.calendarEvents,
    };
  } catch {
    return createDefaultLocalWorkspace();
  }
}

export function saveLocalWorkspace(state: LocalWorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota warnings gracefully
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'workspace_updated', state });
      ch.close();
    }
  } catch {
    // BroadcastChannel unavailable
  }
}

export function subscribeLocalWorkspaceSync(
  onUpdate: (next: LocalWorkspaceState) => void
): () => void {
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === 'workspace_updated' && event.data?.state) {
          onUpdate(event.data.state as LocalWorkspaceState);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      onUpdate(loadLocalWorkspace());
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    channel?.close();
  };
}
