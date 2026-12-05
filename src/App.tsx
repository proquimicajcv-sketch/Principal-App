import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { AdminTeamRolesModal } from './components/AdminTeamRolesModal';
import { AgendaSidebar } from './components/AgendaSidebar';
import { AuthGateScreen } from './components/AuthGateScreen';
import { Avatar } from './components/Avatar';
import { ChatUnreadPopup } from './components/ChatUnreadPopup';
import { DirectorPinModal } from './components/DirectorPinModal';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { GlobalChatDrawer } from './components/GlobalChatDrawer';
import { ImageLightbox } from './components/ImageLightbox';
import { HelpModal } from './components/InfoModals';
import { LavenderBackdrop } from './components/LavenderBackdrop';
import { MedalsModal } from './components/MedalsModal';
import { NewTaskModal } from './components/NewTaskModal';
import { PebbleCard } from './components/PebbleCard';
import { ProfileModal } from './components/ProfileModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { TaskDetailModal } from './components/TaskDetailModal';
import {
  CHAT_EMBLEM_URL,
  COLUMNS,
  DHYLANA_PROVISIONAL_AVATAR_URL,
  GENERAL_COORDINATOR_EMAIL,
  GENERAL_COORDINATOR_NAME,
  INITIAL_PINNED_ANNOUNCEMENT,
  INSTITUTIONAL_DOMAIN,
} from './data/initialData';
import {
  addManualMemberInFirestore,
  assignMemberRoleAndRank,
  clearAllTasksAndAwardsInFirestore,
  clearGlobalChatInFirestore,
  clearTaskThreadInFirestore,
  createCustomMedalInFirestore,
  createCustomRole,
  createTaskInFirestore,
  deleteCustomRole,
  deleteGlobalChatMessageInFirestore,
  deleteInvitation,
  deleteTaskInFirestore,
  deleteTaskThreadMessageInFirestore,
  editGlobalChatMessageInFirestore,
  editTaskThreadMessageInFirestore,
  ensureUserRegistered,
  grantMedalAwardInFirestore,
  sendGlobalChatMessage,
  sendTaskThreadMessage,
  updateDirectorPinInFirestore,
  updateMemberPhotoAsAdmin,
  updateOwnProfilePreferences,
  updatePinnedAnnouncement,
  updateTaskAgendaInFirestore,
  updateTaskAssignees,
  updateTaskAttachmentsInFirestore,
  updateTaskCoverImage,
  updateTaskMilestones,
  updateTaskStage,
} from './lib/boardService';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  clearCachedCalendarSession,
  db,
  getCachedCalendarEmail,
  getCachedCalendarToken,
  googleProvider,
  isAllowedInstitutionalEmail,
  normalizeInstitutionalEmail,
  WORKSPACE_ID,
} from './lib/firebase';
import {
  getBrowserNotificationPermission,
  installAudioUnlockListeners,
  loadChatSoundEnabled,
  playChatNotificationChime,
  requestBrowserNotificationPermission,
  saveChatSoundEnabled,
  showBrowserChatNotification,
  triggerChatVibration,
} from './lib/chatNotifications';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import {
  connectGoogleCalendar,
  createGoogleCalendarEvent,
  fetchGoogleCalendarMonthEvents,
} from './lib/googleCalendar';
import {
  DEFAULT_DIRECTOR_PIN,
  loadLocalWorkspace,
  saveLocalWorkspace,
  subscribeLocalWorkspaceSync,
  type LocalWorkspaceState,
} from './lib/localWorkspace';
import { applyThemePreset } from './lib/themes';
import type {
  BubbleColor,
  CalendarEventItem,
  ColumnId,
  FloralIntensity,
  GlobalMessageItem,
  InvitationItem,
  MedalAwardItem,
  MedalCatalogItem,
  MemberProfile,
  RoleColor,
  RoleItem,
  SharedFileRef,
  TaskAttachment,
  TaskItem,
  ThemePresetId,
} from './types/board';

// Enforce pre-registered institutional email access gate on entry
const REQUIRE_LOGIN_GATE = true;
const ACTIVE_SESSION_EMAIL_KEY = 'secundaria_active_session_email_v1';
const ONBOARDED_EMAILS_KEY = 'secundaria_onboarded_emails_v1';

function loadSavedSessionEmail(): string | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_EMAIL_KEY);
    if (!raw) return null;
    const clean = raw.trim().toLowerCase();
    // Invalidate legacy email so Director logs in cleanly with dcespedes@sps.ed.cr + access code
    if (clean === 'dhylana.cespedes@sps.ed.cr') {
      localStorage.removeItem(ACTIVE_SESSION_EMAIL_KEY);
      return null;
    }
    return clean;
  } catch {
    return null;
  }
}

function loadOnboardedEmails(): string[] {
  try {
    const raw = localStorage.getItem(ONBOARDED_EMAILS_KEY);
    if (!raw) return [GENERAL_COORDINATOR_EMAIL];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const clean = parsed.map((v) => String(v).trim().toLowerCase()).filter(Boolean);
      return clean.includes(GENERAL_COORDINATOR_EMAIL)
        ? clean
        : [GENERAL_COORDINATOR_EMAIL, ...clean];
    }
    return [GENERAL_COORDINATOR_EMAIL];
  } catch {
    return [GENERAL_COORDINATOR_EMAIL];
  }
}

function buildHandle(name: string): string {
  const first = name
    .replace(/^(Lic\.?|Prof\.?|Dra?\.?|MSc\.?)\s+/i, '')
    .trim()
    .split(/\s+/)[0];
  const clean = (first || 'Usuario').replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ0-9]/g, '').slice(0, 20);
  return `@${clean || 'Usuario'}`;
}

export default function App() {
  // Firebase Auth & Pre-Registered Email Session State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [bootstrapping, setBootstrapping] = useState(false);
  const [fbIsAdmin, setFbIsAdmin] = useState(false);
  const [fbMyProfile, setFbMyProfile] = useState<MemberProfile | null>(null);
  const [localSessionEmail, setLocalSessionEmail] = useState<string | null>(() =>
    loadSavedSessionEmail()
  );
  const [onboardedEmails, setOnboardedEmails] = useState<string[]>(() => loadOnboardedEmails());

  // Persistent Workspace State (localStorage + BroadcastChannel real-time sync)
  const [localState, setLocalState] = useState<LocalWorkspaceState>(() => loadLocalWorkspace());

  // Firestore Live State (active when signed into Google @sps.ed.cr)
  const [fbPinnedAnnouncement, setFbPinnedAnnouncement] = useState(INITIAL_PINNED_ANNOUNCEMENT);
  const [fbDirectorPin, setFbDirectorPin] = useState(DEFAULT_DIRECTOR_PIN);
  const [fbRoles, setFbRoles] = useState<RoleItem[]>([]);
  const [fbMembers, setFbMembers] = useState<MemberProfile[]>([]);
  const [fbMemberEmails, setFbMemberEmails] = useState<Record<string, string>>({});
  const [fbInvitations, setFbInvitations] = useState<InvitationItem[]>([]);
  const [fbTasks, setFbTasks] = useState<TaskItem[]>([]);
  const [fbGlobalMessages, setFbGlobalMessages] = useState<GlobalMessageItem[]>([]);
  const [fbCustomMedals, setFbCustomMedals] = useState<MedalCatalogItem[]>([]);
  const [fbAwards, setFbAwards] = useState<MedalAwardItem[]>([]);

  // Agenda Mensual & Google Calendar Live State (in-memory OAuth token only)
  const [selectedDate, setSelectedDate] = useState('2026-12-04');
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // December (0-indexed)
  const [agendaMobileOpen, setAgendaMobileOpen] = useState(false);
  const [agendaDesktopOpen, setAgendaDesktopOpen] = useState(true);
  const [googleEvents, setGoogleEvents] = useState<CalendarEventItem[]>([]);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [googleSyncing, setGoogleSyncing] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [pendingGoogleExport, setPendingGoogleExport] = useState<{
    title: string;
    date: string;
    startTime: string;
    description: string;
  } | null>(null);
  const [exportingGoogle, setExportingGoogle] = useState(false);

  // Director Thread Moderation PIN State (Temporary default: 1111)
  const [directorUnlocked, setDirectorUnlocked] = useState(false);
  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    actionDescription: string;
    onSuccess: (() => void) | null;
  }>({ open: false, actionDescription: '', onSuccess: null });

  // UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMobileCol, setActiveMobileCol] = useState<ColumnId>('pendientes');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [teamRolesOpen, setTeamRolesOpen] = useState(false);
  const [medalsOpen, setMedalsOpen] = useState(false);
  const [medalsInitialRecipient, setMedalsInitialRecipient] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [previewDocument, setPreviewDocument] = useState<SharedFileRef | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnId | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Real-time Chat Notification & Persistent Unread Alert State
  const [chatSoundEnabled, setChatSoundEnabled] = useState<boolean>(() => loadChatSoundEnabled());
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [lastReadChatMs, setLastReadChatMs] = useState<number>(0);
  const lastAlertedMsgIdRef = useRef<string | null>(null);
  const chatReadReadyRef = useRef<boolean>(false);

  // Unlock Web Audio API on first user gesture so live incoming chat chimes always play reliably
  useEffect(() => {
    return installAudioUnlockListeners();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // Cross-tab real-time sync for Direct Edit Mode
  useEffect(() => {
    return subscribeLocalWorkspaceSync((next) => {
      setLocalState(next);
    });
  }, []);

  const updateLocal = useCallback(
    (updater: (prev: LocalWorkspaceState) => LocalWorkspaceState) => {
      setLocalState((prev) => {
        const next = updater(prev);
        saveLocalWorkspace(next);
        return next;
      });
    },
    []
  );

  // Firebase Auth listener (passive when REQUIRE_LOGIN_GATE is false)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError('');

      if (!nextUser) {
        clearCachedCalendarSession();
        setGoogleConnected(false);
        setGoogleEmail(null);
        setGoogleEvents([]);
        setDirectorUnlocked(false);
        setFbIsAdmin(false);
        setFbMyProfile(null);
        setFbRoles([]);
        setFbMembers([]);
        setFbMemberEmails({});
        setFbInvitations([]);
        setFbTasks([]);
        setFbGlobalMessages([]);
        setFbCustomMedals([]);
        setFbAwards([]);
        setBootstrapping(false);
        setAuthReady(true);
        return;
      }

      // Enforce institutional @sps.ed.cr Google domain for Firestore workspace access
      const email = (nextUser.email || '').trim().toLowerCase();
      if (!isAllowedInstitutionalEmail(email)) {
        // Allow personal Google account solely for Google Calendar OAuth sync without logging out the institutional session
        if (getCachedCalendarToken()) {
          setFbIsAdmin(false);
          setFbMyProfile(null);
          setBootstrapping(false);
          setAuthReady(true);
          return;
        }
        setAuthError(
          `Solo se permiten cuentas institucionales terminadas en ${INSTITUTIONAL_DOMAIN}.`
        );
        showToast(`Usa una cuenta institucional terminada en ${INSTITUTIONAL_DOMAIN}.`);
        await signOut(auth);
        setBootstrapping(false);
        setAuthReady(true);
        return;
      }

      setBootstrapping(true);
      try {
        const res = await ensureUserRegistered(nextUser);
        setFbIsAdmin(res.isAdmin);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'No se pudo inicializar tu cuenta en el tablero.'
        );
      } finally {
        setBootstrapping(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [showToast]);

  const uid = user && isAllowedInstitutionalEmail(user.email || '') ? user.uid : null;

  // Listener 1: Current user's Firestore profile
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `members/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'members', uid),
      (snap) => {
        if (!snap.exists()) {
          setFbMyProfile(null);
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
          status: (d.status === 'active' ? 'active' : 'pending') as MemberProfile['status'],
          themePreset: (d.themePreset as ThemePresetId) || 'lavanda',
          floralIntensity: (d.floralIntensity as FloralIntensity) || 'medium',
          bubbleColor: (d.bubbleColor as BubbleColor) || 'sage',
        };
        setFbMyProfile(profile);
        if (profile.isAdmin) setFbIsAdmin(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsubscribe;
  }, [authReady, uid, user?.displayName]);

  // Are we actively connected to live Firebase Firestore as an approved user?
  const isFirebaseConnected = Boolean(
    authReady && uid && !bootstrapping && (fbIsAdmin || fbMyProfile?.status === 'active')
  );

  // One-time clean-slate reset for existing Firestore tasks & granted awards (requested by user)
  useEffect(() => {
    if (!isFirebaseConnected || !fbIsAdmin) return;
    const fbMarker = 'secundaria_fb_clean_slate_tasks_awards_v1';
    if (localStorage.getItem(fbMarker) === 'done') return;
    localStorage.setItem(fbMarker, 'done');
    void clearAllTasksAndAwardsInFirestore();
  }, [isFirebaseConnected, fbIsAdmin]);

  // Listener 2: Board Config
  useEffect(() => {
    if (!isFirebaseConnected) return;
    return onSnapshot(
      doc(db, 'config', 'board'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          if (typeof d.pinnedAnnouncement === 'string') {
            setFbPinnedAnnouncement(d.pinnedAnnouncement);
          }
          if (typeof d.directorPin === 'string' && d.directorPin.trim().length >= 4) {
            setFbDirectorPin(d.directorPin.trim());
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'config/board')
    );
  }, [isFirebaseConnected]);

  // Listener 3: Custom Roles
  useEffect(() => {
    if (!isFirebaseConnected) return;
    const q = query(collection(db, 'roles'), where('workspaceId', '==', WORKSPACE_ID), limit(50));
    return onSnapshot(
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
        setFbRoles(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'roles')
    );
  }, [isFirebaseConnected]);

  // Listener 4: Team Members Directory
  useEffect(() => {
    if (!isFirebaseConnected) return;
    const q = query(
      collection(db, 'members'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: MemberProfile[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            let photoURL = String(d.photoURL || '');
            if (docSnap.id === 'lic_dhylana_cespedes' && (!photoURL || photoURL.includes('avatar_dhylana_'))) {
              photoURL = DHYLANA_PROVISIONAL_AVATAR_URL;
            }
            return {
              id: docSnap.id,
              workspaceId: String(d.workspaceId || WORKSPACE_ID),
              uid: String(d.uid || docSnap.id),
              displayName: String(d.displayName || 'Integrante'),
              photoURL,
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
        setFbMembers(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'members')
    );
  }, [isFirebaseConnected]);

  // Listener 5: Admin-only Member Private Emails & Invitations
  useEffect(() => {
    if (!isFirebaseConnected || !fbIsAdmin) {
      setFbMemberEmails({});
      setFbInvitations([]);
      return;
    }

    const unsubPrivate = onSnapshot(
      query(collection(db, 'memberPrivate'), where('workspaceId', '==', WORKSPACE_ID), limit(100)),
      (snap) => {
        const map: Record<string, string> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.email === 'string') map[docSnap.id] = d.email;
        });
        setFbMemberEmails(map);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'memberPrivate')
    );

    const unsubInvites = onSnapshot(
      query(collection(db, 'invitations'), where('workspaceId', '==', WORKSPACE_ID), limit(100)),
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
        setFbInvitations(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'invitations')
    );

    return () => {
      unsubPrivate();
      unsubInvites();
    };
  }, [isFirebaseConnected, fbIsAdmin]);

  // Listener 6: Live Kanban Tasks
  useEffect(() => {
    if (!isFirebaseConnected) return;
    return onSnapshot(
      query(collection(db, 'tasks'), where('workspaceId', '==', WORKSPACE_ID), limit(120)),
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
            dueDate: typeof d.dueDate === 'string' ? d.dueDate : undefined,
            dueTime: typeof d.dueTime === 'string' ? d.dueTime : undefined,
          };
        });
        setFbTasks(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'tasks')
    );
  }, [isFirebaseConnected]);

  // Listener 7: Live Global Coordination Chat (client-side sorted to avoid composite index requirements)
  useEffect(() => {
    if (!isFirebaseConnected) return;
    return onSnapshot(
      query(collection(db, 'globalMessages'), where('workspaceId', '==', WORKSPACE_ID), limit(120)),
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
              fileAttachment:
                d.fileAttachment && typeof d.fileAttachment === 'object'
                  ? {
                      fileId: String(d.fileAttachment.fileId || ''),
                      name: String(d.fileAttachment.name || 'Documento'),
                      mimeType: String(d.fileAttachment.mimeType || 'application/octet-stream'),
                      sizeBytes: Number(d.fileAttachment.sizeBytes || 0),
                      sizeLabel: String(d.fileAttachment.sizeLabel || ''),
                    }
                  : undefined,
              audioUrl: d.audioUrl ? String(d.audioUrl) : undefined,
              audioDurationSec:
                typeof d.audioDurationSec === 'number' ? d.audioDurationSec : undefined,
              medalId: d.medalId ? String(d.medalId) : undefined,
              medalName: d.medalName ? String(d.medalName) : undefined,
              medalKind:
                d.medalKind === 'ai_medal' || d.medalKind === 'icon' ? d.medalKind : undefined,
              medalImageUrl: d.medalImageUrl ? String(d.medalImageUrl) : undefined,
              medalIcon: d.medalIcon ? String(d.medalIcon) : undefined,
              medalAccent: d.medalAccent ? String(d.medalAccent) : undefined,
              medalRecipientName: d.medalRecipientName ? String(d.medalRecipientName) : undefined,
              type: (d.type === 'sage' ? 'sage' : 'lilac') as 'sage' | 'lilac',
              createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
              edited: Boolean(d.edited),
              pending: docSnap.metadata.hasPendingWrites,
              isSystemNotice: Boolean(d.isSystemNotice),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setFbGlobalMessages(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'globalMessages')
    );
  }, [isFirebaseConnected]);

  // Listener 8: Custom Medals & Awards
  useEffect(() => {
    if (!isFirebaseConnected) return;
    const unsubMedals = onSnapshot(
      query(collection(db, 'medals'), where('workspaceId', '==', WORKSPACE_ID), limit(50)),
      (snap) => {
        const list: MedalCatalogItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            workspaceId: String(d.workspaceId || WORKSPACE_ID),
            name: String(d.name || 'Medalla'),
            subtitle: String(d.subtitle || ''),
            kind: d.kind === 'icon' ? 'icon' : 'ai_medal',
            imageUrl: String(d.imageUrl || ''),
            isCustom: true,
            createdBy: String(d.createdBy || ''),
          };
        });
        setFbCustomMedals(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'medals')
    );

    const unsubAwards = onSnapshot(
      query(collection(db, 'awards'), where('workspaceId', '==', WORKSPACE_ID), limit(120)),
      (snap) => {
        const list: MedalAwardItem[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const ts = d.createdAt as Timestamp | null | undefined;
            return {
              id: docSnap.id,
              workspaceId: String(d.workspaceId || WORKSPACE_ID),
              recipientId: String(d.recipientId || ''),
              recipientName: String(d.recipientName || ''),
              medalId: String(d.medalId || ''),
              medalName: String(d.medalName || ''),
              medalKind: (d.medalKind === 'icon' ? 'icon' : 'ai_medal') as 'ai_medal' | 'icon',
              medalImageUrl: String(d.medalImageUrl || ''),
              medalIcon: String(d.medalIcon || ''),
              medalAccent: String(d.medalAccent || '#E8B84B'),
              reason: String(d.reason || ''),
              awardedById: String(d.awardedById || ''),
              awardedByName: String(d.awardedByName || GENERAL_COORDINATOR_NAME),
              createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setFbAwards(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'awards')
    );

    return () => {
      unsubMedals();
      unsubAwards();
    };
  }, [isFirebaseConnected]);

  // Unified data selectors (Firestore when signed in, Local Direct Edit Mode otherwise)
  const pinnedAnnouncement = isFirebaseConnected
    ? fbPinnedAnnouncement
    : localState.pinnedAnnouncement;
  const directorPin = isFirebaseConnected ? fbDirectorPin : localState.directorPin || DEFAULT_DIRECTOR_PIN;
  const roles = isFirebaseConnected ? fbRoles : localState.roles;
  const members = isFirebaseConnected ? fbMembers : localState.members;
  const memberEmails = isFirebaseConnected ? fbMemberEmails : localState.memberEmails;
  const invitations = isFirebaseConnected ? fbInvitations : localState.invitations;
  const tasks = isFirebaseConnected ? fbTasks : localState.tasks;
  const globalMessages = isFirebaseConnected ? fbGlobalMessages : localState.globalMessages;
  const customMedals = isFirebaseConnected ? fbCustomMedals : localState.customMedals;
  const awards = isFirebaseConnected ? fbAwards : localState.awards;
  // Resolve active pre-registered member for local institutional email session
  const localSessionMember = useMemo(() => {
    if (!localSessionEmail) return null;
    const normalized = localSessionEmail.trim().toLowerCase();
    return (
      localState.members.find((m) => {
        const em = (m.email || localState.memberEmails[m.uid] || localState.memberEmails[m.id] || '')
          .trim()
          .toLowerCase();
        return em === normalized;
      }) || null
    );
  }, [localSessionEmail, localState.members, localState.memberEmails]);

  // Active member profile (Signed-in Firebase Google user OR pre-registered local institutional email session)
  const activeProfile: MemberProfile = useMemo(() => {
    if (isFirebaseConnected && fbMyProfile) return fbMyProfile;
    if (localSessionMember) return localSessionMember;
    const localDhylana =
      localState.members.find((m) => m.id === 'lic_dhylana_cespedes') || localState.members[0];
    if (localDhylana) return localDhylana;
    return {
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
    };
  }, [isFirebaseConnected, fbMyProfile, localSessionMember, localState.members]);

  const activeSessionEmail = useMemo(() => {
    if (isFirebaseConnected && user?.email) {
      return user.email.trim().toLowerCase();
    }
    if (localSessionEmail) return localSessionEmail.trim().toLowerCase();
    return (
      activeProfile.email ||
      memberEmails[activeProfile.uid] ||
      memberEmails[activeProfile.id] ||
      GENERAL_COORDINATOR_EMAIL
    )
      .trim()
      .toLowerCase();
  }, [isFirebaseConnected, user?.email, localSessionEmail, activeProfile, memberEmails]);

  const isAdmin = isFirebaseConnected ? fbIsAdmin : Boolean(activeProfile.isAdmin);

  // Strictly ONLY the Director (Lic. Dhylana Céspedes) can edit or delete threads ("Hilos") and Agenda items
  const isDirector = useMemo(() => {
    return (
      activeProfile.id === 'lic_dhylana_cespedes' ||
      activeProfile.roleId === 'directora_secundaria' ||
      activeSessionEmail === GENERAL_COORDINATOR_EMAIL
    );
  }, [activeProfile.id, activeProfile.roleId, activeSessionEmail]);

  // Apply personal theme preset dynamically
  useEffect(() => {
    applyThemePreset(activeProfile.themePreset);
  }, [activeProfile.themePreset]);

  const membersById = useMemo(() => {
    const map: Record<string, MemberProfile> = {};
    members.forEach((m) => {
      map[m.uid] = m;
      map[m.id] = m;
    });
    map[activeProfile.uid] = activeProfile;
    return map;
  }, [members, activeProfile]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [tasks, searchQuery]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  const generalCoordinator = useMemo(
    () =>
      members.find((m) => m.id === 'lic_dhylana_cespedes') ||
      members.find((m) => m.roleId === 'directora_secundaria') ||
      activeProfile,
    [members, activeProfile]
  );

  const pendingMembersCount = useMemo(
    () => members.filter((m) => m.status === 'pending').length,
    [members]
  );

  const myAwards = useMemo(
    () => awards.filter((a) => a.recipientId === activeProfile.uid),
    [awards, activeProfile.uid]
  );

  // ====================
  // Real-Time Unread Chat Tracking, Sound, Vibration & Persistent Alert
  // ====================
  const chatLastReadStorageKey = `secundaria_chat_last_read_v1_${activeProfile.uid}`;

  // Load saved last-read timestamp for the active user
  useEffect(() => {
    chatReadReadyRef.current = false;
    lastAlertedMsgIdRef.current = null;
    try {
      const saved = localStorage.getItem(chatLastReadStorageKey);
      if (saved !== null) {
        const parsed = Number(saved);
        setLastReadChatMs(Number.isFinite(parsed) ? parsed : 0);
      } else {
        // Ignore only the initial seeded welcome note on first boot; any real teammate message stays unread!
        const welcomeMs = globalMessages
          .filter((m) => m.id === 'gm_welcome')
          .reduce((max, m) => Math.max(max, m.createdAtMs || 0), 0);
        setLastReadChatMs(welcomeMs);
      }
    } catch {
      setLastReadChatMs(0);
    }
    chatReadReadyRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatLastReadStorageKey]);

  const markGlobalChatAsRead = useCallback(() => {
    const latestMs = globalMessages.reduce((max, m) => Math.max(max, m.createdAtMs || 0), 0);
    const nextReadMs = Math.max(Date.now(), latestMs);
    setLastReadChatMs(nextReadMs);
    try {
      localStorage.setItem(chatLastReadStorageKey, String(nextReadMs));
    } catch {
      // Ignore storage error
    }
  }, [globalMessages, chatLastReadStorageKey]);

  // Mark messages as read automatically while the Chat Drawer is open and visible
  useEffect(() => {
    if (!chatOpen) return;
    const syncIfVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        markGlobalChatAsRead();
      }
    };
    syncIfVisible();
    document.addEventListener('visibilitychange', syncIfVisible);
    window.addEventListener('focus', syncIfVisible);
    return () => {
      document.removeEventListener('visibilitychange', syncIfVisible);
      window.removeEventListener('focus', syncIfVisible);
    };
  }, [chatOpen, globalMessages.length, markGlobalChatAsRead]);

  // All unread messages from teammates (never counting one's own messages)
  const unreadGlobalMessages = useMemo(() => {
    return globalMessages.filter(
      (m) =>
        m.id !== 'gm_welcome' &&
        m.authorId !== activeProfile.uid &&
        (m.createdAtMs || 0) > lastReadChatMs
    );
  }, [globalMessages, activeProfile.uid, lastReadChatMs]);

  const unreadChatCount = chatOpen ? 0 : unreadGlobalMessages.length;

  const isLoggedInWorkspace = isFirebaseConnected || Boolean(localSessionMember);

  // Trigger sound, vibration, and OS notification whenever a genuinely new unread message arrives
  useEffect(() => {
    if (!isLoggedInWorkspace || !chatReadReadyRef.current) return;
    if (unreadGlobalMessages.length === 0) return;

    const latest = unreadGlobalMessages[unreadGlobalMessages.length - 1];
    if (!latest || latest.id === lastAlertedMsgIdRef.current) return;

    const isHidden =
      typeof document !== 'undefined' && document.visibilityState !== 'visible';
    if (chatOpen && !isHidden && !latest.isSystemNotice) return;

    lastAlertedMsgIdRef.current = latest.id;

    if (latest.isSystemNotice && chatOpen && !isHidden) {
      showToast(latest.text || 'La Directora ha borrado el historial del chat.');
    }

    if (chatSoundEnabled) {
      playChatNotificationChime();
      triggerChatVibration();
    }

    if (browserNotifPermission === 'granted') {
      const preview =
        latest.text?.trim() ||
        (latest.fileAttachment
          ? `Envió el documento: ${latest.fileAttachment.name}`
          : latest.audioUrl
            ? 'Envió una nota de voz en el chat.'
            : latest.medalName
              ? `Envió reconocimiento: ${latest.medalName}`
              : latest.imageUrl
                ? 'Compartió una imagen en el chat.'
                : 'Nuevo mensaje en el Canal de Coordinación.');
      showBrowserChatNotification({
        senderName: latest.isSystemNotice
          ? 'Aviso de Dirección · Chat borrado'
          : latest.authorName,
        body: preview,
        onClick: () => setChatOpen(true),
      });
    }
  }, [
    isLoggedInWorkspace,
    unreadGlobalMessages,
    chatOpen,
    chatSoundEnabled,
    browserNotifPermission,
    showToast,
  ]);

  // Keep browser tab title showing unread chat count until read
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isLoggedInWorkspace && unreadChatCount > 0) {
      const latestUnread = unreadGlobalMessages[unreadGlobalMessages.length - 1];
      document.title = latestUnread?.isSystemNotice
        ? `(Aviso) Chat borrado · Dirección Secundaria`
        : `(${unreadChatCount}) Nuevo mensaje · Dirección Secundaria`;
    } else {
      document.title = 'Dirección Secundaria — Tablero de Coordinación Orgánica';
    }
  }, [isLoggedInWorkspace, unreadChatCount, unreadGlobalMessages]);

  const handleToggleChatSound = () => {
    setChatSoundEnabled((prev) => {
      const next = !prev;
      saveChatSoundEnabled(next);
      if (next) {
        playChatNotificationChime();
        triggerChatVibration();
        showToast('Alertas de sonido y vibración del chat activadas.');
      } else {
        showToast('Sonido del chat silenciado (el aviso en pantalla seguirá activo).');
      }
      return next;
    });
  };

  const handleRequestBrowserNotifications = async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserNotifPermission(result);
    if (result === 'granted') {
      showToast('Avisos del navegador activados para el Chat General.');
    } else if (result === 'denied') {
      showToast('El navegador bloqueó los avisos externos; el aviso en pantalla seguirá activo.');
    }
  };

  // ====================
  // Actions (Dual-mode: Firestore when signed in, instant persistent Local in Direct Edit Mode)
  // ====================
  const handleEmailSignIn = (rawInput: string, accessCode?: string) => {
    setAuthError('');
    const email = normalizeInstitutionalEmail(rawInput);
    if (!email) {
      setAuthError('Ingresa tu correo institucional para continuar.');
      return;
    }

    // Require Director's personal access code when signing in as Lic. Dhylana Céspedes
    if (email === GENERAL_COORDINATOR_EMAIL) {
      const provided = (accessCode || '').trim();
      if (!provided || provided !== directorPin) {
        setAuthError('Código de acceso incorrecto. Ingresa tu código personal de Dirección.');
        return;
      }
    }

    // 1. Check active pre-registered members added by Lic. Dhylana Céspedes
    const existingMember = localState.members.find((m) => {
      const mEmail = (m.email || localState.memberEmails[m.uid] || localState.memberEmails[m.id] || '')
        .trim()
        .toLowerCase();
      return mEmail === email;
    });

    if (existingMember) {
      try {
        localStorage.setItem(ACTIVE_SESSION_EMAIL_KEY, email);
      } catch {
        // Ignore storage write error
      }
      setLocalSessionEmail(email);
      setDirectorUnlocked(false);
      showToast(`Bienvenido(a), ${existingMember.displayName}.`);
      return;
    }

    // 2. Check pending invitations pre-registered by Dirección
    const existingInv = localState.invitations.find(
      (i) => i.email.trim().toLowerCase() === email
    );
    if (existingInv) {
      const newId = `mem_${Date.now().toString(36)}`;
      const createdMember: MemberProfile = {
        id: newId,
        workspaceId: WORKSPACE_ID,
        uid: newId,
        displayName: existingInv.displayName || email.split('@')[0],
        photoURL: '',
        roleId: existingInv.roleId,
        roleName: existingInv.roleName,
        rank: existingInv.rank,
        handle: buildHandle(existingInv.displayName || email.split('@')[0]),
        isAdmin: existingInv.isAdmin,
        status: 'active',
        themePreset: 'lavanda',
        floralIntensity: 'medium',
        bubbleColor: existingInv.isAdmin ? 'sage' : 'lilac',
        email,
      };
      updateLocal((prev) => ({
        ...prev,
        members: [...prev.members, createdMember],
        memberEmails: { ...prev.memberEmails, [newId]: email },
      }));
      try {
        localStorage.setItem(ACTIVE_SESSION_EMAIL_KEY, email);
      } catch {
        // Ignore storage write error
      }
      setLocalSessionEmail(email);
      setDirectorUnlocked(false);
      showToast(`Bienvenido(a), ${createdMember.displayName}.`);
      return;
    }

    // 3. Fallback for Co-Coordinator creator account so admin is never locked out
    if (email === BOOTSTRAP_ADMIN_EMAIL) {
      const creatorId = 'co_coordinacion_admin';
      const creatorMember: MemberProfile = {
        id: creatorId,
        workspaceId: WORKSPACE_ID,
        uid: creatorId,
        displayName: 'Co-Coordinación',
        photoURL: '',
        roleId: 'co_coordinador',
        roleName: 'Co-Coordinación',
        rank: 'Dirección y Administración',
        handle: '@CoCoord',
        isAdmin: true,
        status: 'active',
        themePreset: 'lavanda',
        floralIntensity: 'medium',
        bubbleColor: 'sage',
        email,
      };
      updateLocal((prev) => ({
        ...prev,
        members: [...prev.members, creatorMember],
        memberEmails: { ...prev.memberEmails, [creatorId]: email },
      }));
      try {
        localStorage.setItem(ACTIVE_SESSION_EMAIL_KEY, email);
      } catch {
        // Ignore storage write error
      }
      setLocalSessionEmail(email);
      setDirectorUnlocked(false);
      return;
    }

    setAuthError(
      `El correo "${email}" no está registrado en el equipo. Solicita a ${GENERAL_COORDINATOR_NAME} que te agregue previamente en Equipo y Roles.`
    );
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    handle: string;
    photoURL: string;
  }) => {
    const cleanName = payload.displayName.trim() || activeProfile.displayName;
    const cleanHandle = payload.handle.trim().startsWith('@')
      ? payload.handle.trim()
      : `@${payload.handle.trim() || buildHandle(cleanName).replace(/^@/, '')}`;

    if (isFirebaseConnected && user) {
      await updateOwnProfilePreferences(user.uid, {
        displayName: cleanName,
        handle: cleanHandle,
        photoURL: payload.photoURL,
        themePreset: activeProfile.themePreset,
        floralIntensity: activeProfile.floralIntensity,
        bubbleColor: activeProfile.bubbleColor,
      });
    } else {
      updateLocal((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.uid === activeProfile.uid
            ? {
                ...m,
                displayName: cleanName,
                handle: cleanHandle,
                photoURL: payload.photoURL,
              }
            : m
        ),
      }));
    }

    if (activeSessionEmail) {
      setOnboardedEmails((prev) => {
        const next = prev.includes(activeSessionEmail) ? prev : [...prev, activeSessionEmail];
        try {
          localStorage.setItem(ONBOARDED_EMAILS_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage write error
        }
        return next;
      });
    }
    showToast(`¡Bienvenido(a), ${cleanName}! Ya puedes interactuar con el equipo.`);
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión con Google.';
      setAuthError(msg);
      showToast(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    clearCachedCalendarSession();
    try {
      localStorage.removeItem(ACTIVE_SESSION_EMAIL_KEY);
    } catch {
      // Ignore storage write error
    }
    setLocalSessionEmail(null);
    setGoogleConnected(false);
    setGoogleEmail(null);
    setGoogleEvents([]);
    setDirectorUnlocked(false);
    setProfileOpen(false);
    setTeamRolesOpen(false);
    setChatOpen(false);
    setMedalsOpen(false);
    setSelectedTaskId(null);
    if (user) {
      await signOut(auth);
    }
    showToast('Sesión cerrada. Ingresa con tu correo institucional.');
  };

  // ====================
  // Google Calendar Sync & Agenda Actions
  // ====================
  const loadGoogleMonthEvents = useCallback(
    async (year: number, monthIndex: number, explicitToken?: string) => {
      const token = explicitToken || getCachedCalendarToken();
      if (!token) return;
      setGoogleSyncing(true);
      setGoogleError(null);
      try {
        const fetched = await fetchGoogleCalendarMonthEvents(year, monthIndex, token);
        setGoogleEvents(fetched);
        setGoogleConnected(true);
        setGoogleEmail(getCachedCalendarEmail());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'No se pudo sincronizar con Google Calendar.';
        setGoogleError(message);
        if (!getCachedCalendarToken()) {
          setGoogleConnected(false);
          setGoogleEmail(null);
        }
      } finally {
        setGoogleSyncing(false);
      }
    },
    []
  );

  const handleSyncGoogleCalendar = async () => {
    setGoogleSyncing(true);
    setGoogleError(null);
    try {
      let token = getCachedCalendarToken();
      if (!token) {
        const res = await connectGoogleCalendar();
        token = res.accessToken;
        setGoogleEmail(res.email);
      }
      await loadGoogleMonthEvents(calYear, calMonth, token);
      showToast('Google Calendar sincronizado correctamente.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la conexión con Google Calendar.';
      setGoogleError(msg);
      showToast(msg);
    } finally {
      setGoogleSyncing(false);
    }
  };

  const handleDisconnectGoogleCalendar = () => {
    clearCachedCalendarSession();
    setGoogleConnected(false);
    setGoogleEmail(null);
    setGoogleEvents([]);
    setGoogleError(null);
    showToast('Google Calendar desconectado.');
  };

  const handleChangeCalendarMonth = (nextYear: number, nextMonth: number) => {
    setCalYear(nextYear);
    setCalMonth(nextMonth);
    if (getCachedCalendarToken()) {
      void loadGoogleMonthEvents(nextYear, nextMonth);
    }
  };

  const handleAddLocalCalendarEvent = (payload: {
    title: string;
    date: string;
    startTime: string;
    description: string;
  }) => {
    const newEv: CalendarEventItem = {
      id: `ev_${Date.now().toString(36)}`,
      title: payload.title,
      date: payload.date,
      startTime: payload.startTime,
      description: payload.description,
      source: 'local',
    };
    updateLocal((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, newEv],
    }));
    showToast('Evento agregado a la Agenda del Día.');
  };

  const handleEditLocalCalendarEvent = (
    eventId: string,
    payload: { title: string; date: string; startTime: string; description: string }
  ) => {
    if (!isDirector) return;
    updateLocal((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              title: payload.title,
              date: payload.date,
              startTime: payload.startTime,
              description: payload.description,
            }
          : ev
      ),
    }));
    showToast('Evento de la Agenda actualizado.');
  };

  const handleDeleteLocalCalendarEvent = (eventId: string) => {
    if (!isDirector) return;
    updateLocal((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((ev) => ev.id !== eventId),
    }));
    showToast('Evento eliminado de la Agenda.');
  };

  const handleEditAgendaTask = async (
    taskId: string,
    payload: { title: string; dueDate: string; dueTime: string; description: string }
  ) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await updateTaskAgendaInFirestore(taskId, payload);
      showToast('Entrega actualizada en la Agenda.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              title: payload.title,
              dueDate: payload.dueDate,
              dueTime: payload.dueTime,
              description: payload.description,
            }
          : t
      ),
    }));
    showToast('Entrega actualizada en la Agenda.');
  };

  const handleRemoveTaskFromAgenda = async (taskId: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await updateTaskAgendaInFirestore(taskId, { dueDate: '', dueTime: '' });
      showToast('Elemento eliminado de la Agenda del Día.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, dueDate: undefined, dueTime: undefined } : t
      ),
    }));
    showToast('Elemento eliminado de la Agenda del Día.');
  };

  const handleConfirmGoogleExport = async () => {
    if (!pendingGoogleExport) return;
    setExportingGoogle(true);
    try {
      let token = getCachedCalendarToken();
      if (!token) {
        const res = await connectGoogleCalendar();
        token = res.accessToken;
        setGoogleConnected(true);
        setGoogleEmail(res.email);
      }
      const created = await createGoogleCalendarEvent(pendingGoogleExport, token);
      setGoogleEvents((prev) => [...prev, created]);
      setPendingGoogleExport(null);
      showToast('Evento creado en tu Google Calendar.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo exportar a Google Calendar.';
      setGoogleError(msg);
      showToast(msg);
    } finally {
      setExportingGoogle(false);
    }
  };

  // ====================
  // Director PIN & Thread Moderation Actions
  // ====================
  const handleRequestDirectorUnlock = useCallback(
    (actionDescription: string, onSuccess: () => void) => {
      if (!isDirector) {
        showToast('Solo la Directora (Lic. Dhylana Céspedes) puede editar o borrar hilos.');
        return;
      }
      setPinModalState({
        open: true,
        actionDescription,
        onSuccess,
      });
    },
    [isDirector, showToast]
  );

  const handleUpdateDirectorPin = async (newPin: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected && user) {
      await updateDirectorPinInFirestore(newPin, user.uid);
    } else {
      updateLocal((prev) => ({ ...prev, directorPin: newPin }));
    }
    setDirectorUnlocked(true);
    showToast('Código personal de Directora actualizado.');
  };

  const handleEditTaskMessage = async (taskId: string, messageId: string, newText: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await editTaskThreadMessageInFirestore(taskId, messageId, newText);
      showToast('Mensaje del hilo editado.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      taskMessages: {
        ...prev.taskMessages,
        [taskId]: (prev.taskMessages[taskId] || []).map((m) =>
          m.id === messageId ? { ...m, text: newText, edited: true } : m
        ),
      },
    }));
    showToast('Mensaje del hilo editado.');
  };

  const handleDeleteTaskMessage = async (taskId: string, messageId: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await deleteTaskThreadMessageInFirestore(taskId, messageId);
      showToast('Mensaje eliminado del hilo.');
      return;
    }
    updateLocal((prev) => {
      const nextList = (prev.taskMessages[taskId] || []).filter((m) => m.id !== messageId);
      return {
        ...prev,
        taskMessages: { ...prev.taskMessages, [taskId]: nextList },
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, commentCount: nextList.length } : t
        ),
      };
    });
    showToast('Mensaje eliminado del hilo.');
  };

  const handleClearTaskThread = async (taskId: string) => {
    if (!isDirector) return;
    const taskTitle = tasks.find((t) => t.id === taskId)?.title?.trim() || '';
    if (isFirebaseConnected) {
      await clearTaskThreadInFirestore(taskId, activeProfile, taskTitle);
      showToast('Hilo borrado. Se notificó automáticamente a todo el equipo.');
      return;
    }
    const now = Date.now();
    const threadNotice = {
      id: `tm_cleared_${now.toString(36)}`,
      workspaceId: WORKSPACE_ID,
      taskId,
      authorId: activeProfile.uid,
      authorName: activeProfile.displayName,
      authorRole: activeProfile.roleName,
      authorPhoto: activeProfile.photoURL,
      text: `La Directora (${activeProfile.displayName}) ha borrado el historial de este hilo.`,
      imageUrl: '',
      imageAlt: '',
      attachment: '',
      isSystemNotice: true,
      createdAtMs: now,
    };
    const globalNotice: GlobalMessageItem = {
      id: `gm_thread_cleared_${now.toString(36)}`,
      workspaceId: WORKSPACE_ID,
      authorId: activeProfile.uid,
      authorName: activeProfile.displayName,
      authorRole: activeProfile.roleName,
      authorPhoto: activeProfile.photoURL,
      text: taskTitle
        ? `La Directora (${activeProfile.displayName}) ha borrado el hilo de chat de la tarea «${taskTitle}».`
        : `La Directora (${activeProfile.displayName}) ha borrado un hilo de chat de tarea.`,
      imageUrl: '',
      imageAlt: '',
      type: 'sage',
      isSystemNotice: true,
      createdAtMs: now,
    };
    updateLocal((prev) => ({
      ...prev,
      taskMessages: { ...prev.taskMessages, [taskId]: [threadNotice] },
      globalMessages: [...prev.globalMessages, globalNotice],
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, commentCount: 0 } : t)),
    }));
    showToast('Hilo borrado. Se notificó automáticamente a todo el equipo.');
  };

  const handleEditGlobalMessage = async (messageId: string, newText: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await editGlobalChatMessageInFirestore(messageId, newText);
      showToast('Mensaje editado en el canal.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      globalMessages: prev.globalMessages.map((m) =>
        m.id === messageId ? { ...m, text: newText, edited: true } : m
      ),
    }));
    showToast('Mensaje editado en el canal.');
  };

  const handleDeleteGlobalMessage = async (messageId: string) => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await deleteGlobalChatMessageInFirestore(messageId);
      showToast('Mensaje eliminado del canal.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      globalMessages: prev.globalMessages.filter((m) => m.id !== messageId),
    }));
    showToast('Mensaje eliminado del canal.');
  };

  const handleClearGlobalChat = async () => {
    if (!isDirector) return;
    if (isFirebaseConnected) {
      await clearGlobalChatInFirestore(activeProfile);
      showToast('Chat general borrado. Se envió un aviso automático a todo el equipo.');
      return;
    }
    const now = Date.now();
    const clearedNotice: GlobalMessageItem = {
      id: `gm_cleared_${now.toString(36)}`,
      workspaceId: WORKSPACE_ID,
      authorId: activeProfile.uid,
      authorName: activeProfile.displayName,
      authorRole: activeProfile.roleName,
      authorPhoto: activeProfile.photoURL,
      text: `La Directora (${activeProfile.displayName}) ha borrado el historial del chat general.`,
      imageUrl: '',
      imageAlt: '',
      type: 'sage',
      isSystemNotice: true,
      createdAtMs: now,
    };
    updateLocal((prev) => ({ ...prev, globalMessages: [clearedNotice] }));
    showToast('Chat general borrado. Se envió un aviso automático a todo el equipo.');
  };

  const handleMoveTask = async (task: TaskItem, nextColumn: ColumnId) => {
    if (task.column === nextColumn) return;
    if (isFirebaseConnected) {
      await updateTaskStage(task, nextColumn);
      return;
    }
    const nextProgress =
      nextColumn === 'resuelto'
        ? 100
        : nextColumn === 'validar'
          ? Math.max(task.progress, 85)
          : nextColumn === 'gestion'
            ? Math.min(Math.max(task.progress, 50), 75)
            : 25;
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id ? { ...t, column: nextColumn, progress: nextProgress } : t
      ),
    }));
  };

  const handleToggleMilestone = async (task: TaskItem, milestoneId: string) => {
    const updated = task.milestones.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    if (isFirebaseConnected) {
      await updateTaskMilestones(task.id, updated);
      return;
    }
    const doneCount = updated.filter((m) => m.done).length;
    const progress =
      updated.length > 0 ? Math.max(15, Math.round((doneCount / updated.length) * 100)) : 25;
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id ? { ...t, milestones: updated, progress } : t
      ),
    }));
  };

  const handleAddMilestone = async (task: TaskItem, label: string) => {
    const updated = [...task.milestones, { id: `m_${Date.now()}`, label, done: false }];
    if (isFirebaseConnected) {
      await updateTaskMilestones(task.id, updated);
      return;
    }
    const doneCount = updated.filter((m) => m.done).length;
    const progress =
      updated.length > 0 ? Math.max(15, Math.round((doneCount / updated.length) * 100)) : 25;
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id ? { ...t, milestones: updated, progress } : t
      ),
    }));
  };

  const handleCreateTask = async (payload: {
    title: string;
    subtitle: string;
    department: string;
    description: string;
    column: ColumnId;
    icon: string;
    assignees: string[];
    imageUrl: string;
    dueDate?: string;
    dueTime?: string;
    attachments?: TaskAttachment[];
  }) => {
    if (isFirebaseConnected && user) {
      await createTaskInFirestore({ ...payload, createdBy: user.uid });
      return;
    }
    const defaultProgress =
      payload.column === 'resuelto'
        ? 100
        : payload.column === 'validar'
          ? 85
          : payload.column === 'gestion'
            ? 45
            : 15;
    const newTask: TaskItem = {
      id: `t_${Date.now().toString(36)}`,
      workspaceId: WORKSPACE_ID,
      column: payload.column,
      title: payload.title.trim(),
      subtitle: payload.subtitle.trim() || 'Nueva gestión asignada',
      department: payload.department.trim() || 'Dirección Secundaria',
      icon: payload.icon,
      progress: defaultProgress,
      assignees: payload.assignees.length > 0 ? payload.assignees : [activeProfile.uid],
      description:
        payload.description.trim() || 'Tarea creada desde el tablero de coordinación orgánica.',
      milestones: [
        { id: `m_${Date.now()}_1`, label: 'Definir alcance y responsables', done: true },
        { id: `m_${Date.now()}_2`, label: 'Revisar avances con Dirección', done: false },
      ],
      attachments: payload.attachments || [],
      imageUrl: payload.imageUrl.trim(),
      commentCount: 0,
      createdBy: activeProfile.uid,
      dueDate: payload.dueDate || selectedDate,
      dueTime: payload.dueTime || '10:00',
    };
    updateLocal((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
  };

  const handleUpdateTaskAssignees = async (taskId: string, assignees: string[]) => {
    if (isFirebaseConnected) {
      await updateTaskAssignees(taskId, assignees);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, assignees } : t)),
    }));
  };

  const handleUpdateTaskCoverImage = async (taskId: string, imageUrl: string) => {
    if (isFirebaseConnected) {
      await updateTaskCoverImage(taskId, imageUrl);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, imageUrl } : t)),
    }));
  };

  const handleUpdateTaskAttachments = async (taskId: string, attachments: TaskAttachment[]) => {
    if (isFirebaseConnected) {
      await updateTaskAttachmentsInFirestore(taskId, attachments);
      showToast('Enlaces y documentos actualizados.');
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, attachments } : t)),
    }));
    showToast('Enlaces y documentos actualizados.');
  };

  const handleDeleteTask = async (taskId: string) => {
    setSelectedTaskId(null);
    if (isFirebaseConnected) {
      await deleteTaskInFirestore(taskId);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleSendTaskMessage = async (payload: {
    taskId: string;
    text: string;
    imageUrl?: string;
    imageAlt?: string;
    attachment?: string;
    fileAttachment?: SharedFileRef;
    audioUrl?: string;
    audioDurationSec?: number;
  }) => {
    if (isFirebaseConnected) {
      await sendTaskThreadMessage({ ...payload, author: activeProfile });
      return;
    }
    const newMsg = {
      id: `tm_${Date.now().toString(36)}`,
      workspaceId: WORKSPACE_ID,
      taskId: payload.taskId,
      authorId: activeProfile.uid,
      authorName: activeProfile.displayName,
      authorRole: activeProfile.roleName,
      authorPhoto: activeProfile.photoURL,
      text: payload.text.trim(),
      imageUrl: (payload.imageUrl || '').trim(),
      imageAlt: (payload.imageAlt || '').trim(),
      attachment: (payload.attachment || '').trim(),
      fileAttachment: payload.fileAttachment,
      audioUrl: payload.audioUrl?.trim() || undefined,
      audioDurationSec: payload.audioDurationSec,
      createdAtMs: Date.now(),
    };
    updateLocal((prev) => ({
      ...prev,
      taskMessages: {
        ...prev.taskMessages,
        [payload.taskId]: [...(prev.taskMessages[payload.taskId] || []), newMsg],
      },
      tasks: prev.tasks.map((t) =>
        t.id === payload.taskId ? { ...t, commentCount: t.commentCount + 1 } : t
      ),
    }));
  };

  const handleSendGlobalMessage = async (payload: {
    text: string;
    imageUrl?: string;
    imageAlt?: string;
    fileAttachment?: SharedFileRef;
    audioUrl?: string;
    audioDurationSec?: number;
    medal?: MedalCatalogItem;
    medalRecipientId?: string;
    medalRecipientName?: string;
    pinAsAnnouncement?: boolean;
  }) => {
    // If a medal + specific recipient were chosen inside Global Chat, also record it as an official award!
    if (payload.medal && payload.medalRecipientId && payload.medalRecipientName) {
      await handleGrantMedal({
        recipientId: payload.medalRecipientId,
        recipientName: payload.medalRecipientName,
        medal: payload.medal,
        reason: payload.text,
        postToGlobalChat: true,
      });
      return;
    }

    if (isFirebaseConnected) {
      await sendGlobalChatMessage({
        author: activeProfile,
        text: payload.text,
        imageUrl: payload.imageUrl,
        imageAlt: payload.imageAlt,
        fileAttachment: payload.fileAttachment,
        audioUrl: payload.audioUrl,
        audioDurationSec: payload.audioDurationSec,
        medalId: payload.medal?.id,
        medalName: payload.medal?.name,
        medalKind: payload.medal?.kind,
        medalImageUrl: payload.medal?.imageUrl,
        medalIcon: payload.medal?.icon,
        medalAccent: payload.medal?.accentColor,
        medalRecipientName: payload.medalRecipientName,
        pinAsAnnouncement: payload.pinAsAnnouncement,
      });
      return;
    }

    const msg: GlobalMessageItem = {
      id: `gm_${Date.now().toString(36)}`,
      workspaceId: WORKSPACE_ID,
      authorId: activeProfile.uid,
      authorName: activeProfile.displayName,
      authorRole: activeProfile.roleName,
      authorPhoto: activeProfile.photoURL,
      text: payload.text.trim(),
      imageUrl: (payload.imageUrl || '').trim(),
      imageAlt: (payload.imageAlt || '').trim(),
      fileAttachment: payload.fileAttachment,
      audioUrl: payload.audioUrl?.trim() || undefined,
      audioDurationSec: payload.audioDurationSec,
      medalId: payload.medal?.id,
      medalName: payload.medal?.name,
      medalKind: payload.medal?.kind,
      medalImageUrl: payload.medal?.imageUrl,
      medalIcon: payload.medal?.icon,
      medalAccent: payload.medal?.accentColor,
      medalRecipientName: payload.medalRecipientName,
      type: activeProfile.isAdmin ? 'sage' : 'lilac',
      createdAtMs: Date.now(),
    };

    updateLocal((prev) => ({
      ...prev,
      globalMessages: [...prev.globalMessages, msg],
      pinnedAnnouncement:
        payload.pinAsAnnouncement && payload.text.trim()
          ? payload.text.trim()
          : prev.pinnedAnnouncement,
    }));
  };

  const handleUpdatePinned = async (text: string) => {
    if (isFirebaseConnected && user) {
      await updatePinnedAnnouncement(text, user.uid);
      return;
    }
    updateLocal((prev) => ({ ...prev, pinnedAnnouncement: text.trim() }));
  };

  const handleGrantMedal = async (payload: {
    recipientId: string;
    recipientName: string;
    medal: MedalCatalogItem;
    reason: string;
    postToGlobalChat: boolean;
  }) => {
    if (isFirebaseConnected) {
      await grantMedalAwardInFirestore({
        recipientId: payload.recipientId,
        recipientName: payload.recipientName,
        medalId: payload.medal.id,
        medalName: payload.medal.name,
        medalKind: payload.medal.kind,
        medalImageUrl: payload.medal.imageUrl || '',
        medalIcon: payload.medal.icon || '',
        medalAccent: payload.medal.accentColor || '#E8B84B',
        reason: payload.reason,
        awardedBy: activeProfile,
        postToGlobalChat: payload.postToGlobalChat,
      });
      return;
    }

    const now = Date.now();
    const newAward: MedalAwardItem = {
      id: `aw_${now.toString(36)}`,
      workspaceId: WORKSPACE_ID,
      recipientId: payload.recipientId,
      recipientName: payload.recipientName,
      medalId: payload.medal.id,
      medalName: payload.medal.name,
      medalKind: payload.medal.kind,
      medalImageUrl: payload.medal.imageUrl || '',
      medalIcon: payload.medal.icon || '',
      medalAccent: payload.medal.accentColor || '#E8B84B',
      reason: payload.reason,
      awardedById: activeProfile.uid,
      awardedByName: activeProfile.displayName,
      createdAtMs: now,
    };

    updateLocal((prev) => {
      const nextGlobal = payload.postToGlobalChat
        ? [
            ...prev.globalMessages,
            {
              id: `gm_${now.toString(36)}`,
              workspaceId: WORKSPACE_ID,
              authorId: activeProfile.uid,
              authorName: activeProfile.displayName,
              authorRole: activeProfile.roleName,
              authorPhoto: activeProfile.photoURL,
              text: payload.reason,
              imageUrl: '',
              imageAlt: '',
              medalId: payload.medal.id,
              medalName: payload.medal.name,
              medalKind: payload.medal.kind,
              medalImageUrl: payload.medal.imageUrl || '',
              medalIcon: payload.medal.icon || '',
              medalAccent: payload.medal.accentColor || '#E8B84B',
              medalRecipientName: payload.recipientName,
              type: 'sage' as const,
              createdAtMs: now,
            },
          ]
        : prev.globalMessages;
      return {
        ...prev,
        awards: [newAward, ...prev.awards],
        globalMessages: nextGlobal,
      };
    });
  };

  const handleCreateCustomMedal = async (payload: {
    name: string;
    subtitle: string;
    imageUrl: string;
  }) => {
    if (isFirebaseConnected && user) {
      await createCustomMedalInFirestore({ ...payload, createdBy: user.uid });
      return;
    }
    const newMedal: MedalCatalogItem = {
      id: `medal_${Date.now().toString(36)}`,
      workspaceId: WORKSPACE_ID,
      name: payload.name,
      subtitle: payload.subtitle,
      kind: 'ai_medal',
      imageUrl: payload.imageUrl,
      isCustom: true,
      createdBy: activeProfile.uid,
    };
    updateLocal((prev) => ({ ...prev, customMedals: [...prev.customMedals, newMedal] }));
  };

  const handleAddManualMember = async (payload: {
    email: string;
    displayName: string;
    roleId: string;
    roleName: string;
    rank: string;
    isAdmin: boolean;
    photoURL?: string;
  }) => {
    if (isFirebaseConnected && user) {
      await addManualMemberInFirestore({ ...payload, createdBy: user.uid });
      return;
    }
    const memberId = `mem_${Date.now().toString(36)}`;
    const newMember: MemberProfile = {
      id: memberId,
      workspaceId: WORKSPACE_ID,
      uid: memberId,
      displayName: payload.displayName,
      photoURL: payload.photoURL || '',
      roleId: payload.roleId,
      roleName: payload.roleName,
      rank: payload.rank,
      handle: buildHandle(payload.displayName),
      isAdmin: payload.isAdmin,
      status: 'active',
      themePreset: 'lavanda',
      floralIntensity: 'medium',
      bubbleColor: 'lilac',
      email: payload.email,
    };
    const inv: InvitationItem = {
      id: payload.email,
      workspaceId: WORKSPACE_ID,
      email: payload.email,
      displayName: payload.displayName,
      roleId: payload.roleId,
      roleName: payload.roleName,
      rank: payload.rank,
      isAdmin: payload.isAdmin,
      createdBy: activeProfile.uid,
    };
    updateLocal((prev) => ({
      ...prev,
      members: [...prev.members, newMember],
      memberEmails: { ...prev.memberEmails, [memberId]: payload.email },
      invitations: [...prev.invitations.filter((i) => i.email !== payload.email), inv],
    }));
  };

  const handleAssignMember = async (payload: {
    memberId: string;
    roleId: string;
    roleName: string;
    rank: string;
    isAdmin: boolean;
    status: 'active' | 'pending';
    memberEmail?: string;
    displayName?: string;
  }) => {
    if (isFirebaseConnected && user) {
      await assignMemberRoleAndRank({ ...payload, grantedBy: user.uid });
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === payload.memberId
          ? {
              ...m,
              roleId: payload.roleId,
              roleName: payload.roleName,
              rank: payload.rank,
              isAdmin: payload.isAdmin,
              status: payload.status,
            }
          : m
      ),
    }));
  };

  const handleUpdateMemberPhoto = async (memberId: string, photoURL: string) => {
    if (isFirebaseConnected) {
      await updateMemberPhotoAsAdmin(memberId, photoURL);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, photoURL } : m)),
    }));
  };

  const handleDeleteMember = async (memberId: string) => {
    if (isFirebaseConnected) {
      try {
        await deleteDoc(doc(db, 'members', memberId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `members/${memberId}`);
      }
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
  };

  const handleDeleteInvitation = async (email: string, removeAdminEmail: boolean) => {
    if (isFirebaseConnected) {
      await deleteInvitation(email, removeAdminEmail);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      invitations: prev.invitations.filter((i) => i.email !== email),
    }));
  };

  const handleCreateRole = async (payload: {
    name: string;
    rank: string;
    level: number;
    color: RoleColor;
    icon: string;
    description: string;
  }) => {
    if (isFirebaseConnected && user) {
      await createCustomRole({ ...payload, createdBy: user.uid });
      return;
    }
    const newRole: RoleItem = {
      id: `rol_${Date.now().toString(36)}`,
      workspaceId: WORKSPACE_ID,
      name: payload.name,
      rank: payload.rank,
      level: payload.level,
      color: payload.color,
      icon: payload.icon,
      description: payload.description,
      createdBy: activeProfile.uid,
    };
    updateLocal((prev) => ({
      ...prev,
      roles: [...prev.roles, newRole].sort((a, b) => a.level - b.level),
    }));
  };

  const handleDeleteRole = async (roleId: string) => {
    if (isFirebaseConnected) {
      await deleteCustomRole(roleId);
      return;
    }
    updateLocal((prev) => ({
      ...prev,
      roles: prev.roles.filter((r) => r.id !== roleId),
    }));
  };

  const handleSaveOwnProfile = async (payload: {
    displayName: string;
    handle: string;
    photoURL: string;
    themePreset: ThemePresetId;
    floralIntensity: FloralIntensity;
    bubbleColor: BubbleColor;
  }) => {
    if (isFirebaseConnected && user) {
      await updateOwnProfilePreferences(user.uid, payload);
      return;
    }
    const cleanHandle = payload.handle.trim().startsWith('@')
      ? payload.handle.trim()
      : `@${payload.handle.trim()}`;
    updateLocal((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.uid === activeProfile.uid
          ? {
              ...m,
              displayName: payload.displayName,
              handle: cleanHandle || '@Dhylana',
              photoURL: payload.photoURL,
              themePreset: payload.themePreset,
              floralIntensity: payload.floralIntensity,
              bubbleColor: payload.bubbleColor,
            }
          : m
      ),
    }));
  };

  // Drag & drop handlers
  const handleDragStart = (e: DragEvent<HTMLElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = async (e: DragEvent<HTMLElement>, colId: ColumnId) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!id) return;
    const found = tasks.find((t) => t.id === id);
    if (found) await handleMoveTask(found, colId);
  };

  // If a real non-admin Google user signed in and is pending approval
  if (user && authReady && !bootstrapping && !fbIsAdmin && fbMyProfile?.status === 'pending') {
    return (
      <>
        <AuthGateScreen
          mode="pending"
          pendingProfile={fbMyProfile}
          pendingEmail={user.email ?? ''}
          onSignOut={handleSignOut}
          onOpenProfile={() => setProfileOpen(true)}
        />
        <ProfileModal
          open={profileOpen}
          profile={fbMyProfile}
          email={user.email ?? ''}
          isSignedIn={true}
          myAwards={myAwards}
          onClose={() => setProfileOpen(false)}
          onSave={handleSaveOwnProfile}
          onSignInGoogle={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onOpenLightbox={(src, alt) => setLightboxImage({ src, alt: alt || 'Medalla' })}
        />
      </>
    );
  }

  // Mandatory Pre-Registered Institutional Email Access Gate
  const hasValidSession = isFirebaseConnected || Boolean(localSessionMember);
  if (REQUIRE_LOGIN_GATE && !hasValidSession) {
    return (
      <AuthGateScreen
        mode={authReady ? 'signin' : 'loading'}
        authError={authError}
        signingIn={signingIn}
        onEmailSignIn={handleEmailSignIn}
        onGoogleSignIn={handleGoogleSignIn}
      />
    );
  }

  // First-Time Optional Photo & Welcome Onboarding for Pre-Registered Team Members
  const needsOnboarding =
    REQUIRE_LOGIN_GATE &&
    hasValidSession &&
    Boolean(activeSessionEmail) &&
    activeSessionEmail !== GENERAL_COORDINATOR_EMAIL &&
    !onboardedEmails.includes(activeSessionEmail);

  if (needsOnboarding) {
    return (
      <AuthGateScreen
        key={activeSessionEmail}
        mode="onboarding"
        onboardingProfile={activeProfile}
        onboardingEmail={activeSessionEmail}
        onCompleteOnboarding={handleCompleteOnboarding}
        onSignOut={handleSignOut}
      />
    );
  }

  const activeMobileColumnObj =
    COLUMNS.find((c) => c.id === activeMobileCol) ?? COLUMNS[0];
  const mobileColumnTasks = filteredTasks.filter((t) => t.column === activeMobileCol);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-surface text-on-surface flex flex-col">
      {/* Main-Edge Lavender Floral Backdrop */}
      <LavenderBackdrop
        intensity={activeProfile.floralIntensity}
        themePreset={activeProfile.themePreset}
      />

      {/* Ambient Floating Notification Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-full bg-secondary-container text-on-secondary-container border border-sage-green/70 px-4 py-2 text-[12px] shadow-xl">
          {toast}
        </div>
      )}

      {/* ==================== DESKTOP VIEW (>= lg) ==================== */}
      <div className="relative z-10 hidden lg:flex flex-col min-h-screen w-full px-6 xl:px-8 py-6">
        <header className="w-full max-w-[1620px] mx-auto flex flex-col gap-3 mb-6">
          <div className="flex items-center justify-between gap-4">
            {/* Title + Brushstroke + Coordinator */}
            <div className="flex flex-col shrink-0">
              <h1 className="font-headline text-[32px] xl:text-[36px] leading-[40px] font-semibold tracking-tight text-on-surface">
                Dirección Secundaria
              </h1>
              <svg
                className="w-56 h-3 -mt-0.5 text-deep-purple opacity-90"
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
              <div className="flex items-center gap-2 mt-1">
                <Avatar
                  name={generalCoordinator.displayName}
                  photoURL={generalCoordinator.photoURL}
                  sizeClass="w-7 h-7"
                  borderClass="border-2 border-sage-green"
                />
                <span className="font-body text-[12px] text-soft-lilac">
                  Coord. General:{' '}
                  <strong className="font-medium text-on-surface">
                    {generalCoordinator.displayName}
                  </strong>
                </span>
              </div>
            </div>

            {/* Search & Action Controls */}
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <div className="relative w-48 xl:w-56">
                <span
                  className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-soft-lilac pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar tareas..."
                  aria-label="Buscar tareas"
                  className="w-full rounded-full bg-surface-container/90 border border-outline-variant pl-10 pr-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/65 focus:border-sage-green focus:outline-none transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={() => setAgendaDesktopOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-[13px] font-medium transition-colors whitespace-nowrap ${
                  agendaDesktopOpen
                    ? 'bg-secondary text-on-secondary border-sage-green'
                    : 'bg-surface-container/92 text-on-surface-container border-outline-variant hover:border-sage-green'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  calendar_month
                </span>
                <span>Agenda</span>
              </button>

              <PWAInstallButton />

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setNewTaskOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-deep-purple transition-colors shadow-sm whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add_circle
                  </span>
                  <span>Nueva Tarea</span>
                </button>
              )}

              {/* AI Medals & Recognitions Button */}
              <button
                type="button"
                onClick={() => {
                  setMedalsInitialRecipient(null);
                  setMedalsOpen(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container/92 text-on-surface-container border border-outline-variant hover:border-[#E8B84B] font-label text-[13px] font-medium transition-colors whitespace-nowrap"
              >
                <img
                  src="/assets/medals/medalla_colaboracion.png"
                  alt=""
                  className="w-6 h-6 object-contain bg-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"
                />
                <span>Medallas</span>
              </button>

              {/* Team & Roles */}
              <button
                type="button"
                onClick={() => setTeamRolesOpen(true)}
                className="relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container/92 text-on-surface-container border border-outline-variant hover:border-sage-green font-label text-[13px] font-medium transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px] text-sage-green">
                  admin_panel_settings
                </span>
                <span>Equipo y Roles</span>
                {isAdmin && pendingMembersCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary-soft text-on-primary-soft text-[10px] font-mono font-bold">
                    {pendingMembersCount}
                  </span>
                )}
              </button>

              {/* Global Chat Button with SERIMUS UT METAMUS Crest & Unread Badge */}
              <button
                type="button"
                onClick={() => {
                  setChatOpen(true);
                  markGlobalChatAsRead();
                }}
                className={`relative inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-label text-[13px] font-medium transition-colors whitespace-nowrap ${
                  unreadChatCount > 0
                    ? 'bg-secondary text-on-secondary ring-2 ring-sage-green shadow-lg'
                    : 'bg-primary-soft text-on-primary-soft hover:bg-sage-green hover:text-on-secondary'
                }`}
              >
                <img
                  src={CHAT_EMBLEM_URL}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover border border-black/20"
                />
                <span>Chat General</span>
                {unreadChatCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#241E30] text-[#E6F7EB] font-mono text-[11px] font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#7EE0A3] animate-ping" />
                    {unreadChatCount} nuevo{unreadChatCount === 1 ? '' : 's'}
                  </span>
                ) : (
                  <span className="font-mono text-[11px] opacity-80">({globalMessages.length})</span>
                )}
              </button>

              {/* Mi Perfil */}
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                title="Abrir Mi Perfil y preferencias"
                className="inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1 rounded-full bg-surface-container/92 border border-outline-variant hover:border-sage-green transition-colors whitespace-nowrap"
              >
                <Avatar
                  name={activeProfile.displayName}
                  photoURL={activeProfile.photoURL}
                  sizeClass="w-8 h-8"
                  borderClass="border border-sage-green"
                />
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Mi Perfil
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label="Guía del tablero"
                title="Guía del tablero"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container/90 text-soft-lilac border border-outline-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[19px]">help</span>
              </button>
            </div>
          </div>
        </header>

        {/* 3-Zone Workspace: Left Agenda Mensual + Center 4-Column Kanban (+ Right Expandable Chat Drawer) */}
        <div className="w-full max-w-[1620px] mx-auto flex-1 flex items-start gap-6">
          {agendaDesktopOpen && (
            <div className="w-[292px] xl:w-[310px] shrink-0 sticky top-6">
              <AgendaSidebar
                selectedDate={selectedDate}
                viewYear={calYear}
                viewMonth={calMonth}
                tasks={tasks}
                localEvents={localState.calendarEvents}
                googleEvents={googleEvents}
                googleConnected={googleConnected}
                googleEmail={googleEmail}
                googleSyncing={googleSyncing}
                googleError={googleError}
                isDirector={isDirector}
                directorUnlocked={directorUnlocked}
                onSelectDate={setSelectedDate}
                onChangeMonth={handleChangeCalendarMonth}
                onSyncGoogleCalendar={handleSyncGoogleCalendar}
                onDisconnectGoogleCalendar={handleDisconnectGoogleCalendar}
                onOpenTask={(id) => setSelectedTaskId(id)}
                onAddLocalEvent={handleAddLocalCalendarEvent}
                onEditLocalEvent={handleEditLocalCalendarEvent}
                onDeleteLocalEvent={handleDeleteLocalCalendarEvent}
                onEditAgendaTask={handleEditAgendaTask}
                onRemoveTaskFromAgenda={handleRemoveTaskFromAgenda}
                onRequestDirectorUnlock={handleRequestDirectorUnlock}
                onLockDirectorMode={() => {
                  setDirectorUnlocked(false);
                  showToast('Edición de agenda y hilos bloqueada.');
                }}
                onRequestGoogleExport={(payload) => setPendingGoogleExport(payload)}
              />
            </div>
          )}

          {/* Center 4-Column Kanban Board */}
          <main className="flex-1 min-w-0 grid grid-cols-4 gap-4 items-start">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.column === col.id);
              const isOver = dragOverCol === col.id;
              return (
                <section
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol((curr) => (curr === col.id ? null : curr))}
                  onDrop={(e) => handleDropOnColumn(e, col.id)}
                  className={`flex flex-col gap-4 rounded-[26px] p-2 -m-2 transition-colors duration-150 ${
                    isOver ? 'bg-surface-container/65 ring-2 ring-sage-green/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-full bg-column-header text-on-column-header shadow-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[18px] shrink-0">
                        {col.icon}
                      </span>
                      <h2 className="font-title text-[13px] xl:text-[14px] leading-[20px] font-medium truncate">
                        {col.title}
                      </h2>
                    </div>
                    <span className="font-mono text-[12px] tabular-nums opacity-85">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-4 min-h-[240px]">
                    {colTasks.map((task) => (
                      <PebbleCard
                        key={task.id}
                        task={task}
                        membersById={membersById}
                        onOpen={(id) => setSelectedTaskId(id)}
                        onDragStart={handleDragStart}
                      />
                    ))}

                    {colTasks.length === 0 && (
                      <div className="rounded-[24px] border border-dashed border-outline-variant/75 bg-surface-container/45 px-4 py-8 text-center">
                        <p className="font-body text-[12px] text-soft-lilac">
                          Sin tareas en esta etapa
                        </p>
                        <p className="font-body text-[11px] text-outline mt-1">
                          Arrastra una tarjeta aquí
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </main>
        </div>
      </div>

      {/* ==================== MOBILE / TABLET VIEW (< lg) ==================== */}
      <div className="relative z-10 flex lg:hidden flex-col min-h-screen w-full pb-24">
        <header className="sticky top-0 z-20 px-4 pt-4 pb-3 bg-surface/92 backdrop-blur-md border-b border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2.5">
              <Avatar
                name={generalCoordinator.displayName}
                photoURL={generalCoordinator.photoURL}
                sizeClass="w-9 h-9"
                borderClass="border-2 border-sage-green"
              />
              <div className="min-w-0">
                <h1 className="font-headline text-[19px] leading-[23px] font-semibold text-on-surface truncate">
                  Dirección Secundaria
                </h1>
                <p className="font-body text-[11px] text-soft-lilac truncate">
                  {generalCoordinator.displayName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAgendaMobileOpen(true)}
                aria-label="Abrir Agenda Mensual"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-sage-green border border-outline-variant"
              >
                <span className="material-symbols-outlined text-[19px]">calendar_month</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMedalsInitialRecipient(null);
                  setMedalsOpen(true);
                }}
                aria-label="Medallas IA"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant"
              >
                <img
                  src="/assets/medals/medalla_colaboracion.png"
                  alt=""
                  className="w-6 h-6 object-contain bg-transparent"
                />
              </button>

              <button
                type="button"
                onClick={() => setTeamRolesOpen(true)}
                aria-label="Equipo y Roles"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container text-sage-green border border-outline-variant"
              >
                <span className="material-symbols-outlined text-[19px]">admin_panel_settings</span>
                {isAdmin && pendingMembersCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary-soft text-on-primary-soft text-[9px] font-mono font-bold flex items-center justify-center">
                    {pendingMembersCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setChatOpen(true);
                  markGlobalChatAsRead();
                }}
                aria-label="Abrir chat global"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-full border-2 border-[#C8AE6B]/80"
              >
                <img
                  src={CHAT_EMBLEM_URL}
                  alt="Canal de Coordinación"
                  className="w-full h-full object-cover rounded-full"
                />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-sage-green text-[#14251A] border-2 border-surface text-[10px] font-mono font-bold flex items-center justify-center animate-bounce">
                    {unreadChatCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Mi Perfil"
                className="rounded-full"
              >
                <Avatar
                  name={activeProfile.displayName}
                  photoURL={activeProfile.photoURL}
                  sizeClass="w-9 h-9"
                  borderClass="border-2 border-sage-green"
                />
              </button>
            </div>
          </div>

          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-soft-lilac pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tareas..."
              aria-label="Buscar tareas"
              className="w-full rounded-full bg-surface-container border border-outline-variant pl-10 pr-4 py-2 text-[13px] text-on-surface placeholder:text-soft-lilac/65 focus:border-sage-green focus:outline-none"
            />
          </div>

          <nav
            aria-label="Columnas del tablero"
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {COLUMNS.map((col) => {
              const count = filteredTasks.filter((t) => t.column === col.id).length;
              const isActive = col.id === activeMobileCol;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setActiveMobileCol(col.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-[12px] font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-column-header text-on-column-header'
                      : 'bg-surface-container text-soft-lilac border border-outline-variant'
                  }`}
                >
                  <span>{col.mobileTitle}</span>
                  <span className="font-mono text-[11px] opacity-80">{count}</span>
                </button>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 px-4 pt-4 flex flex-col gap-4 max-w-2xl mx-auto w-full">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-title text-[15px] font-medium text-on-surface">
              {activeMobileColumnObj.title}
            </h2>
            <span className="font-mono text-[12px] text-soft-lilac tabular-nums">
              {mobileColumnTasks.length}{' '}
              {mobileColumnTasks.length === 1 ? 'tarea' : 'tareas'}
            </span>
          </div>

          {mobileColumnTasks.map((task) => (
            <PebbleCard
              key={task.id}
              task={task}
              membersById={membersById}
              onOpen={(id) => setSelectedTaskId(id)}
              onDragStart={handleDragStart}
            />
          ))}

          {mobileColumnTasks.length === 0 && (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container/60 px-4 py-10 text-center">
              <p className="font-body text-[13px] text-soft-lilac">
                No hay tareas en {activeMobileColumnObj.title}
              </p>
            </div>
          )}
        </main>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setNewTaskOpen(true)}
            aria-label="Nueva tarea"
            className="fixed bottom-6 right-5 z-30 inline-flex items-center gap-2 px-5 py-3 rounded-full bg-primary text-on-primary font-label text-[14px] font-medium shadow-xl hover:bg-deep-purple transition-colors"
          >
            <span className="material-symbols-outlined text-[22px]">add</span>
            <span>Nueva Tarea</span>
          </button>
        )}
      </div>

      {/* ==================== MOBILE AGENDA DRAWER ==================== */}
      {agendaMobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-mauve-slate/65 backdrop-blur-[2px] flex justify-start"
          onClick={() => setAgendaMobileOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] h-full overflow-y-auto organic-scroll p-3 bg-surface/95 border-r border-outline-variant shadow-2xl"
          >
            <AgendaSidebar
              selectedDate={selectedDate}
              viewYear={calYear}
              viewMonth={calMonth}
              tasks={tasks}
              localEvents={localState.calendarEvents}
              googleEvents={googleEvents}
              googleConnected={googleConnected}
              googleEmail={googleEmail}
              googleSyncing={googleSyncing}
              googleError={googleError}
              isDirector={isDirector}
              directorUnlocked={directorUnlocked}
              onSelectDate={setSelectedDate}
              onChangeMonth={handleChangeCalendarMonth}
              onSyncGoogleCalendar={handleSyncGoogleCalendar}
              onDisconnectGoogleCalendar={handleDisconnectGoogleCalendar}
              onOpenTask={(id) => {
                setAgendaMobileOpen(false);
                setSelectedTaskId(id);
              }}
              onAddLocalEvent={handleAddLocalCalendarEvent}
              onEditLocalEvent={handleEditLocalCalendarEvent}
              onDeleteLocalEvent={handleDeleteLocalCalendarEvent}
              onEditAgendaTask={handleEditAgendaTask}
              onRemoveTaskFromAgenda={handleRemoveTaskFromAgenda}
              onRequestDirectorUnlock={handleRequestDirectorUnlock}
              onLockDirectorMode={() => {
                setDirectorUnlocked(false);
                showToast('Edición de agenda y hilos bloqueada.');
              }}
              onRequestGoogleExport={(payload) => setPendingGoogleExport(payload)}
              onCloseMobile={() => setAgendaMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ==================== MODALS & DRAWERS ==================== */}
      <TaskDetailModal
        task={selectedTask}
        currentMember={activeProfile}
        isAdmin={isAdmin}
        isDirector={isDirector}
        directorUnlocked={directorUnlocked}
        isFirebaseConnected={isFirebaseConnected}
        localMessages={selectedTask ? localState.taskMessages[selectedTask.id] || [] : []}
        members={members}
        membersById={membersById}
        onClose={() => setSelectedTaskId(null)}
        onAdvanceStage={handleMoveTask}
        onToggleMilestone={handleToggleMilestone}
        onAddMilestone={handleAddMilestone}
        onUpdateAssignees={handleUpdateTaskAssignees}
        onUpdateCoverImage={handleUpdateTaskCoverImage}
        onUpdateAttachments={handleUpdateTaskAttachments}
        onDeleteTask={handleDeleteTask}
        onSendMessage={handleSendTaskMessage}
        onRequestDirectorUnlock={handleRequestDirectorUnlock}
        onLockDirectorMode={() => {
          setDirectorUnlocked(false);
          showToast('Modo de edición de hilos bloqueado.');
        }}
        onEditMessage={handleEditTaskMessage}
        onDeleteMessage={handleDeleteTaskMessage}
        onClearThread={handleClearTaskThread}
        onOpenLightbox={(src, alt) => setLightboxImage({ src, alt: alt || 'Imagen' })}
        onPreviewDocument={(file) => setPreviewDocument(file)}
        onNotify={showToast}
      />

      <GlobalChatDrawer
        open={chatOpen}
        messages={globalMessages}
        pinnedAnnouncement={pinnedAnnouncement}
        currentMember={activeProfile}
        isAdmin={isAdmin}
        isDirector={isDirector}
        directorUnlocked={directorUnlocked}
        isFirebaseConnected={isFirebaseConnected}
        members={members}
        membersById={membersById}
        customMedals={customMedals}
        activeMemberCount={Math.max(1, members.filter((m) => m.status === 'active').length)}
        soundEnabled={chatSoundEnabled}
        browserNotifPermission={browserNotifPermission}
        onToggleSound={handleToggleChatSound}
        onRequestBrowserNotif={handleRequestBrowserNotifications}
        onClose={() => setChatOpen(false)}
        onSendMessage={handleSendGlobalMessage}
        onUpdatePinned={handleUpdatePinned}
        onRequestDirectorUnlock={handleRequestDirectorUnlock}
        onLockDirectorMode={() => {
          setDirectorUnlocked(false);
          showToast('Modo de edición de hilos bloqueado.');
        }}
        onEditMessage={handleEditGlobalMessage}
        onDeleteMessage={handleDeleteGlobalMessage}
        onClearGlobalChat={handleClearGlobalChat}
        onOpenLightbox={(src, alt) => setLightboxImage({ src, alt: alt || 'Imagen' })}
        onPreviewDocument={(file) => setPreviewDocument(file)}
        onNotify={showToast}
      />

      {/* Persistent Unread Chat Popup (stays on screen until opened or marked read) */}
      {!chatOpen && unreadGlobalMessages.length > 0 && (
        <ChatUnreadPopup
          unreadMessages={unreadGlobalMessages}
          membersById={membersById}
          soundEnabled={chatSoundEnabled}
          onOpenChat={() => {
            setChatOpen(true);
            markGlobalChatAsRead();
          }}
          onMarkRead={markGlobalChatAsRead}
        />
      )}

      <MedalsModal
        open={medalsOpen}
        isAdmin={isAdmin}
        members={members}
        customMedals={customMedals}
        awards={awards}
        initialRecipientId={medalsInitialRecipient}
        onClose={() => setMedalsOpen(false)}
        onGrantMedal={handleGrantMedal}
        onCreateCustomMedal={handleCreateCustomMedal}
        onOpenLightbox={(src, alt) => setLightboxImage({ src, alt: alt || 'Medalla' })}
      />

      <NewTaskModal
        open={newTaskOpen}
        defaultColumn={activeMobileCol}
        defaultDate={selectedDate}
        currentUserId={activeProfile.uid}
        isFirebaseConnected={isFirebaseConnected}
        members={members}
        roles={roles}
        onClose={() => setNewTaskOpen(false)}
        onNotify={showToast}
        onCreate={handleCreateTask}
      />

      <AdminTeamRolesModal
        open={teamRolesOpen}
        isAdmin={isAdmin}
        currentUserId={activeProfile.uid}
        members={members}
        memberEmails={memberEmails}
        roles={roles}
        invitations={invitations}
        awards={awards}
        onClose={() => setTeamRolesOpen(false)}
        onAssignMember={handleAssignMember}
        onUpdateMemberPhoto={handleUpdateMemberPhoto}
        onAddManualMember={handleAddManualMember}
        onDeleteMember={handleDeleteMember}
        onDeleteInvitation={handleDeleteInvitation}
        onCreateRole={handleCreateRole}
        onDeleteRole={handleDeleteRole}
        onOpenGrantMedalForMember={(memberId) => {
          setTeamRolesOpen(false);
          setMedalsInitialRecipient(memberId);
          setMedalsOpen(true);
        }}
      />

      <ProfileModal
        open={profileOpen}
        profile={activeProfile}
        email={activeSessionEmail || activeProfile.email || GENERAL_COORDINATOR_EMAIL}
        isSignedIn={Boolean(user)}
        isDirector={isDirector}
        currentDirectorPin={directorPin}
        myAwards={myAwards}
        onClose={() => setProfileOpen(false)}
        onSave={handleSaveOwnProfile}
        onUpdateDirectorPin={handleUpdateDirectorPin}
        onSignInGoogle={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onOpenLightbox={(src, alt) => setLightboxImage({ src, alt: alt || 'Medalla' })}
      />

      <DirectorPinModal
        open={pinModalState.open}
        actionDescription={pinModalState.actionDescription}
        expectedPin={directorPin}
        onClose={() =>
          setPinModalState({ open: false, actionDescription: '', onSuccess: null })
        }
        onVerified={() => {
          const callback = pinModalState.onSuccess;
          setDirectorUnlocked(true);
          setPinModalState({ open: false, actionDescription: '', onSuccess: null });
          showToast('Código verificado. Moderación de hilos desbloqueada.');
          callback?.();
        }}
      />

      {/* Mandatory Explicit Confirmation Modal before ANY Google Calendar API Write */}
      {pendingGoogleExport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-mauve-slate/75 backdrop-blur-[2px]"
          onClick={() => !exportingGoogle && setPendingGoogleExport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gcal-confirm-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-surface-container-high text-on-surface-container-high border border-outline-variant p-6 shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-secondary/25 text-sage-green flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  event_available
                </span>
              </div>
              <div>
                <h2 id="gcal-confirm-title" className="font-headline text-[17px] font-semibold">
                  Confirmar envío a Google Calendar
                </h2>
                <p className="text-[11px] text-soft-lilac">
                  {googleEmail
                    ? `Cuenta: ${googleEmail}`
                    : 'Se solicitará permiso en tu cuenta de Google'}
                </p>
              </div>
            </div>

            <div className="rounded-[18px] bg-surface-container border border-outline-variant p-3.5 flex flex-col gap-1.5 text-[12px]">
              <p className="font-title text-[14px] font-medium text-on-surface">
                {pendingGoogleExport.title}
              </p>
              <p className="font-mono text-[11px] text-sage-green">
                Fecha: {pendingGoogleExport.date} · Hora: {pendingGoogleExport.startTime}
              </p>
              {pendingGoogleExport.description && (
                <p className="text-[11px] text-soft-lilac">{pendingGoogleExport.description}</p>
              )}
            </div>

            <p className="text-[11px] text-soft-lilac">
              ¿Deseas crear este evento directamente en tu calendario principal de Google Calendar?
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={exportingGoogle}
                onClick={() => setPendingGoogleExport(null)}
                className="px-4 py-2 rounded-full bg-surface-container text-on-surface font-label text-[13px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={exportingGoogle}
                onClick={handleConfirmGoogleExport}
                className="px-5 py-2 rounded-full bg-secondary text-on-secondary font-label text-[13px] font-medium hover:bg-primary-soft transition-colors disabled:opacity-60"
              >
                {exportingGoogle ? 'Enviando...' : 'Confirmar y crear en Google'}
              </button>
            </div>
          </div>
        </div>
      )}

      <HelpModal open={helpOpen} isAdmin={isAdmin} onClose={() => setHelpOpen(false)} />

      <ImageLightbox
        src={lightboxImage?.src ?? null}
        alt={lightboxImage?.alt}
        onClose={() => setLightboxImage(null)}
      />

      <DocumentViewerModal
        file={previewDocument}
        isFirebaseConnected={isFirebaseConnected}
        onClose={() => setPreviewDocument(null)}
      />

      <OfflineBanner />
    </div>
  );
}
