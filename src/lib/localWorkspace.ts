import {
  DEFAULT_ROLES_SEED,
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_EMAIL,
  GENERAL_COORDINATOR_NAME,
  INITIAL_PINNED_ANNOUNCEMENT,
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
const CLEAN_SLATE_MARKER = 'secundaria_clean_slate_tasks_awards_v1';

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

  const tasks: TaskItem[] = [];
  const taskMessages: Record<string, TaskMessageItem[]> = {};
  const awards: MedalAwardItem[] = [];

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
    if (!raw) {
      localStorage.setItem(CLEAN_SLATE_MARKER, 'done');
      return createDefaultLocalWorkspace();
    }
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const defaults = createDefaultLocalWorkspace();
    let migratedDirectorEmail = false;
    const members = Array.isArray(parsed.members) && parsed.members.length > 0
      ? parsed.members.map((m) => {
          if (m.id === 'lic_dhylana_cespedes') {
            const nextPhoto =
              !m.photoURL || m.photoURL.includes('avatar_dhylana_')
                ? DHYLANA_PROVISIONAL_AVATAR_URL
                : m.photoURL;
            if (m.email !== GENERAL_COORDINATOR_EMAIL) {
              migratedDirectorEmail = true;
            }
            return {
              ...m,
              photoURL: nextPhoto,
              email: GENERAL_COORDINATOR_EMAIL,
            };
          }
          return m;
        })
      : defaults.members;

    const rawMemberEmails: Record<string, string> =
      parsed.memberEmails && typeof parsed.memberEmails === 'object'
        ? { ...parsed.memberEmails }
        : { ...defaults.memberEmails };
    if (rawMemberEmails['lic_dhylana_cespedes'] !== GENERAL_COORDINATOR_EMAIL) {
      rawMemberEmails['lic_dhylana_cespedes'] = GENERAL_COORDINATOR_EMAIL;
      migratedDirectorEmail = true;
    }

    const needsCleanSlate = localStorage.getItem(CLEAN_SLATE_MARKER) !== 'done';

    const loaded: LocalWorkspaceState = {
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
      memberEmails: rawMemberEmails,
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      tasks: needsCleanSlate
        ? []
        : Array.isArray(parsed.tasks)
          ? parsed.tasks
          : [],
      taskMessages: needsCleanSlate
        ? {}
        : parsed.taskMessages && typeof parsed.taskMessages === 'object'
          ? parsed.taskMessages
          : {},
      globalMessages: needsCleanSlate
        ? (Array.isArray(parsed.globalMessages) ? parsed.globalMessages : defaults.globalMessages).filter(
            (m) => !m.medalId
          )
        : Array.isArray(parsed.globalMessages)
          ? parsed.globalMessages
          : defaults.globalMessages,
      customMedals: Array.isArray(parsed.customMedals) ? parsed.customMedals : [],
      awards: needsCleanSlate
        ? []
        : Array.isArray(parsed.awards)
          ? parsed.awards
          : [],
      calendarEvents:
        Array.isArray(parsed.calendarEvents) && parsed.calendarEvents.length > 0
          ? parsed.calendarEvents
          : defaults.calendarEvents,
    };

    if (needsCleanSlate || migratedDirectorEmail) {
      if (needsCleanSlate) localStorage.setItem(CLEAN_SLATE_MARKER, 'done');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
    }

    return loaded;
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
