import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_ROLES_SEED,
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_NAME,
  GENERAL_COORDINATOR_TITLE,
  INITIAL_PINNED_ANNOUNCEMENT,
} from '../data/initialData';
import type {
  BubbleColor,
  ColumnId,
  FloralIntensity,
  MemberProfile,
  RoleColor,
  SharedFileRef,
  TaskAttachment,
  TaskItem,
  TaskMilestone,
  ThemePresetId,
} from '../types/board';
import { BOOTSTRAP_ADMIN_EMAIL, db, WORKSPACE_ID } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';

function sanitizeId(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60);
}

function buildHandle(name: string): string {
  const first = name
    .replace(/^(Lic\.?|Prof\.?|Dra?\.?|MSc\.?)\s+/i, '')
    .trim()
    .split(/\s+/)[0];
  const clean = (first || 'Usuario').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ0-9]/g, '').slice(0, 20);
  return `@${clean || 'Usuario'}`;
}

export async function checkIsUserAdmin(user: User): Promise<boolean> {
  const email = (user.email ?? '').trim().toLowerCase();
  if (email === BOOTSTRAP_ADMIN_EMAIL) return true;

  try {
    const adminUidSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminUidSnap.exists()) return true;
  } catch {
    // Non-admin read fails or doesn't exist
  }

  if (email) {
    try {
      const adminEmailSnap = await getDoc(doc(db, 'adminEmails', email));
      if (adminEmailSnap.exists()) return true;
    } catch {
      // Not listed as admin email
    }
  }

  return false;
}

export async function ensureUserRegistered(user: User): Promise<{ isAdmin: boolean }> {
  const uid = user.uid;
  const email = (user.email ?? '').trim().toLowerCase();
  const isAdmin = await checkIsUserAdmin(user);

  const memberRef = doc(db, 'members', uid);
  const privateRef = doc(db, 'memberPrivate', uid);

  let memberSnap;
  try {
    memberSnap = await getDoc(memberRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `members/${uid}`);
  }

  if (!memberSnap.exists()) {
    let roleId = 'pendiente';
    let roleName = 'Cuenta Nueva';
    let rank = 'Pendiente de asignación';
    let status: 'active' | 'pending' = 'pending';
    let displayName = (user.displayName || email.split('@')[0] || 'Usuario').slice(0, 120);
    let photoURL = (user.photoURL || '').slice(0, 1000);

    // Check if there's a pre-assigned invitation for this email
    if (email) {
      try {
        const invSnap = await getDoc(doc(db, 'invitations', email));
        if (invSnap.exists()) {
          const inv = invSnap.data();
          roleId = String(inv.roleId || 'secretaria');
          roleName = String(inv.roleName || 'Secretaría');
          rank = String(inv.rank || 'Gestión Administrativa');
          status = 'active';
          if (inv.displayName) displayName = String(inv.displayName).slice(0, 120);
        }
      } catch {
        // Ignore if no invitation
      }
    }

    if (isAdmin) {
      status = 'active';
      if (roleId === 'pendiente') {
        roleId = email === BOOTSTRAP_ADMIN_EMAIL ? 'co_coordinacion' : 'directora_secundaria';
        roleName =
          email === BOOTSTRAP_ADMIN_EMAIL ? 'Co-Coordinación' : 'Directora Secundaria';
        rank = 'Coordinación General';
      }
      if (!photoURL && roleId === 'directora_secundaria') {
        photoURL = DHYLANA_PROVISIONAL_AVATAR_URL;
      }
    }

    const memberPayload = {
      workspaceId: WORKSPACE_ID,
      uid,
      displayName,
      photoURL,
      roleId,
      roleName,
      rank,
      handle: buildHandle(displayName),
      isAdmin,
      status,
      themePreset: 'lavanda' as ThemePresetId,
      floralIntensity: 'medium' as FloralIntensity,
      bubbleColor: 'sage' as BubbleColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(memberRef, memberPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `members/${uid}`);
    }
  } else if (isAdmin) {
    const data = memberSnap.data();
    if (!data.isAdmin || data.status !== 'active') {
      try {
        await updateDoc(memberRef, {
          isAdmin: true,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `members/${uid}`);
      }
    }
  }

  // Ensure private email record exists so Admins can identify registered accounts
  if (email) {
    try {
      const privSnap = await getDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          workspaceId: WORKSPACE_ID,
          uid,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `memberPrivate/${uid}`);
    }
  }

  // If this admin is first to boot the workspace, seed initial roles, Lic. Dhylana Céspedes profile, & starter tasks once
  if (isAdmin) {
    await seedWorkspaceIfEmpty(user);
  }

  return { isAdmin };
}

async function seedWorkspaceIfEmpty(user: User): Promise<void> {
  const configRef = doc(db, 'config', 'board');
  let configSnap;
  try {
    configSnap = await getDoc(configRef);
  } catch {
    return;
  }

  if (configSnap.exists() && configSnap.data()?.seeded === true) {
    return;
  }

  const batch = writeBatch(db);

  batch.set(configRef, {
    workspaceId: WORKSPACE_ID,
    pinnedAnnouncement: INITIAL_PINNED_ANNOUNCEMENT,
    coordinatorName: GENERAL_COORDINATOR_NAME,
    coordinatorTitle: GENERAL_COORDINATOR_TITLE,
    directorPin: '1111',
    seeded: true,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });

  // Seed default roles
  for (const role of DEFAULT_ROLES_SEED) {
    batch.set(doc(db, 'roles', role.id), {
      workspaceId: WORKSPACE_ID,
      name: role.name,
      rank: role.rank,
      level: role.level,
      color: role.color,
      icon: role.icon,
      description: role.description,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Seed Lic. Dhylana Céspedes provisional profile card in roster
  batch.set(doc(db, 'members', 'lic_dhylana_cespedes'), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Start with 0 tasks and 0 awarded medals so the team begins with a clean slate

  // Welcome message in global coordination channel
  batch.set(doc(db, 'globalMessages', 'gm_welcome'), {
    workspaceId: WORKSPACE_ID,
    authorId: user.uid,
    authorName: GENERAL_COORDINATOR_NAME,
    authorRole: 'Directora Secundaria',
    authorPhoto: DHYLANA_PROVISIONAL_AVATAR_URL,
    text: 'Bienvenidos al Canal de Coordinación en tiempo real de Dirección Secundaria. Aquí compartimos avisos rápidos, imágenes y seguimiento diario.',
    imageUrl: '',
    imageAlt: '',
    type: 'sage',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace_seed');
  }
}

// ====================
// Board Config
// ====================
export async function updatePinnedAnnouncement(text: string, uid: string): Promise<void> {
  const path = 'config/board';
  try {
    await updateDoc(doc(db, 'config', 'board'), {
      pinnedAnnouncement: text.trim().slice(0, 500),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDirectorPinInFirestore(newPin: string, uid: string): Promise<void> {
  const path = 'config/board';
  try {
    await updateDoc(doc(db, 'config', 'board'), {
      directorPin: newPin.trim().slice(0, 24),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ====================
// Custom Roles Management (Admin Only)
// ====================
export async function createCustomRole(payload: {
  name: string;
  rank: string;
  level: number;
  color: RoleColor;
  icon: string;
  description: string;
  createdBy: string;
}): Promise<void> {
  const id = `${sanitizeId(payload.name) || 'rol'}_${Date.now().toString(36)}`;
  const path = `roles/${id}`;
  try {
    await setDoc(doc(db, 'roles', id), {
      workspaceId: WORKSPACE_ID,
      name: payload.name.trim().slice(0, 60),
      rank: payload.rank.trim().slice(0, 60),
      level: Math.max(1, Math.min(10, Math.round(payload.level))),
      color: payload.color,
      icon: payload.icon.slice(0, 40),
      description: payload.description.trim().slice(0, 240),
      createdBy: payload.createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomRole(roleId: string): Promise<void> {
  const path = `roles/${roleId}`;
  try {
    await deleteDoc(doc(db, 'roles', roleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ====================
// Members, Invitations & Admin Privileges
// ====================
export async function inviteOrPreassignMember(payload: {
  email: string;
  displayName: string;
  roleId: string;
  roleName: string;
  rank: string;
  isAdmin: boolean;
  createdBy: string;
}): Promise<void> {
  const email = payload.email.trim().toLowerCase();
  if (!email) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'invitations', email), {
    workspaceId: WORKSPACE_ID,
    email,
    displayName: payload.displayName.trim().slice(0, 120),
    roleId: payload.roleId,
    roleName: payload.roleName.slice(0, 60),
    rank: payload.rank.trim().slice(0, 60),
    isAdmin: payload.isAdmin,
    createdBy: payload.createdBy,
    createdAt: serverTimestamp(),
  });

  if (payload.isAdmin) {
    batch.set(doc(db, 'adminEmails', email), {
      workspaceId: WORKSPACE_ID,
      email,
      displayName: payload.displayName.trim().slice(0, 120),
      grantedBy: payload.createdBy,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invitations/${email}`);
  }
}

export async function deleteInvitation(email: string, removeAdminEmail = false): Promise<void> {
  const clean = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'invitations', clean));
    if (removeAdminEmail) {
      await deleteDoc(doc(db, 'adminEmails', clean));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invitations/${clean}`);
  }
}

export async function assignMemberRoleAndRank(payload: {
  memberId: string;
  roleId: string;
  roleName: string;
  rank: string;
  isAdmin: boolean;
  status: 'active' | 'pending';
  grantedBy: string;
  memberEmail?: string;
  displayName?: string;
  photoURL?: string;
}): Promise<void> {
  const path = `members/${payload.memberId}`;
  const updateData: Record<string, unknown> = {
    roleId: payload.roleId.slice(0, 128),
    roleName: payload.roleName.slice(0, 60),
    rank: payload.rank.trim().slice(0, 60),
    isAdmin: payload.isAdmin,
    status: payload.status,
    updatedAt: serverTimestamp(),
  };

  if (typeof payload.displayName === 'string' && payload.displayName.trim()) {
    updateData.displayName = payload.displayName.trim().slice(0, 120);
  }
  if (typeof payload.photoURL === 'string') {
    updateData.photoURL = payload.photoURL.slice(0, 220000);
  }

  try {
    await updateDoc(doc(db, 'members', payload.memberId), updateData);

    // Sync trusted admins registry when promoting/demoting real authenticated UIDs
    if (!payload.memberId.startsWith('lic_')) {
      const adminRef = doc(db, 'admins', payload.memberId);
      if (payload.isAdmin) {
        await setDoc(adminRef, {
          uid: payload.memberId,
          grantedBy: payload.grantedBy,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(adminRef);
      }
    }

    if (payload.memberEmail) {
      const cleanEmail = payload.memberEmail.trim().toLowerCase();
      if (payload.isAdmin) {
        await setDoc(doc(db, 'adminEmails', cleanEmail), {
          workspaceId: WORKSPACE_ID,
          email: cleanEmail,
          displayName: (payload.displayName || cleanEmail).slice(0, 120),
          grantedBy: payload.grantedBy,
          createdAt: serverTimestamp(),
        });
      } else if (cleanEmail !== BOOTSTRAP_ADMIN_EMAIL) {
        await deleteDoc(doc(db, 'adminEmails', cleanEmail));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Self-service "Mi Perfil" update (photo, name, handle, theme, floral intensity, chat bubble color)
export async function updateOwnProfilePreferences(
  uid: string,
  payload: {
    displayName: string;
    handle: string;
    photoURL: string;
    themePreset: ThemePresetId;
    floralIntensity: FloralIntensity;
    bubbleColor: BubbleColor;
  }
): Promise<void> {
  const path = `members/${uid}`;
  const cleanHandle = payload.handle.trim().startsWith('@')
    ? payload.handle.trim().slice(0, 40)
    : `@${payload.handle.trim().slice(0, 39)}`;

  try {
    await updateDoc(doc(db, 'members', uid), {
      displayName: payload.displayName.trim().slice(0, 120),
      handle: cleanHandle || '@Usuario',
      photoURL: payload.photoURL.slice(0, 220000),
      themePreset: payload.themePreset,
      floralIntensity: payload.floralIntensity,
      bubbleColor: payload.bubbleColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberPhotoAsAdmin(memberId: string, photoURL: string): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await updateDoc(doc(db, 'members', memberId), {
      photoURL: photoURL.slice(0, 220000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ====================
// Tasks CRUD & Real-Time Updates
// ====================
export async function createTaskInFirestore(payload: {
  title: string;
  subtitle: string;
  department: string;
  description: string;
  column: ColumnId;
  icon: string;
  assignees: string[];
  imageUrl: string;
  attachments?: TaskAttachment[];
  dueDate?: string;
  dueTime?: string;
  createdBy: string;
}): Promise<string> {
  const id = `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `tasks/${id}`;

  const defaultProgress =
    payload.column === 'resuelto'
      ? 100
      : payload.column === 'validar'
        ? 85
        : payload.column === 'gestion'
          ? 45
          : 15;

  const docData: Record<string, unknown> = {
    workspaceId: WORKSPACE_ID,
    column: payload.column,
    title: payload.title.trim().slice(0, 140),
    subtitle: (payload.subtitle.trim() || 'Nueva gestión asignada').slice(0, 160),
    department: (payload.department.trim() || 'Dirección Secundaria').slice(0, 120),
    icon: payload.icon.slice(0, 40),
    progress: defaultProgress,
    assignees: payload.assignees.slice(0, 10),
    description: (
      payload.description.trim() || 'Tarea creada desde el tablero de coordinación orgánica.'
    ).slice(0, 2000),
    milestones: [
      { id: `m_${Date.now()}_1`, label: 'Definir alcance y responsables', done: true },
      { id: `m_${Date.now()}_2`, label: 'Revisar avances con Dirección', done: false },
    ],
    attachments: (payload.attachments || []).slice(0, 10),
    imageUrl: payload.imageUrl.trim().slice(0, 220000),
    commentCount: 0,
    createdBy: payload.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.dueDate) docData.dueDate = payload.dueDate.trim().slice(0, 20);
  if (payload.dueTime) docData.dueTime = payload.dueTime.trim().slice(0, 10);

  try {
    await setDoc(doc(db, 'tasks', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskStage(
  task: TaskItem,
  nextColumn: ColumnId
): Promise<void> {
  const path = `tasks/${task.id}`;
  const nextProgress =
    nextColumn === 'resuelto'
      ? 100
      : nextColumn === 'validar'
        ? Math.max(task.progress, 85)
        : nextColumn === 'gestion'
          ? Math.min(Math.max(task.progress, 50), 75)
          : 25;

  try {
    await updateDoc(doc(db, 'tasks', task.id), {
      column: nextColumn,
      progress: nextProgress,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskMilestones(
  taskId: string,
  milestones: TaskMilestone[]
): Promise<void> {
  const path = `tasks/${taskId}`;
  const bounded = milestones.slice(0, 20);
  const doneCount = bounded.filter((m) => m.done).length;
  const progress =
    bounded.length > 0 ? Math.max(15, Math.round((doneCount / bounded.length) * 100)) : 25;

  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      milestones: bounded,
      progress,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskAssignees(taskId: string, assignees: string[]): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      assignees: assignees.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskCoverImage(taskId: string, imageUrl: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      imageUrl: imageUrl.trim().slice(0, 220000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskAttachmentsInFirestore(
  taskId: string,
  attachments: TaskAttachment[]
): Promise<void> {
  const path = `tasks/${taskId}`;
  const bounded = attachments.slice(0, 10).map((att) => ({
    name: att.name.trim().slice(0, 140),
    size: att.size.trim().slice(0, 40),
    ...(att.url ? { url: att.url.trim().slice(0, 1200) } : {}),
    ...(att.fileId ? { fileId: att.fileId.trim().slice(0, 128) } : {}),
    ...(att.mimeType ? { mimeType: att.mimeType.trim().slice(0, 120) } : {}),
    ...(typeof att.sizeBytes === 'number' ? { sizeBytes: att.sizeBytes } : {}),
  }));
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      attachments: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskAgendaInFirestore(
  taskId: string,
  payload: {
    title?: string;
    dueDate?: string;
    dueTime?: string;
    description?: string;
  }
): Promise<void> {
  const path = `tasks/${taskId}`;
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (payload.title !== undefined) updates.title = payload.title.trim().slice(0, 140);
  if (payload.dueDate !== undefined) updates.dueDate = payload.dueDate.trim().slice(0, 20);
  if (payload.dueTime !== undefined) updates.dueTime = payload.dueTime.trim().slice(0, 10);
  if (payload.description !== undefined)
    updates.description = payload.description.trim().slice(0, 2000);

  try {
    await updateDoc(doc(db, 'tasks', taskId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskInFirestore(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ====================
// Real-Time Task Thread & Global Chat
// ====================
export async function sendTaskThreadMessage(payload: {
  taskId: string;
  author: MemberProfile;
  text: string;
  imageUrl?: string;
  imageAlt?: string;
  attachment?: string;
  fileAttachment?: SharedFileRef;
  audioUrl?: string;
  audioDurationSec?: number;
}): Promise<void> {
  const msgId = `tm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `tasks/${payload.taskId}/messages/${msgId}`;
  const shortPhoto =
    payload.author.photoURL.length <= 1000 ? payload.author.photoURL : '';

  const msgData: Record<string, unknown> = {
    workspaceId: WORKSPACE_ID,
    taskId: payload.taskId,
    authorId: payload.author.uid,
    authorName: payload.author.displayName.slice(0, 120),
    authorRole: payload.author.roleName.slice(0, 60),
    authorPhoto: shortPhoto,
    text: payload.text.trim().slice(0, 2000),
    imageUrl: (payload.imageUrl || '').trim().slice(0, 220000),
    imageAlt: (payload.imageAlt || '').trim().slice(0, 160),
    attachment: (payload.attachment || '').trim().slice(0, 160),
    createdAt: serverTimestamp(),
  };

  if (payload.fileAttachment) {
    msgData.fileAttachment = {
      fileId: payload.fileAttachment.fileId.slice(0, 128),
      name: payload.fileAttachment.name.slice(0, 160),
      mimeType: (payload.fileAttachment.mimeType || 'application/octet-stream').slice(0, 120),
      sizeBytes: Math.max(0, Math.round(payload.fileAttachment.sizeBytes || 0)),
      sizeLabel: payload.fileAttachment.sizeLabel.slice(0, 40),
    };
  }

  if (payload.audioUrl && payload.audioUrl.trim()) {
    msgData.audioUrl = payload.audioUrl.trim().slice(0, 520000);
    msgData.audioDurationSec = Math.max(
      0,
      Math.min(600, Math.round(payload.audioDurationSec || 0))
    );
  }

  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'tasks', payload.taskId, 'messages'), msgId), msgData);

  batch.update(doc(db, 'tasks', payload.taskId), {
    commentCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addManualMemberInFirestore(payload: {
  displayName: string;
  email: string;
  roleId: string;
  roleName: string;
  rank: string;
  isAdmin: boolean;
  photoURL?: string;
  createdBy: string;
}): Promise<string> {
  const email = payload.email.trim().toLowerCase();
  const memberId = `mem_${sanitizeId(payload.displayName) || 'docente'}_${Date.now().toString(36)}`;
  const batch = writeBatch(db);

  batch.set(doc(db, 'members', memberId), {
    workspaceId: WORKSPACE_ID,
    uid: memberId,
    displayName: payload.displayName.trim().slice(0, 120),
    photoURL: (payload.photoURL || '').slice(0, 220000),
    roleId: payload.roleId.slice(0, 128),
    roleName: payload.roleName.slice(0, 60),
    rank: payload.rank.trim().slice(0, 60),
    handle: buildHandle(payload.displayName),
    isAdmin: payload.isAdmin,
    status: 'active',
    themePreset: 'lavanda',
    floralIntensity: 'medium',
    bubbleColor: 'sage',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (email) {
    batch.set(doc(db, 'memberPrivate', memberId), {
      workspaceId: WORKSPACE_ID,
      uid: memberId,
      email,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'invitations', email), {
      workspaceId: WORKSPACE_ID,
      email,
      displayName: payload.displayName.trim().slice(0, 120),
      roleId: payload.roleId,
      roleName: payload.roleName.slice(0, 60),
      rank: payload.rank.trim().slice(0, 60),
      isAdmin: payload.isAdmin,
      createdBy: payload.createdBy,
      createdAt: serverTimestamp(),
    });

    if (payload.isAdmin) {
      batch.set(doc(db, 'adminEmails', email), {
        workspaceId: WORKSPACE_ID,
        email,
        displayName: payload.displayName.trim().slice(0, 120),
        grantedBy: payload.createdBy,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return memberId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members/${memberId}`);
  }
}

export async function createCustomMedalInFirestore(payload: {
  name: string;
  subtitle: string;
  imageUrl: string;
  createdBy: string;
}): Promise<string> {
  const id = `medal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  try {
    await setDoc(doc(db, 'medals', id), {
      workspaceId: WORKSPACE_ID,
      name: payload.name.trim().slice(0, 80),
      subtitle: payload.subtitle.trim().slice(0, 160),
      kind: 'ai_medal',
      imageUrl: payload.imageUrl.trim().slice(0, 220000),
      createdBy: payload.createdBy,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `medals/${id}`);
  }
}

export async function grantMedalAwardInFirestore(payload: {
  recipientId: string;
  recipientName: string;
  medalId: string;
  medalName: string;
  medalKind: 'ai_medal' | 'icon';
  medalImageUrl: string;
  medalIcon: string;
  medalAccent: string;
  reason: string;
  awardedBy: MemberProfile;
  postToGlobalChat: boolean;
}): Promise<void> {
  const awardId = `aw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const batch = writeBatch(db);

  batch.set(doc(db, 'awards', awardId), {
    workspaceId: WORKSPACE_ID,
    recipientId: payload.recipientId,
    recipientName: payload.recipientName.slice(0, 120),
    medalId: payload.medalId.slice(0, 128),
    medalName: payload.medalName.slice(0, 120),
    medalKind: payload.medalKind,
    medalImageUrl: payload.medalImageUrl.slice(0, 220000),
    medalIcon: payload.medalIcon.slice(0, 40),
    medalAccent: payload.medalAccent.slice(0, 24),
    reason: payload.reason.trim().slice(0, 400),
    awardedById: payload.awardedBy.uid,
    awardedByName: payload.awardedBy.displayName.slice(0, 120),
    createdAt: serverTimestamp(),
  });

  if (payload.postToGlobalChat) {
    const msgId = `gm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const shortPhoto =
      payload.awardedBy.photoURL.length <= 1000 ? payload.awardedBy.photoURL : '';
    batch.set(doc(db, 'globalMessages', msgId), {
      workspaceId: WORKSPACE_ID,
      authorId: payload.awardedBy.uid,
      authorName: payload.awardedBy.displayName.slice(0, 120),
      authorRole: payload.awardedBy.roleName.slice(0, 60),
      authorPhoto: shortPhoto,
      text: (
        payload.reason.trim() ||
        `Reconocimiento "${payload.medalName}" otorgado a ${payload.recipientName}.`
      ).slice(0, 2000),
      imageUrl: '',
      imageAlt: '',
      medalId: payload.medalId.slice(0, 128),
      medalName: payload.medalName.slice(0, 120),
      medalKind: payload.medalKind,
      medalImageUrl: payload.medalImageUrl.slice(0, 220000),
      medalIcon: payload.medalIcon.slice(0, 40),
      medalAccent: payload.medalAccent.slice(0, 24),
      medalRecipientName: payload.recipientName.slice(0, 120),
      type: payload.awardedBy.isAdmin ? 'sage' : 'lilac',
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `awards/${awardId}`);
  }
}

export async function sendGlobalChatMessage(payload: {
  author: MemberProfile;
  text: string;
  imageUrl?: string;
  imageAlt?: string;
  fileAttachment?: SharedFileRef;
  audioUrl?: string;
  audioDurationSec?: number;
  medalId?: string;
  medalName?: string;
  medalKind?: 'ai_medal' | 'icon';
  medalImageUrl?: string;
  medalIcon?: string;
  medalAccent?: string;
  medalRecipientName?: string;
  pinAsAnnouncement?: boolean;
}): Promise<void> {
  const msgId = `gm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `globalMessages/${msgId}`;
  const shortPhoto =
    payload.author.photoURL.length <= 1000 ? payload.author.photoURL : '';

  const docData: Record<string, unknown> = {
    workspaceId: WORKSPACE_ID,
    authorId: payload.author.uid,
    authorName: payload.author.displayName.slice(0, 120),
    authorRole: payload.author.roleName.slice(0, 60),
    authorPhoto: shortPhoto,
    text: payload.text.trim().slice(0, 2000),
    imageUrl: (payload.imageUrl || '').trim().slice(0, 220000),
    imageAlt: (payload.imageAlt || '').trim().slice(0, 160),
    type: payload.author.isAdmin ? 'sage' : 'lilac',
    createdAt: serverTimestamp(),
  };

  if (payload.fileAttachment) {
    docData.fileAttachment = {
      fileId: payload.fileAttachment.fileId.slice(0, 128),
      name: payload.fileAttachment.name.slice(0, 160),
      mimeType: (payload.fileAttachment.mimeType || 'application/octet-stream').slice(0, 120),
      sizeBytes: Math.max(0, Math.round(payload.fileAttachment.sizeBytes || 0)),
      sizeLabel: payload.fileAttachment.sizeLabel.slice(0, 40),
    };
  }

  if (payload.audioUrl && payload.audioUrl.trim()) {
    docData.audioUrl = payload.audioUrl.trim().slice(0, 520000);
    docData.audioDurationSec = Math.max(
      0,
      Math.min(600, Math.round(payload.audioDurationSec || 0))
    );
  }

  if (payload.medalId) {
    docData.medalId = payload.medalId.slice(0, 128);
    docData.medalName = (payload.medalName || '').slice(0, 120);
    docData.medalKind = payload.medalKind || 'ai_medal';
    docData.medalImageUrl = (payload.medalImageUrl || '').slice(0, 220000);
    docData.medalIcon = (payload.medalIcon || '').slice(0, 40);
    docData.medalAccent = (payload.medalAccent || '').slice(0, 24);
    docData.medalRecipientName = (payload.medalRecipientName || '').slice(0, 120);
  }

  try {
    await setDoc(doc(db, 'globalMessages', msgId), docData);

    if (payload.pinAsAnnouncement && payload.author.isAdmin && payload.text.trim()) {
      await updatePinnedAnnouncement(payload.text.trim(), payload.author.uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editTaskThreadMessageInFirestore(
  taskId: string,
  messageId: string,
  newText: string
): Promise<void> {
  const path = `tasks/${taskId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId, 'messages', messageId), {
      text: newText.trim().slice(0, 2000),
      edited: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskThreadMessageInFirestore(
  taskId: string,
  messageId: string
): Promise<void> {
  const path = `tasks/${taskId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearTaskThreadInFirestore(
  taskId: string,
  director: MemberProfile,
  taskTitle?: string
): Promise<void> {
  const path = `tasks/${taskId}/messages`;
  try {
    const q = query(
      collection(db, 'tasks', taskId, 'messages'),
      where('workspaceId', '==', WORKSPACE_ID)
    );
    const snap = await getDocs(q);
    const shortPhoto = director.photoURL.length <= 1000 ? director.photoURL : '';
    const nowTag = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const threadNoticeId = `tm_cleared_${nowTag}`;
    const globalNoticeId = `gm_thread_cleared_${nowTag}`;
    const cleanTitle = (taskTitle || '').trim();

    const batch = writeBatch(db);
    snap.docs.slice(0, 480).forEach((d) => batch.delete(d.ref));

    batch.set(doc(db, 'tasks', taskId, 'messages', threadNoticeId), {
      workspaceId: WORKSPACE_ID,
      taskId,
      authorId: director.uid,
      authorName: director.displayName.slice(0, 120),
      authorRole: director.roleName.slice(0, 60),
      authorPhoto: shortPhoto,
      text: `La Directora (${director.displayName}) ha borrado el historial de este hilo.`,
      imageUrl: '',
      imageAlt: '',
      attachment: '',
      isSystemNotice: true,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'globalMessages', globalNoticeId), {
      workspaceId: WORKSPACE_ID,
      authorId: director.uid,
      authorName: director.displayName.slice(0, 120),
      authorRole: director.roleName.slice(0, 60),
      authorPhoto: shortPhoto,
      text: cleanTitle
        ? `La Directora (${director.displayName}) ha borrado el hilo de chat de la tarea «${cleanTitle}».`
        : `La Directora (${director.displayName}) ha borrado un hilo de chat de tarea.`,
      imageUrl: '',
      imageAlt: '',
      type: 'sage',
      isSystemNotice: true,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'tasks', taskId), {
      commentCount: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function editGlobalChatMessageInFirestore(
  messageId: string,
  newText: string
): Promise<void> {
  const path = `globalMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'globalMessages', messageId), {
      text: newText.trim().slice(0, 2000),
      edited: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGlobalChatMessageInFirestore(messageId: string): Promise<void> {
  const path = `globalMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'globalMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearGlobalChatInFirestore(director: MemberProfile): Promise<void> {
  const path = 'globalMessages';
  try {
    const q = query(collection(db, 'globalMessages'), where('workspaceId', '==', WORKSPACE_ID));
    const snap = await getDocs(q);
    const shortPhoto = director.photoURL.length <= 1000 ? director.photoURL : '';
    const noticeId = `gm_cleared_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const batch = writeBatch(db);
    snap.docs.slice(0, 490).forEach((d) => batch.delete(d.ref));
    batch.set(doc(db, 'globalMessages', noticeId), {
      workspaceId: WORKSPACE_ID,
      authorId: director.uid,
      authorName: director.displayName.slice(0, 120),
      authorRole: director.roleName.slice(0, 60),
      authorPhoto: shortPhoto,
      text: `La Directora (${director.displayName}) ha borrado el historial del chat general.`,
      imageUrl: '',
      imageAlt: '',
      type: 'sage',
      isSystemNotice: true,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllTasksAndAwardsInFirestore(): Promise<void> {
  try {
    const [tasksSnap, awardsSnap, globalSnap] = await Promise.all([
      getDocs(query(collection(db, 'tasks'), where('workspaceId', '==', WORKSPACE_ID))),
      getDocs(query(collection(db, 'awards'), where('workspaceId', '==', WORKSPACE_ID))),
      getDocs(query(collection(db, 'globalMessages'), where('workspaceId', '==', WORKSPACE_ID))),
    ]);

    const batch = writeBatch(db);
    tasksSnap.docs.forEach((d) => batch.delete(d.ref));
    awardsSnap.docs.forEach((d) => batch.delete(d.ref));
    globalSnap.docs.forEach((d) => {
      if (d.data()?.medalId) {
        batch.delete(d.ref);
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'tasks_and_awards_reset');
  }
}
