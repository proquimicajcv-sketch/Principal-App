export type TeamMemberId = 'directora' | 'coordinador' | 'orientadora' | 'secretaria';

export type ColumnId = 'pendientes' | 'gestion' | 'validar' | 'resuelto';

export interface TeamMember {
  id: TeamMemberId;
  name: string;
  shortName: string;
  role: string;
  avatar: string;
  handle: string;
  initials: string;
}

export interface ColumnConfig {
  id: ColumnId;
  title: string;
  mobileTitle: string;
  icon: string;
}

export interface TaskMilestone {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskAttachment {
  name: string;
  size: string;
}

export interface ThreadMessage {
  id: string;
  author: TeamMemberId;
  time: string;
  text: string;
  image?: string;
  imageAlt?: string;
  attachment?: string;
}

export interface TaskItem {
  id: string;
  column: ColumnId;
  title: string;
  subtitle: string;
  department?: string;
  icon: string;
  progress: number;
  assignees: TeamMemberId[];
  description: string;
  milestones: TaskMilestone[];
  attachments: TaskAttachment[];
  thread: ThreadMessage[];
}

export interface GlobalMessage {
  id: string;
  author: TeamMemberId;
  time: string;
  text: string;
  type: 'sage' | 'lilac';
}
