import type { ColumnConfig, GlobalMessage, TaskItem, TeamMember, TeamMemberId } from '../types/board';

export const BACKGROUND_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrB5B7S0fB9fNfJyuO_kMV2XKzAyaRIy2Hg4NtM56qIQ-FOOaOVKD6iND9U_n-nAShXYTchD8uSziIZj6MlHXYcFDUxO2M_ejn1nSa1qZPPHB6MhxyCqQ5_LMGXej8Kn5AHIVaLiaIbfgip_G-s9Boo1GiYdrTpg13c8ve3_Lm--KfUNF0PDtHyZuAinLbr5PeFh33O5Lzo5QP7LR3NYVlZTbNHpbTevVpazLXpbqng53FJXGM51tKZTP_nF_A';

export const SCIENCE_FAIR_PLAN_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAhPg0zAGmev0DTL54vLep2wWaQWb8Ue2vI0u8RUWpLVG9GzIoOuu_zk28A8IF97WVU4EjXfdh2i7EMzXOELQsJd9_lu0zXJeQHkg8lMmik9DfUuKPCKqpL00ZDMkQmEfcbWNtz3xFeU4XJDRhyniNIsaZXkrQeb94qhS3jEyJGDqvigIreuBzQ43YSKOzx8lXWVxP2i-Ug-ft8KN1nPgjAvBy-sKRUQn0IMAkeuKHTQGGEWYWS3kA_IGhzaaFh';

export const TEAM: Record<TeamMemberId, TeamMember> = {
  directora: {
    id: 'directora',
    name: 'Carmen Valdés',
    shortName: 'Carmen',
    role: 'Directora',
    avatar:
      'https://lh3.googleusercontent.com/aida/ALJJyrCNn1gXJVbPZbtTJ-DZxVgUQjFf6ahpQuicuc26GQ74cMLr3MUMIklus8JWUbsbjDtq9EOkqZQXe4xXZ8_T387VAst7HzH8cnoUt8zEUlm6R9oERofQdnwmR3fMuhk6DrzKPTUAgUK7J9hbxKJFfsq5J70AczJNw_az_ReSJtGeR0lTwD-niWCMcVDX8Vz-59glypQpe0l3o0VoLu7OAXcqvxOVB6VjlMtpKOG91ctYZ_g-BaRW8e3qjo0',
    handle: '@Carmen',
    initials: 'CV',
  },
  coordinador: {
    id: 'coordinador',
    name: 'Mateo Rojas',
    shortName: 'Mateo',
    role: 'Coord. Académico',
    avatar:
      'https://lh3.googleusercontent.com/aida/ALJJyrB5Bx4Yt0jE-nR2Wirq71JQ28q1Iwf2qnEdAZnx5UyZy-by7V-s2bQ_Zv29CzZgZTtKTqaw6SaIbR3fJoupvdaunXMWgWuu19MU2DihOLHvQVsqc28A4mA3Khop7m5TqGkYnglsPbbDuCJJwKoI6FcOyeKqbcVh0REisKC0Voaz3MeIdt6nyzAOzFsSG6QoWQ6L_pAsUtvHCbc8PuXe8uYjdzNznZlkYcY0i01rVEnnlYe6DxgdZXsH0xij',
    handle: '@Mateo',
    initials: 'MR',
  },
  orientadora: {
    id: 'orientadora',
    name: 'Sofía Herrera',
    shortName: 'Sofía',
    role: 'Orientadora',
    avatar:
      'https://lh3.googleusercontent.com/aida/ALJJyrDvacZ5qwRp1MB_Q0vPg1JRJWWS1dKkjE4x5vTERxJzgDQe1Hr5IlLCijecM3fUv0Vn_oOrvCdHfs3_-ipgLYpz6WubKPuHoQDchib3F6wRAFC-36vB9GTV83oV30HUMEGzEgi2LdOehWwn6H7Vlfn9tZjw1eG6Urbb1ZVg_7rFOiLFr3_75wt386OqwvyYNbWq0qMWWe6bC4HUqCJhAedbYcMoWtNVXtz0-w9OXFN9nRfgOK7fFO3W5EnhIA',
    handle: '@Sofía',
    initials: 'SH',
  },
  secretaria: {
    id: 'secretaria',
    name: 'Lucas Méndez',
    shortName: 'Lucas',
    role: 'Secretaría',
    avatar:
      'https://lh3.googleusercontent.com/aida/ALJJyrD28gZ0fxufniU0lyBNCwrNSEUPctOjH4isAu0wJwAADS3BlkP2O58DdXM3iCzxYkd9ayAuQWmSp6yhCs3W6uPPlVh0ucdw0Xith13aHr6TvgUMk1L3v_F4kclsVb_VRJT-60Z0aPLtxYcvXlzjuZnHoB2Eel9ap1zePpyZGFpbXgrg7Cj0pu6iB_Ac0oEqXE_SSnAyaSBsqHlXwGdcHjyZDV-iF8t6YsAfI3okW8rGDv1i7TYjMI_sdMnD',
    handle: '@Lucas',
    initials: 'LM',
  },
};

export const COLUMNS: ColumnConfig[] = [
  { id: 'pendientes', title: 'Pendientes', mobileTitle: 'Pendientes', icon: 'inbox' },
  { id: 'gestion', title: 'En Gestión', mobileTitle: 'En Gestión', icon: 'settings' },
  { id: 'validar', title: 'Por Validar Dirección', mobileTitle: 'Por Validar', icon: 'check_circle' },
  { id: 'resuelto', title: 'Resuelto / Comunicado', mobileTitle: 'Resuelto', icon: 'campaign' },
];

export const INITIAL_PINNED_ANNOUNCEMENT =
  'Reunión breve de emergencia en 10 min en Sala de Dirección.';

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 't1',
    column: 'pendientes',
    title: 'Revisión Circulares Julio',
    subtitle: 'Borrador de comunicados mensuales',
    department: 'Secretaría · Comunicaciones',
    icon: 'description',
    progress: 25,
    assignees: ['secretaria', 'directora'],
    description:
      'Revisar redacción y fechas de las tres circulares de julio antes de enviarlas a las familias.',
    milestones: [
      { id: 'm1', label: 'Redactar borrador de fechas clave', done: true },
      { id: 'm2', label: 'Validar redacción con Dirección', done: false },
      { id: 'm3', label: 'Programar envío por plataforma escolar', done: false },
    ],
    attachments: [{ name: 'Circulares_Julio_Borrador.docx', size: '185 KB' }],
    thread: [
      {
        id: 'tm1',
        author: 'secretaria',
        time: '09:15',
        text: 'Dejé el borrador en carpeta compartida. @Carmen cuando puedas darle una mirada.',
      },
      {
        id: 'tm2',
        author: 'directora',
        time: '09:40',
        text: 'Gracias Lucas, la reviso después del bloque de las 10:00.',
      },
    ],
  },
  {
    id: 't2',
    column: 'pendientes',
    title: 'Horarios 9° B',
    subtitle: 'Ajuste bloque laboratorio',
    department: 'Coordinación Académica · Ciencias',
    icon: 'calendar_month',
    progress: 20,
    assignees: ['coordinador'],
    description:
      'Reasignar el módulo de ciencias del jueves por la mañana para evitar tope con Educación Física.',
    milestones: [
      { id: 'm4', label: 'Consultar disponibilidad de laboratorio', done: true },
      { id: 'm5', label: 'Confirmar cambio con jefatura de curso', done: false },
      { id: 'm6', label: 'Publicar horario actualizado', done: false },
    ],
    attachments: [{ name: 'Horario_9B_Propuesta.xlsx', size: '94 KB' }],
    thread: [
      {
        id: 'tm3',
        author: 'coordinador',
        time: '08:50',
        text: 'Estoy verificando disponibilidad de sala con el profesor de Química.',
      },
    ],
  },
  {
    id: 't3',
    column: 'pendientes',
    title: 'Reunión Apoderados 8°',
    subtitle: 'Pauta de convivencia escolar',
    department: 'Orientación · 8° Básico',
    icon: 'groups',
    progress: 30,
    assignees: ['orientadora', 'directora'],
    description:
      'Definir los puntos centrales de acompañamiento socioemocional para la reunión del próximo martes.',
    milestones: [
      { id: 'm7', label: 'Recopilar observaciones de profesores jefe', done: true },
      { id: 'm8', label: 'Estructurar dinámica de diálogo grupal', done: false },
      { id: 'm9', label: 'Enviar presentación a Dirección', done: false },
    ],
    attachments: [],
    thread: [
      {
        id: 'tm4',
        author: 'orientadora',
        time: '10:05',
        text: 'Propongo incluir un espacio breve de diálogo por grupos pequeños.',
      },
    ],
  },
  {
    id: 't4',
    column: 'gestion',
    title: 'Acta Consejo Docentes',
    subtitle: 'Consolidación de acuerdos',
    department: 'Coordinación Académica · Docentes',
    icon: 'edit_note',
    progress: 60,
    assignees: ['coordinador', 'secretaria'],
    description:
      'Transcribir los acuerdos del consejo de evaluación intermedia y adjuntar listado de asistencia.',
    milestones: [
      { id: 'm10', label: 'Integrar acuerdos de Lenguaje e Historia', done: true },
      { id: 'm11', label: 'Sumar observaciones de Matemática', done: true },
      { id: 'm12', label: 'Adjuntar listado de firmas y archivar', done: false },
    ],
    attachments: [{ name: 'Acta_Consejo_Intermedio.pdf', size: '312 KB' }],
    thread: [
      {
        id: 'tm5',
        author: 'secretaria',
        time: '11:20',
        text: 'Faltan solo las observaciones del departamento de Matemática.',
      },
    ],
  },
  {
    id: 't5',
    column: 'gestion',
    title: 'Aprobación Feria Ciencias',
    subtitle: 'Presupuesto y patio central',
    department: 'Departamento de Ciencias · 1° y 2° Medio',
    icon: 'science',
    progress: 55,
    assignees: ['coordinador', 'directora', 'orientadora'],
    description:
      'Validar la lista de materiales solicitados, distribución de mesas en el patio central y protocolo de seguridad para las demostraciones escolares.',
    milestones: [
      { id: 'm13', label: 'Cotización de materiales reciclables', done: true },
      { id: 'm14', label: 'Confirmación de estudiantes guías', done: true },
      { id: 'm15', label: 'Visto bueno plano del patio central', done: false },
    ],
    attachments: [{ name: 'Presupuesto_Feria_2026.pdf', size: '240 KB' }],
    thread: [
      {
        id: 'tm6',
        author: 'coordinador',
        time: 'Hoy, 11:45',
        text: 'Subí la cotización actualizada y el plano del patio central para las estaciones de ciencias.',
        image: SCIENCE_FAIR_PLAN_URL,
        imageAlt: 'Plano de distribución Feria de Ciencias',
        attachment: 'Cotizacion_Materiales.xlsx',
      },
      {
        id: 'tm7',
        author: 'orientadora',
        time: 'Hoy, 12:02',
        text: 'Desde Orientación confirmamos el apoyo de 4 estudiantes guías para acompañar el recorrido de 7° y 8° Básico.',
      },
      {
        id: 'tm8',
        author: 'directora',
        time: 'Hoy, 12:10',
        text: 'Excelente @Mateo. Reviso el plano del patio central hoy en la tarde para dar el visto bueno final.',
      },
    ],
  },
  {
    id: 't6',
    column: 'gestion',
    title: 'Coordinación Salida Terreno',
    subtitle: 'Museo de Historia Natural',
    department: 'Orientación · 7° Básico',
    icon: 'directions_bus',
    progress: 65,
    assignees: ['orientadora', 'secretaria'],
    description:
      'Confirmar autorizaciones firmadas de 7° Básico y horario de llegada del bus escolar.',
    milestones: [
      { id: 'm16', label: 'Confirmar reserva con Museo de Historia Natural', done: true },
      { id: 'm17', label: 'Coordinar bus escolar y colaciones', done: true },
      { id: 'm18', label: 'Completar 30 de 30 autorizaciones', done: false },
    ],
    attachments: [{ name: 'Nomina_Salida_7B.pdf', size: '128 KB' }],
    thread: [
      {
        id: 'tm9',
        author: 'orientadora',
        time: '13:05',
        text: 'Van 28 de 30 autorizaciones entregadas. Hoy cerramos recepción.',
      },
    ],
  },
  {
    id: 't7',
    column: 'validar',
    title: 'Borrador Carta Familias',
    subtitle: 'Cierre primer semestre',
    department: 'Dirección · Comunidad Escolar',
    icon: 'mail',
    progress: 85,
    assignees: ['directora', 'orientadora'],
    description:
      'Carta de cierre de semestre con invitación a jornada de reflexión y fechas de vacaciones de invierno.',
    milestones: [
      { id: 'm19', label: 'Redacción inicial Orientación y Dirección', done: true },
      { id: 'm20', label: 'Revisión de fechas calendario escolar', done: true },
      { id: 'm21', label: 'Firma final de Dirección', done: false },
    ],
    attachments: [{ name: 'Carta_Cierre_Semestre.pdf', size: '160 KB' }],
    thread: [
      {
        id: 'tm10',
        author: 'orientadora',
        time: '14:15',
        text: '@Carmen lista la versión final con tono cercano y claro.',
      },
    ],
  },
  {
    id: 't8',
    column: 'validar',
    title: 'Rúbrica Historia I Medio',
    subtitle: 'Proyecto investigación local',
    department: 'Coordinación Académica · Humanidades',
    icon: 'menu_book',
    progress: 90,
    assignees: ['coordinador'],
    description:
      'Validar criterios de evaluación formativa para el proyecto interdisciplinario de Historia y Lenguaje.',
    milestones: [
      { id: 'm22', label: 'Alinear indicadores con objetivos priorizados', done: true },
      { id: 'm23', label: 'Revisar escala de logro formativo', done: true },
      { id: 'm24', label: 'Aprobar publicación para estudiantes', done: false },
    ],
    attachments: [{ name: 'Rubrica_Historia_IMedio.pdf', size: '215 KB' }],
    thread: [
      {
        id: 'tm11',
        author: 'coordinador',
        time: '14:40',
        text: 'Alineada con los objetivos priorizados del trimestre.',
      },
    ],
  },
  {
    id: 't9',
    column: 'resuelto',
    title: 'Notificación Ajuste Jornada',
    subtitle: 'Enviada por plataforma escolar',
    department: 'Dirección · Comunicado Oficial',
    icon: 'schedule',
    progress: 100,
    assignees: ['directora'],
    description:
      'Aviso oficial sobre horario de salida anticipada por jornada de capacitación docente.',
    milestones: [
      { id: 'm25', label: 'Aprobar texto oficial', done: true },
      { id: 'm26', label: 'Publicar en plataforma escolar', done: true },
      { id: 'm27', label: 'Confirmar lectura por cursos', done: true },
    ],
    attachments: [{ name: 'Comunicado_Jornada_04.pdf', size: '110 KB' }],
    thread: [
      {
        id: 'tm12',
        author: 'directora',
        time: 'Ayer',
        text: 'Comunicado enviado y confirmado por todos los cursos.',
      },
    ],
  },
  {
    id: 't10',
    column: 'resuelto',
    title: 'Acta Final Reunión Departamental',
    subtitle: 'Archivada y firmada',
    department: 'Secretaría · Jefaturas',
    icon: 'verified',
    progress: 100,
    assignees: ['secretaria', 'coordinador'],
    description:
      'Documento sellado con los compromisos de jefaturas de departamento para el segundo semestre.',
    milestones: [
      { id: 'm28', label: 'Consolidar acuerdos de jefaturas', done: true },
      { id: 'm29', label: 'Recoger firmas digitales', done: true },
      { id: 'm30', label: 'Archivar en repositorio institucional', done: true },
    ],
    attachments: [{ name: 'Acta_Departamental_Firmada.pdf', size: '420 KB' }],
    thread: [
      {
        id: 'tm13',
        author: 'secretaria',
        time: 'Ayer',
        text: 'Firmada por todas las jefaturas y subida al repositorio.',
      },
    ],
  },
];

export const INITIAL_GLOBAL_MESSAGES: GlobalMessage[] = [
  {
    id: 'gm1',
    author: 'directora',
    time: '09:00',
    text: 'Buenos días equipo. Reunión de emergencia en 10 min en sala de dirección para revisar ajuste de jornada.',
    type: 'sage',
  },
  {
    id: 'gm2',
    author: 'coordinador',
    time: '09:03',
    text: 'Ahí estaré, llevo los horarios actualizados de 9° B y la propuesta de laboratorio.',
    type: 'lilac',
  },
  {
    id: 'gm3',
    author: 'orientadora',
    time: '09:05',
    text: 'Perfecto, también revisamos la pauta de apoderados de 8° antes de enviarla.',
    type: 'lilac',
  },
  {
    id: 'gm4',
    author: 'secretaria',
    time: '09:07',
    text: 'Listo por acá. Dejé impresas las circulares de julio para firma al terminar la reunión.',
    type: 'lilac',
  },
];

export const AVAILABLE_ICONS: { icon: string; label: string }[] = [
  { icon: 'spa', label: 'Orgánico' },
  { icon: 'description', label: 'Circular / Acta' },
  { icon: 'calendar_month', label: 'Horario' },
  { icon: 'groups', label: 'Reunión' },
  { icon: 'science', label: 'Ciencias' },
  { icon: 'menu_book', label: 'Académico' },
  { icon: 'mail', label: 'Comunicado' },
  { icon: 'directions_bus', label: 'Salida' },
];
