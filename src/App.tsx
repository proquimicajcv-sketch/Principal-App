import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { AdminTeamRolesModal } from './components/AdminTeamRolesModal';
import { AuthGateScreen } from './components/AuthGateScreen';
import { Avatar } from './components/Avatar';
import { GlobalChatDrawer } from './components/GlobalChatDrawer';
import { ImageLightbox } from './components/ImageLightbox';
import { HelpModal } from './components/InfoModals';
import { LavenderBackdrop } from './components/LavenderBackdrop';
import { NewTaskModal } from './components/NewTaskModal';
import { PebbleCard } from './components/PebbleCard';
import { ProfileModal } from './components/ProfileModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { TaskDetailModal } from './components/TaskDetailModal';
import {
  COLUMNS,
  GENERAL_COORDINATOR_NAME,
  INITIAL_PINNED_ANNOUNCEMENT,
} from './data/initialData';
import {
  assignMemberRoleAndRank,
  createCustomRole,
  createTaskInFirestore,
  deleteCustomRole,
  deleteInvitation,
  deleteTaskInFirestore,
  ensureUserRegistered,
  inviteOrPreassignMember,
  sendGlobalChatMessage,
  sendTaskThreadMessage,
  updateMemberPhotoAsAdmin,
  updateOwnProfilePreferences,
  updatePinnedAnnouncement,
  updateTaskAssignees,
  updateTaskCoverImage,
  updateTaskMilestones,
  updateTaskStage,
} from './lib/boardService';
import { auth, db, googleProvider, testFirestoreConnection, WORKSPACE_ID } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import { applyThemePreset } from './lib/themes';
import type {
  BubbleColor,
  ColumnId,
  FloralIntensity,
  GlobalMessageItem,
  InvitationItem,
  MemberProfile,
  RoleColor,
  RoleItem,
  TaskItem,
  ThemePresetId,
} from './types/board';

const LOCAL_PREF_KEY = 'ds_user_theme_v1';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Real-time Firestore collections
  const [myProfile, setMyProfile] = useState<MemberProfile | null>(null);
  const [pinnedAnnouncement, setPinnedAnnouncement] = useState(INITIAL_PINNED_ANNOUNCEMENT);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [memberEmails, setMemberEmails] = useState<Record<string, string>>({});
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [globalMessages, setGlobalMessages] = useState<GlobalMessageItem[]>([]);

  // UI state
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
  const [teamRolesOpen, setTeamRolesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string | null; alt?: string }>({ src: null });

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnId | null>(null);

  // Apply cached theme on initial load
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCAL_PREF_KEY) as ThemePresetId | null;
      if (saved) applyThemePreset(saved);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Apply user's synced personal theme preset from Mi Perfil
  useEffect(() => {
    if (!myProfile?.themePreset) return;
    applyThemePreset(myProfile.themePreset);
    try {
      localStorage.setItem(LOCAL_PREF_KEY, myProfile.themePreset);
    } catch {
      // Ignore storage access errors
    }
  }, [myProfile?.themePreset]);

  // Auth listener & startup connection test
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setIsAdmin(false);
        setMyProfile(null);
        setTasks([]);
        setMembers([]);
        setRoles([]);
        setGlobalMessages([]);
        setMemberEmails({});
        setInvitations([]);
        return;
      }

      setBootstrapping(true);
      try {
        await testFirestoreConnection();
        const { isAdmin: adminFlag } = await ensureUserRegistered(firebaseUser);
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error('Auth registration sync error:', err);
      } finally {
        setBootstrapping(false);
      }
    });

    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  // Listener 1: Own Member Profile (runs even for pending users so approval unlocks board in real time!)
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `members/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'members', uid),
      (snap) => {
        if (!snap.exists()) {
          setMyProfile(null);
          return;
        }
        const d = snap.data();
        const profile: MemberProfile = {
          id: snap.id,
          workspaceId: String(d.workspaceId || WORKSPACE_ID),
          uid: String(d.uid || uid),
          displayName: String(d.displayName || user?.displayName || 'Usuario'),
          photoURL: String(d.photoURL || ''),
          roleId: String(d.roleId || 'pendiente'),
          roleName: String(d.roleName || 'Cuenta Nueva'),
          rank: String(d.rank || 'Pendiente de asignación'),
          handle: String(d.handle || '@Usuario'),
          isAdmin: Boolean(d.isAdmin),
          status: d.status === 'active' ? 'active' : 'pending',
          themePreset: (d.themePreset as ThemePresetId) || 'lavanda',
          floralIntensity: (d.floralIntensity as FloralIntensity) || 'medium',
          bubbleColor: (d.bubbleColor as BubbleColor) || 'sage',
        };
        setMyProfile(profile);
        if (profile.isAdmin) setIsAdmin(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, user?.displayName]);

  const canAccessWorkspace = Boolean(
    authReady && uid && !bootstrapping && (isAdmin || myProfile?.status === 'active')
  );

  // Listener 2: Board Config (pinned announcement)
  useEffect(() => {
    if (!canAccessWorkspace) return;
    const unsubscribe = onSnapshot(
      doc(db, 'config', 'board'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          if (typeof d.pinnedAnnouncement === 'string') {
            setPinnedAnnouncement(d.pinnedAnnouncement);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/board');
      }
    );
    return unsubscribe;
  }, [canAccessWorkspace]);

  // Listener 3: Custom Roles
  useEffect(() => {
    if (!canAccessWorkspace) return;
    const q = query(
      collection(db, 'roles'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: RoleItem[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              workspaceId: String(d.workspaceId || WORKSPACE_ID),
              name: String(d.name || 'Rol'),
              rank: String(d.rank || 'Equipo'),
              level: typeof d.level === 'number' ? d.level : 5,
              color: (d.color as RoleColor) || 'lilac',
              icon: String(d.icon || 'spa'),
              description: String(d.description || ''),
              createdBy: String(d.createdBy || ''),
            };
          })
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
        setRoles(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'roles');
      }
    );
    return unsubscribe;
  }, [canAccessWorkspace]);

  // Listener 4: Team Members Directory
  useEffect(() => {
    if (!canAccessWorkspace) return;
    const q = query(
      collection(db, 'members'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: MemberProfile[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              workspaceId: String(d.workspaceId || WORKSPACE_ID),
              uid: String(d.uid || docSnap.id),
              displayName: String(d.displayName || 'Integrante'),
              photoURL: String(d.photoURL || ''),
              roleId: String(d.roleId || 'pendiente'),
              roleName: String(d.roleName || 'Cuenta Nueva'),
              rank: String(d.rank || 'Pendiente'),
              handle: String(d.handle || '@Equipo'),
              isAdmin: Boolean(d.isAdmin),
              status: (d.status === 'active' ? 'active' : 'pending') as MemberProfile['status'],
              themePreset: (d.themePreset as ThemePresetId) || 'lavanda',
              floralIntensity: (d.floralIntensity as FloralIntensity) || 'medium',
              bubbleColor: (d.bubbleColor as BubbleColor) || 'sage',
            };
          })
          .sort((a, b) => {
            if (a.id === 'lic_dhylana_cespedes') return -1;
            if (b.id === 'lic_dhylana_cespedes') return 1;
            if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
            if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
            return a.displayName.localeCompare(b.displayName);
          });
        setMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'members');
      }
    );
    return unsubscribe;
  }, [canAccessWorkspace]);

  // Listener 5: Admin-only Member Private Emails & Invitations
  useEffect(() => {
    if (!canAccessWorkspace || !isAdmin) {
      setMemberEmails({});
      setInvitations([]);
      return;
    }

    const qPrivate = query(
      collection(db, 'memberPrivate'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100)
    );
    const unsubPrivate = onSnapshot(
      qPrivate,
      (snap) => {
        const map: Record<string, string> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.email === 'string') {
            map[docSnap.id] = d.email;
          }
        });
        setMemberEmails(map);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'memberPrivate');
      }
    );

    const qInvites = query(
      collection(db, 'invitations'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100)
    );
    const unsubInvites = onSnapshot(
      qInvites,
      (snap) => {
        const list: InvitationItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            workspaceId: String(d.workspaceId || WORKSPACE_ID),
            email: String(d.email || docSnap.id),
            displayName: String(d.displayName || ''),
            roleId: String(d.roleId || ''),
            roleName: String(d.roleName || ''),
            rank: String(d.rank || ''),
            isAdmin: Boolean(d.isAdmin),
            createdBy: String(d.createdBy || ''),
          };
        });
        setInvitations(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'invitations');
      }
    );

    return () => {
      unsubPrivate();
      unsubInvites();
    };
  }, [canAccessWorkspace, isAdmin]);

  // Listener 6: Live Kanban Tasks
  useEffect(() => {
    if (!canAccessWorkspace) return;
    const q = query(
      collection(db, 'tasks'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(120)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: TaskItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            workspaceId: String(d.workspaceId || WORKSPACE_ID),
            column: (d.column as ColumnId) || 'pendientes',
            title: String(d.title || 'Sin título'),
            subtitle: String(d.subtitle || ''),
            department: String(d.department || ''),
            icon: String(d.icon || 'spa'),
            progress: typeof d.progress === 'number' ? d.progress : 20,
            assignees: Array.isArray(d.assignees) ? d.assignees.map(String) : [],
            description: String(d.description || ''),
            milestones: Array.isArray(d.milestones) ? d.milestones : [],
            attachments: Array.isArray(d.attachments) ? d.attachments : [],
            imageUrl: String(d.imageUrl || ''),
            commentCount: typeof d.commentCount === 'number' ? d.commentCount : 0,
            createdBy: String(d.createdBy || ''),
          };
        });
        setTasks(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tasks');
      }
    );
    return unsubscribe;
  }, [canAccessWorkspace]);

  // Listener 7: Live Global Coordination Chat
  useEffect(() => {
    if (!canAccessWorkspace) return;
    const q = query(
      collection(db, 'globalMessages'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(120)
    );
    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const list: GlobalMessageItem[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const ts = d.createdAt as Timestamp | null | undefined;
            return {
              id: docSnap.id,
              workspaceId: String(d.workspaceId || WORKSPACE_ID),
              authorId: String(d.authorId || ''),
              authorName: String(d.authorName || 'Equipo'),
              authorRole: String(d.authorRole || ''),
              authorPhoto: String(d.authorPhoto || ''),
              text: String(d.text || ''),
              imageUrl: String(d.imageUrl || ''),
              imageAlt: String(d.imageAlt || ''),
              type: (d.type === 'sage' ? 'sage' : 'lilac') as 'sage' | 'lilac',
              createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
              pending: docSnap.metadata.hasPendingWrites,
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setGlobalMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'globalMessages');
      }
    );
    return unsubscribe;
  }, [canAccessWorkspace]);

  const membersById = useMemo(() => {
    const map: Record<string, MemberProfile> = {};
    members.forEach((m) => {
      map[m.uid] = m;
      map[m.id] = m;
    });
    if (myProfile) {
      map[myProfile.uid] = myProfile;
    }
    return map;
  }, [members, myProfile]);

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
      task.description.toLowerCase().includes(normalizedQuery) ||
      task.department.toLowerCase().includes(normalizedQuery)
    );
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setProfileOpen(false);
    await signOut(auth);
  };

  // Show Auth / Loading / Pending Approval screens when needed
  if (!authReady || bootstrapping) {
    return <AuthGateScreen mode="loading" />;
  }

  if (!user) {
    return (
      <AuthGateScreen
        mode="signin"
        authError={authError}
        signingIn={signingIn}
        onGoogleSignIn={handleGoogleSignIn}
      />
    );
  }

  if (!canAccessWorkspace || !myProfile) {
    return (
      <>
        <AuthGateScreen
          mode={myProfile ? 'pending' : 'loading'}
          pendingProfile={myProfile}
          pendingEmail={user.email ?? ''}
          onSignOut={handleSignOut}
          onOpenProfile={myProfile ? () => setProfileOpen(true) : undefined}
        />
        <ProfileModal
          open={profileOpen}
          profile={myProfile}
          email={user.email ?? ''}
          onClose={() => setProfileOpen(false)}
          onSave={async (payload) => {
            await updateOwnProfilePreferences(user.uid, payload);
          }}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  const pendingAccountsCount = members.filter((m) => m.status === 'pending').length;
  const activeMembersCount = members.filter((m) => m.status === 'active').length;

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = async (e: DragEvent<HTMLElement>, targetCol: ColumnId) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (!task || task.column === targetCol) return;
    if (task.column === 'resuelto' && !isAdmin) return;
    await updateTaskStage(task, targetCol);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-surface text-on-surface flex flex-col">
      {/* Lush Lavender Flowers framing all main edges */}
      <LavenderBackdrop
        intensity={myProfile.floralIntensity}
        themePreset={myProfile.themePreset}
      />

      {/* Top Navigation & Header */}
      <header className="relative z-20 w-full px-4 md:px-7 pt-4 md:pt-6 pb-3 md:pb-4 flex flex-wrap items-center justify-between gap-3 md:gap-4 border-b border-outline-variant/60">
        {/* Brand Title + Coordinator Subtitle + Watercolor Brushstroke */}
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-[26px] leading-[32px] md:text-[34px] md:leading-[40px] font-semibold tracking-[-0.25px] md:tracking-[-0.5px] text-on-surface text-balance">
            Dirección Secundaria
          </h1>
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
          <p className="font-body text-[11px] md:text-[12px] text-soft-lilac">
            Coord. General: <span className="text-on-surface font-medium">{GENERAL_COORDINATOR_NAME}</span>
          </p>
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

          {/* PWA Install Button (hidden if already installed) */}
          <PWAInstallButton />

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
          </button>

          {/* Primary Action: Nueva Tarea (Admins / Coordinación General) */}
          {isAdmin && (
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
          )}

          {/* Team & Custom Roles Management Button */}
          <button
            type="button"
            onClick={() => setTeamRolesOpen(true)}
            aria-label={isAdmin ? 'Gestionar equipo, roles y rangos' : 'Ver equipo directivo'}
            title={isAdmin ? 'Equipo, Roles y Rangos' : 'Equipo Directivo'}
            className="relative inline-flex items-center justify-center gap-1.5 h-9 md:h-10 px-3 rounded-full bg-surface-container text-soft-lilac border border-outline-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[19px] md:text-[20px]" aria-hidden="true">
              {isAdmin ? 'manage_accounts' : 'groups'}
            </span>
            <span className="hidden lg:inline font-label text-[12px] font-medium">
              {isAdmin ? 'Equipo y Roles' : 'Equipo'}
            </span>
            {isAdmin && pendingAccountsCount > 0 && (
              <span className="ml-0.5 font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-secondary text-on-secondary font-medium tabular-nums">
                {pendingAccountsCount}
              </span>
            )}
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

          {/* Mi Perfil Trigger (Avatar + Label) */}
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            title={`Mi Perfil · ${myProfile.displayName} (${myProfile.roleName})`}
            aria-label="Abrir Mi Perfil"
            className="inline-flex items-center gap-2 pl-1 pr-1 sm:pr-3 py-1 rounded-full bg-surface-container/80 border border-outline-variant hover:border-sage-green transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-green"
          >
            <Avatar
              name={myProfile.displayName}
              photoURL={myProfile.photoURL}
              sizeClass="w-8 h-8 md:w-9 md:h-9"
              borderClass="border-2 border-soft-lilac"
            />
            <span className="hidden sm:inline font-label text-[12px] font-medium text-on-surface whitespace-nowrap">
              Mi Perfil
            </span>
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
                      : 'bg-surface-container/90 text-soft-lilac border-outline-variant'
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
                <PebbleCard
                  key={task.id}
                  task={task}
                  membersById={membersById}
                  onOpen={setActiveTaskId}
                />
              ))}
          </div>

          {tasks.filter((t) => t.column === mobileActiveCol && filterTask(t)).length === 0 && (
            <div className="rounded-[24px] bg-surface-container/75 border border-outline-variant p-6 text-center text-[13px] text-soft-lilac">
              No hay tarjetas visibles en esta columna.
            </div>
          )}

          {isAdmin && (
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
          )}
        </main>

        {/* Bottom Action Bar (Floating Pill Dock) */}
        <div className="fixed bottom-4 inset-x-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
          {isAdmin ? (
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
          ) : (
            <div />
          )}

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
                className={`rounded-[24px] bg-surface-container/88 backdrop-blur-[2px] border p-4 flex flex-col gap-4 transition-colors duration-150 ${
                  isDropTarget
                    ? 'border-sage-green bg-surface-container-high/90'
                    : 'border-outline-variant'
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
                      membersById={membersById}
                      onOpen={setActiveTaskId}
                      onDragStart={handleDragStart}
                    />
                  ))}

                  {colTasks.length === 0 && (
                    <div className="rounded-[18px] border border-dashed border-outline-variant px-4 py-6 text-center text-[12px] text-soft-lilac/80">
                      {normalizedQuery
                        ? 'Sin coincidencias en esta columna.'
                        : 'Arrastra una tarjeta aquí.'}
                    </div>
                  )}
                </div>

                {/* "+ Add another card" Footer Link (Admins) */}
                {isAdmin && (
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
                )}
              </section>
            );
          })}
        </div>
      </main>

      {/* Desktop Floating Sage-Green Global Chat Button */}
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

      {/* Real-Time Offline Status Indicator */}
      <OfflineBanner />

      {/* LEVEL 1: Real-Time Global Chat Slide-Over Drawer */}
      <GlobalChatDrawer
        open={globalChatOpen}
        messages={globalMessages}
        pinnedAnnouncement={pinnedAnnouncement}
        currentMember={myProfile}
        isAdmin={isAdmin}
        membersById={membersById}
        activeMemberCount={Math.max(1, activeMembersCount)}
        onClose={() => setGlobalChatOpen(false)}
        onSendMessage={async (payload) => {
          await sendGlobalChatMessage({
            author: myProfile,
            ...payload,
          });
        }}
        onUpdatePinned={async (text) => {
          await updatePinnedAnnouncement(text, myProfile.uid);
        }}
        onOpenLightbox={(src, alt) => setLightbox({ src, alt })}
      />

      {/* LEVEL 2: Real-Time Task Detail Modal */}
      <TaskDetailModal
        task={activeTask}
        currentMember={myProfile}
        isAdmin={isAdmin}
        members={members.filter((m) => m.status === 'active')}
        membersById={membersById}
        onClose={() => setActiveTaskId(null)}
        onAdvanceStage={async (task, nextCol) => {
          await updateTaskStage(task, nextCol);
        }}
        onToggleMilestone={async (task, milestoneId) => {
          const updated = task.milestones.map((m) =>
            m.id === milestoneId ? { ...m, done: !m.done } : m
          );
          await updateTaskMilestones(task.id, updated);
        }}
        onAddMilestone={async (task, label) => {
          const updated = [
            ...task.milestones,
            { id: `m_${Date.now().toString(36)}`, label, done: false },
          ];
          await updateTaskMilestones(task.id, updated);
        }}
        onUpdateAssignees={async (taskId, assignees) => {
          await updateTaskAssignees(taskId, assignees);
        }}
        onUpdateCoverImage={async (taskId, img) => {
          await updateTaskCoverImage(taskId, img);
        }}
        onDeleteTask={async (taskId) => {
          await deleteTaskInFirestore(taskId);
        }}
        onSendMessage={async (payload) => {
          await sendTaskThreadMessage({
            taskId: payload.taskId,
            author: myProfile,
            text: payload.text,
            imageUrl: payload.imageUrl,
            imageAlt: payload.imageAlt,
            attachment: payload.attachment,
          });
        }}
        onOpenLightbox={(src, alt) => setLightbox({ src, alt })}
      />

      {/* Create New Card Modal (Admins) */}
      <NewTaskModal
        open={newTaskModalState.open}
        defaultColumn={newTaskModalState.defaultColumn}
        currentUserId={myProfile.uid}
        members={members.filter((m) => m.status === 'active')}
        roles={roles}
        onClose={() => setNewTaskModalState((prev) => ({ ...prev, open: false }))}
        onCreate={async (payload) => {
          await createTaskInFirestore({
            ...payload,
            createdBy: myProfile.uid,
          });
          setMobileActiveCol(payload.column);
        }}
      />

      {/* Admin Team, Custom Roles & Ranks Modal */}
      <AdminTeamRolesModal
        open={teamRolesOpen}
        isAdmin={isAdmin}
        currentUserId={myProfile.uid}
        members={members}
        memberEmails={memberEmails}
        roles={roles}
        invitations={invitations}
        onClose={() => setTeamRolesOpen(false)}
        onAssignMember={async (payload) => {
          await assignMemberRoleAndRank({
            ...payload,
            grantedBy: myProfile.uid,
          });
        }}
        onUpdateMemberPhoto={async (memberId, photoURL) => {
          await updateMemberPhotoAsAdmin(memberId, photoURL);
        }}
        onInviteMember={async (payload) => {
          await inviteOrPreassignMember({
            ...payload,
            createdBy: myProfile.uid,
          });
        }}
        onDeleteInvitation={async (email, removeAdminEmail) => {
          await deleteInvitation(email, removeAdminEmail);
        }}
        onCreateRole={async (payload) => {
          await createCustomRole({
            ...payload,
            createdBy: myProfile.uid,
          });
        }}
        onDeleteRole={async (roleId) => {
          await deleteCustomRole(roleId);
        }}
      />

      {/* Mi Perfil & Personal Preferences Modal */}
      <ProfileModal
        open={profileOpen}
        profile={myProfile}
        email={user.email ?? ''}
        onClose={() => setProfileOpen(false)}
        onSave={async (payload) => {
          await updateOwnProfilePreferences(myProfile.uid, payload);
        }}
        onSignOut={handleSignOut}
      />

      {/* Help Modal */}
      <HelpModal open={helpOpen} isAdmin={isAdmin} onClose={() => setHelpOpen(false)} />

      {/* Full-Screen Real-Time Image Lightbox */}
      <ImageLightbox
        src={lightbox.src}
        alt={lightbox.alt}
        onClose={() => setLightbox({ src: null })}
      />
    </div>
  );
}
