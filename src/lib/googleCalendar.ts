import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import type { CalendarEventItem } from '../types/board';
import {
  auth,
  calendarGoogleProvider,
  clearCachedCalendarSession,
  getCachedCalendarToken,
  setCachedCalendarSession,
} from './firebase';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

interface GoogleCalendarApiEvent {
  id?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeGoogleEvent(item: GoogleCalendarApiEvent): CalendarEventItem | null {
  if (!item.id) return null;

  let date = '';
  let startTime = '09:00';
  let endTime: string | undefined;

  if (item.start?.dateTime) {
    const startDt = new Date(item.start.dateTime);
    if (!Number.isNaN(startDt.getTime())) {
      date = `${startDt.getFullYear()}-${pad2(startDt.getMonth() + 1)}-${pad2(startDt.getDate())}`;
      startTime = `${pad2(startDt.getHours())}:${pad2(startDt.getMinutes())}`;
    }
  } else if (item.start?.date) {
    date = item.start.date.slice(0, 10);
    startTime = '08:00';
  }

  if (item.end?.dateTime) {
    const endDt = new Date(item.end.dateTime);
    if (!Number.isNaN(endDt.getTime())) {
      endTime = `${pad2(endDt.getHours())}:${pad2(endDt.getMinutes())}`;
    }
  }

  if (!date) return null;

  return {
    id: `gcal_${item.id}`,
    title: item.summary?.trim() || 'Evento sin título',
    date,
    startTime,
    endTime,
    description: item.description || '',
    source: 'google',
    htmlLink: item.htmlLink,
  };
}

export async function connectGoogleCalendar(): Promise<{
  accessToken: string;
  email: string;
}> {
  const result = await signInWithPopup(auth, calendarGoogleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error('No se obtuvo el permiso de acceso a Google Calendar.');
  }
  const email = result.user.email || '';
  setCachedCalendarSession(accessToken, email);
  return { accessToken, email };
}

export async function fetchGoogleCalendarMonthEvents(
  year: number,
  monthIndex: number,
  explicitToken?: string
): Promise<CalendarEventItem[]> {
  const token = explicitToken || getCachedCalendarToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google Calendar primero.');
  }

  const timeMin = new Date(year, monthIndex, 1, 0, 0, 0).toISOString();
  const timeMax = new Date(year, monthIndex + 1, 0, 23, 59, 59).toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
  });

  const response = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401 || response.status === 403) {
    clearCachedCalendarSession();
    throw new Error('La sesión de Google Calendar expiró. Vuelve a sincronizar.');
  }

  if (!response.ok) {
    throw new Error(`No se pudieron cargar eventos de Google Calendar (${response.status}).`);
  }

  const data = (await response.json()) as { items?: GoogleCalendarApiEvent[] };
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .map(normalizeGoogleEvent)
    .filter((ev): ev is CalendarEventItem => ev !== null);
}

export async function createGoogleCalendarEvent(
  payload: {
    title: string;
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm
    durationMinutes?: number;
    description?: string;
  },
  explicitToken?: string
): Promise<CalendarEventItem> {
  const token = explicitToken || getCachedCalendarToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google Calendar antes de crear un evento.');
  }

  const [y, m, d] = payload.date.split('-').map(Number);
  const [hh, mm] = (payload.startTime || '09:00').split(':').map(Number);
  const startDate = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0);
  const endDate = new Date(startDate.getTime() + (payload.durationMinutes || 60) * 60_000);

  const response = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: payload.title.trim(),
      description:
        payload.description?.trim() || 'Sincronizado desde Dirección Secundaria · Tablero Orgánico',
      start: { dateTime: startDate.toISOString() },
      end: { dateTime: endDate.toISOString() },
    }),
  });

  if (response.status === 401 || response.status === 403) {
    clearCachedCalendarSession();
    throw new Error('La autorización de Google Calendar expiró. Vuelve a sincronizar.');
  }

  if (!response.ok) {
    throw new Error(`No se pudo crear el evento en Google Calendar (${response.status}).`);
  }

  const created = (await response.json()) as GoogleCalendarApiEvent;
  const normalized = normalizeGoogleEvent(created);
  if (normalized) return normalized;

  return {
    id: `gcal_${created.id || Date.now().toString(36)}`,
    title: payload.title.trim(),
    date: payload.date,
    startTime: payload.startTime || '09:00',
    description: payload.description || '',
    source: 'google',
    htmlLink: created.htmlLink,
  };
}
