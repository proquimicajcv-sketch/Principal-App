import type { ColumnConfig, RoleColor } from '../types/board';

export const LAVENDER_BORDER_FRAME_URL =
  '/src/assets/images/lavender_border_frame_1796427110178.jpg';

export const LAVENDER_CORNER_SPRIG_URL =
  '/src/assets/images/lavender_corner_sprig_1796427110220.jpg';

export const DHYLANA_PROVISIONAL_AVATAR_URL =
  '/src/assets/images/avatar_dhylana_1796427112335.jpg';

export const SCIENCE_FAIR_PLAN_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAhPg0zAGmev0DTL54vLep2wWaQWb8Ue2vI0u8RUWpLVG9GzIoOuu_zk28A8IF97WVU4EjXfdh2i7EMzXOELQsJd9_lu0zXJeQHkg8lMmik9DfUuKPCKqpL00ZDMkQmEfcbWNtz3xFeU4XJDRhyniNIsaZXkrQeb94qhS3jEyJGDqvigIreuBzQ43YSKOzx8lXWVxP2i-Ug-ft8KN1nPgjAvBy-sKRUQn0IMAkeuKHTQGGEWYWS3kA_IGhzaaFh';

export const GENERAL_COORDINATOR_NAME = 'Lic. Dhylana Céspedes';
export const GENERAL_COORDINATOR_TITLE = 'Directora Secundaria · Coordinadora General';

export const COLUMNS: ColumnConfig[] = [
  { id: 'pendientes', title: 'Pendientes', mobileTitle: 'Pendientes', icon: 'inbox' },
  { id: 'gestion', title: 'En Gestión', mobileTitle: 'En Gestión', icon: 'settings' },
  { id: 'validar', title: 'Por Validar Dirección', mobileTitle: 'Por Validar', icon: 'check_circle' },
  { id: 'resuelto', title: 'Resuelto / Comunicado', mobileTitle: 'Resuelto', icon: 'campaign' },
];

export const INITIAL_PINNED_ANNOUNCEMENT =
  'Bienvenidos al tablero oficial de Dirección Secundaria liderado por Lic. Dhylana Céspedes.';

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
    description: 'Coordinación general, creación de roles, rangos y validación final.',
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
