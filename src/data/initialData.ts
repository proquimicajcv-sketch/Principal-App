import type { ColumnConfig, MedalCatalogItem, RoleColor } from '../types/board';

export const INSTITUTIONAL_DOMAIN = '@sps.ed.cr';

export const LAVENDER_BORDER_FRAME_URL =
  '/src/assets/images/lavender_border_frame_1796427110178.jpg';

export const LAVENDER_CORNER_SPRIG_URL =
  '/src/assets/images/lavender_corner_sprig_1796427110220.jpg';

// Real uploaded photo of Lic. Dhylana Céspedes
export const DHYLANA_PROVISIONAL_AVATAR_URL = '/assets/dhylana_perfil.png';

// Official institutional crest for Canal de Coordinación chat
export const CHAT_EMBLEM_URL =
  '/src/assets/images/chat_emblem_serimus_1796428948676.jpg';

export const SCIENCE_FAIR_PLAN_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAhPg0zAGmev0DTL54vLep2wWaQWb8Ue2vI0u8RUWpLVG9GzIoOuu_zk28A8IF97WVU4EjXfdh2i7EMzXOELQsJd9_lu0zXJeQHkg8lMmik9DfUuKPCKqpL00ZDMkQmEfcbWNtz3xFeU4XJDRhyniNIsaZXkrQeb94qhS3jEyJGDqvigIreuBzQ43YSKOzx8lXWVxP2i-Ug-ft8KN1nPgjAvBy-sKRUQn0IMAkeuKHTQGGEWYWS3kA_IGhzaaFh';

export const GENERAL_COORDINATOR_NAME = 'Lic. Dhylana Céspedes';
export const GENERAL_COORDINATOR_TITLE = 'Directora Secundaria · Coordinadora General';
export const GENERAL_COORDINATOR_EMAIL = 'dhylana.cespedes@sps.ed.cr';

export const COLUMNS: ColumnConfig[] = [
  { id: 'pendientes', title: 'Pendientes', mobileTitle: 'Pendientes', icon: 'inbox' },
  { id: 'gestion', title: 'En Gestión', mobileTitle: 'En Gestión', icon: 'settings' },
  { id: 'validar', title: 'Por Validar Dirección', mobileTitle: 'Por Validar', icon: 'check_circle' },
  { id: 'resuelto', title: 'Resuelto / Comunicado', mobileTitle: 'Resuelto', icon: 'campaign' },
];

export const INITIAL_PINNED_ANNOUNCEMENT =
  'Bienvenidos al tablero oficial de Dirección Secundaria liderado por Lic. Dhylana Céspedes.';

// Transparent-background AI-crafted recognition medals
export const DEFAULT_AI_MEDALS: MedalCatalogItem[] = [
  {
    id: 'medal_colaboracion',
    workspaceId: 'direccion-secundaria',
    name: 'Colaboración y Equipo',
    subtitle: 'Por tu excelente desempeño en el equipo de trabajo',
    kind: 'ai_medal',
    imageUrl: '/assets/medals/medalla_colaboracion.png',
  },
  {
    id: 'medal_liderazgo',
    workspaceId: 'direccion-secundaria',
    name: 'Liderazgo Pedagógico',
    subtitle: 'Por guiar e inspirar con iniciativa en Secundaria',
    kind: 'ai_medal',
    imageUrl: '/assets/medals/medalla_liderazgo.png',
  },
  {
    id: 'medal_innovacion',
    workspaceId: 'direccion-secundaria',
    name: 'Innovación Educativa',
    subtitle: 'Por aportar ideas creativas y soluciones prácticas',
    kind: 'ai_medal',
    imageUrl: '/assets/medals/medalla_innovacion.png',
  },
  {
    id: 'medal_excelencia',
    workspaceId: 'direccion-secundaria',
    name: 'Excelencia Docente',
    subtitle: 'Por tu destacada calidad y entrega académica',
    kind: 'ai_medal',
    imageUrl: '/assets/medals/medalla_excelencia.png',
  },
  {
    id: 'medal_compromiso',
    workspaceId: 'direccion-secundaria',
    name: 'Compromiso y Vocación',
    subtitle: 'Por tu dedicación constante hacia estudiantes y equipo',
    kind: 'ai_medal',
    imageUrl: '/assets/medals/medalla_compromiso.png',
  },
];

// Normal recognition icons (compact vector badges)
export const NORMAL_RECOGNITION_ICONS: MedalCatalogItem[] = [
  {
    id: 'icon_estrella',
    workspaceId: 'direccion-secundaria',
    name: 'Estrella Destacada',
    subtitle: 'Reconocimiento rápido por excelente labor',
    kind: 'icon',
    icon: 'star',
    accentColor: '#F5C451',
  },
  {
    id: 'icon_celebracion',
    workspaceId: 'direccion-secundaria',
    name: '¡Gran Logro!',
    subtitle: 'Celebración de meta cumplida',
    kind: 'icon',
    icon: 'celebration',
    accentColor: '#C3A6D4',
  },
  {
    id: 'icon_trofeo',
    workspaceId: 'direccion-secundaria',
    name: 'Trofeo de Honor',
    subtitle: 'Mención especial de Dirección',
    kind: 'icon',
    icon: 'emoji_events',
    accentColor: '#E8B84B',
  },
  {
    id: 'icon_corazon',
    workspaceId: 'direccion-secundaria',
    name: 'Vocación y Empatía',
    subtitle: 'Trato cálido y humano con la comunidad',
    kind: 'icon',
    icon: 'favorite',
    accentColor: '#E78FA4',
  },
  {
    id: 'icon_lavanda',
    workspaceId: 'direccion-secundaria',
    name: 'Armonía Orgánica',
    subtitle: 'Aporte sereno y constructivo al equipo',
    kind: 'icon',
    icon: 'spa',
    accentColor: '#98B498',
  },
  {
    id: 'icon_verificado',
    workspaceId: 'direccion-secundaria',
    name: 'Gestión Ejemplar',
    subtitle: 'Cumplimiento impecable y puntual',
    kind: 'icon',
    icon: 'verified',
    accentColor: '#8FB9D9',
  },
  {
    id: 'icon_idea',
    workspaceId: 'direccion-secundaria',
    name: 'Idea Brillante',
    subtitle: 'Propuesta valiosa para el colegio',
    kind: 'icon',
    icon: 'lightbulb',
    accentColor: '#F2D06B',
  },
  {
    id: 'icon_aplauso',
    workspaceId: 'direccion-secundaria',
    name: '¡Excelente Trabajo!',
    subtitle: 'Agradecimiento directo de Dirección',
    kind: 'icon',
    icon: 'thumb_up',
    accentColor: '#A9C9A4',
  },
];

export interface SeedRoleSpec {
  id: string;
  name: string;
  rank: string;
  level: number;
  color: RoleColor;
  icon: string;
  description: string;
}

export const DEFAULT_ROLES_SEED: SeedRoleSpec[] = [
  {
    id: 'directora_secundaria',
    name: 'Directora Secundaria',
    rank: 'Coordinación General',
    level: 1,
    color: 'primary',
    icon: 'workspace_premium',
    description: 'Coordinación general, creación de roles, rangos, medallas y validación final.',
  },
  {
    id: 'co_coordinacion',
    name: 'Co-Coordinación',
    rank: 'Dirección y Administración',
    level: 1,
    color: 'deep',
    icon: 'admin_panel_settings',
    description: 'Administración conjunta del tablero, asignación de tareas y gestión de equipo.',
  },
  {
    id: 'secretaria',
    name: 'Secretaría',
    rank: 'Gestión Administrativa',
    level: 2,
    color: 'lilac',
    icon: 'description',
    description: 'Redacción de circulares, actas, convocatorias y archivo oficial.',
  },
  {
    id: 'comite_evaluacion',
    name: 'Comité Evaluación',
    rank: 'Comité Académico',
    level: 2,
    color: 'secondary',
    icon: 'fact_check',
    description: 'Revisión de rúbricas, calendario de exámenes y seguimiento académico.',
  },
  {
    id: 'orientacion',
    name: 'Orientación',
    rank: 'Convivencia Escolar',
    level: 3,
    color: 'secondary',
    icon: 'diversity_3',
    description: 'Acompañamiento socioemocional, apoderados y salidas pedagógicas.',
  },
];

export const AVAILABLE_ICONS: { icon: string; label: string }[] = [
  { icon: 'spa', label: 'Lavanda' },
  { icon: 'description', label: 'Circular / Acta' },
  { icon: 'calendar_month', label: 'Horario' },
  { icon: 'groups', label: 'Reunión' },
  { icon: 'science', label: 'Ciencias' },
  { icon: 'fact_check', label: 'Evaluación' },
  { icon: 'menu_book', label: 'Académico' },
  { icon: 'mail', label: 'Comunicado' },
  { icon: 'directions_bus', label: 'Salida' },
  { icon: 'workspace_premium', label: 'Dirección' },
];

export const ROLE_ICONS: { icon: string; label: string }[] = [
  { icon: 'workspace_premium', label: 'Dirección' },
  { icon: 'description', label: 'Secretaría' },
  { icon: 'fact_check', label: 'Evaluación' },
  { icon: 'diversity_3', label: 'Orientación' },
  { icon: 'school', label: 'Docencia' },
  { icon: 'calendar_month', label: 'Coordinación' },
  { icon: 'shield_person', label: 'Comité' },
  { icon: 'local_florist', label: 'Apoyo' },
];

export const SUGGESTED_RANKS: string[] = [
  'Coordinación General',
  'Dirección y Administración',
  'Comité Académico',
  'Gestión Administrativa',
  'Convivencia Escolar',
  'Jefatura de Departamento',
  'Docente Colaborador',
];
