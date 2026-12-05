export type ColumnId = 'pendientes' | 'gestion' | 'validar' | 'resuelto';

export type ThemePresetId = 'lavanda' | 'salvia' | 'amatista' | 'claro';
export type FloralIntensity = 'soft' | 'medium' | 'vivid';
export type BubbleColor = 'sage' | 'lilac' | 'plum';
export type RoleColor = 'primary' | 'secondary' | 'lilac' | 'deep';

export type MedalKind = 'ai_medal' | 'icon';

export interface MedalCatalogItem {
  id: string;
  workspaceId: string;
  name: string;
  subtitle: string;
  kind: MedalKind;
  imageUrl?: string; // Transparent PNG for AI medals
  icon?: string; // Material Symbol for normal icons
  accentColor?: string; // Accent hex for normal icons
  isCustom?: boolean;
  createdBy?: string;
}

export interface MedalAwardItem {
  id: string;
  workspaceId: string;
  recipientId: string;
  recipientName: string;
  medalId: string;
  medalName: string;
  medalKind: MedalKind;
  medalImageUrl: string;
  medalIcon: string;
  medalAccent: string;
  reason: string;
  awardedById: string;
  awardedByName: string;
  createdAtMs: number;
}

export interface ColumnConfig {
  id: ColumnId;
  title: string;
  mobileTitle: string;
  icon: string;
}

export interface RoleItem {
  id: string;
  workspaceId: string;
  name: string;
  rank: string;
  level: number;
  color: RoleColor;
  icon: string;
  description: string;
  createdBy: string;
}

export interface MemberProfile {
  id: string;
  workspaceId: string;
  uid: string;
  displayName: string;
  photoURL: string;
  roleId: string;
  roleName: string;
  rank: string;
  handle: string;
  isAdmin: boolean;
  status: 'active' | 'pending';
  themePreset: ThemePresetId;
  floralIntensity: FloralIntensity;
  bubbleColor: BubbleColor;
  email?: string;
}

export interface InvitationItem {
  id: string; // lowercase email
  workspaceId: string;
  email: string;
  displayName: string;
  roleId: string;
  roleName: string;
  rank: string;
  isAdmin: boolean;
  createdBy: string;
}

export interface AdminEmailItem {
  id: string;
  workspaceId: string;
  email: string;
  displayName: string;
  grantedBy: string;
}

export interface BoardConfig {
  workspaceId: string;
  pinnedAnnouncement: string;
  coordinatorName: string;
  coordinatorTitle: string;
  directorPin?: string;
  seeded: boolean;
  updatedBy: string;
}

export interface TaskMilestone {
  id: string;
  label: string;
  done: boolean;
}

export interface SharedFileRef {
  fileId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
}

export interface TaskAttachment {
  name: string;
  size: string;
  url?: string;
  fileId?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface TaskItem {
  id: string;
  workspaceId: string;
  column: ColumnId;
  title: string;
  subtitle: string;
  department: string;
  icon: string;
  progress: number;
  assignees: string[];
  description: string;
  milestones: TaskMilestone[];
  attachments: TaskAttachment[];
  imageUrl: string;
  commentCount: number;
  createdBy: string;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
}

export interface TaskMessageItem {
  id: string;
  workspaceId: string;
  taskId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorPhoto: string;
  text: string;
  imageUrl: string;
  imageAlt: string;
  attachment: string;
  fileAttachment?: SharedFileRef;
  audioUrl?: string;
  audioDurationSec?: number;
  createdAtMs: number;
  edited?: boolean;
  pending?: boolean;
  isSystemNotice?: boolean;
}

export interface GlobalMessageItem {
  id: string;
  workspaceId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorPhoto: string;
  text: string;
  imageUrl: string;
  imageAlt: string;
  fileAttachment?: SharedFileRef;
  audioUrl?: string;
  audioDurationSec?: number;
  medalId?: string;
  medalName?: string;
  medalKind?: MedalKind;
  medalImageUrl?: string;
  medalIcon?: string;
  medalAccent?: string;
  medalRecipientName?: string;
  type: 'sage' | 'lilac';
  createdAtMs: number;
  edited?: boolean;
  pending?: boolean;
  isSystemNotice?: boolean;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime?: string; // HH:mm
  description?: string;
  source: 'google' | 'local';
  htmlLink?: string;
}
