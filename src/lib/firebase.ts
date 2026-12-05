import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_ID = 'direccion-secundaria';
export const BOOTSTRAP_ADMIN_EMAIL = 'proquimicajcv@icloud.com';
export const INSTITUTIONAL_DOMAIN = '@sps.ed.cr';

export function normalizeInstitutionalEmail(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  return `${clean}${INSTITUTIONAL_DOMAIN}`;
}

export function isAllowedInstitutionalEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return clean === BOOTSTRAP_ADMIN_EMAIL || clean.endsWith(INSTITUTIONAL_DOMAIN);
}

const app = initializeApp(firebaseConfig);

const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-3f3cafa3-cce7-44a5-b8b7-8f8180ce0277';

// Persistent IndexedDB multi-tab cache enables full offline read/write + automatic sync on reconnect
export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firestoreDatabaseId
);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const CALENDAR_SCOPES = ['https://www.googleapis.com/auth/calendar.events'];
export const calendarGoogleProvider = new GoogleAuthProvider();
CALENDAR_SCOPES.forEach((scope) => calendarGoogleProvider.addScope(scope));
calendarGoogleProvider.setCustomParameters({ prompt: 'consent select_account' });

// In-memory OAuth access token cache ONLY (never persisted to localStorage or sessionStorage)
let cachedCalendarAccessToken: string | null = null;
let cachedCalendarEmail: string | null = null;

export function getCachedCalendarToken(): string | null {
  return cachedCalendarAccessToken;
}

export function getCachedCalendarEmail(): string | null {
  return cachedCalendarEmail;
}

export function setCachedCalendarSession(token: string | null, email?: string | null): void {
  cachedCalendarAccessToken = token;
  cachedCalendarEmail = token ? (email ?? cachedCalendarEmail) : null;
}

export function clearCachedCalendarSession(): void {
  cachedCalendarAccessToken = null;
  cachedCalendarEmail = null;
}

export async function testFirestoreConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
