import { isLikelyImageUrl } from './imageUtils';

export type LinkProvider =
  | 'google_drive'
  | 'google_docs'
  | 'google_sheets'
  | 'google_slides'
  | 'google_forms'
  | 'youtube'
  | 'web';

export interface DescribedLink {
  url: string;
  provider: LinkProvider;
  providerLabel: string;
  accentColor: string;
  shortDisplay: string;
}

const URL_IN_TEXT_REGEX = /https?:\/\/[^\s"'<>()]+/gi;

/**
 * Safely normalizes an external link. Blocks non-http(s) protocols (e.g. javascript:, data:).
 * Automatically prepends https:// for well-known Drive/web domains pasted without scheme.
 */
export function normalizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/[),.;!?]+$/, '');
  if (!trimmed) return null;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function describeLink(rawUrl: string): DescribedLink | null {
  const url = normalizeExternalUrl(rawUrl);
  if (!url) return null;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    let provider: LinkProvider = 'web';
    let providerLabel = host.replace(/^www\./, '');
    let accentColor = '#669B79';

    if (host === 'drive.google.com' || host.endsWith('.drive.google.com')) {
      provider = 'google_drive';
      providerLabel = 'Google Drive';
      accentColor = '#34A853';
    } else if (host === 'docs.google.com') {
      if (path.startsWith('/spreadsheets')) {
        provider = 'google_sheets';
        providerLabel = 'Google Sheets';
        accentColor = '#1E8E3E';
      } else if (path.startsWith('/presentation')) {
        provider = 'google_slides';
        providerLabel = 'Google Slides';
        accentColor = '#F9AB00';
      } else if (path.startsWith('/forms')) {
        provider = 'google_forms';
        providerLabel = 'Google Forms';
        accentColor = '#7C5BA6';
      } else {
        provider = 'google_docs';
        providerLabel = 'Google Docs';
        accentColor = '#4285F4';
      }
    } else if (host === 'forms.gle') {
      provider = 'google_forms';
      providerLabel = 'Google Forms';
      accentColor = '#7C5BA6';
    } else if (host === 'youtu.be' || host.includes('youtube.com')) {
      provider = 'youtube';
      providerLabel = 'YouTube';
      accentColor = '#EA4335';
    }

    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname;
    const shortRaw = `${host.replace(/^www\./, '')}${cleanPath}`;
    const shortDisplay = shortRaw.length > 44 ? `${shortRaw.slice(0, 41)}...` : shortRaw;

    return {
      url,
      provider,
      providerLabel,
      accentColor,
      shortDisplay,
    };
  } catch {
    return null;
  }
}

function isPureImageLink(url: string): boolean {
  const lower = url.toLowerCase();
  // Never treat Google Drive / Docs / Sheets / Slides / Forms links as pure image URLs
  if (
    lower.includes('drive.google.com') ||
    lower.includes('docs.google.com') ||
    lower.includes('forms.gle')
  ) {
    return false;
  }
  return /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(lower) || lower.includes('lh3.googleusercontent.com');
}

/**
 * Extracts unique clickable non-image links (such as Google Drive, Docs, Sheets, Forms, web URLs) from text.
 */
export function extractLinksFromText(text: string, excludeImageUrl?: string): DescribedLink[] {
  if (!text) return [];
  const matches = text.match(URL_IN_TEXT_REGEX);
  if (!matches) return [];

  const seen = new Set<string>();
  const results: DescribedLink[] = [];

  for (const raw of matches) {
    const normalized = normalizeExternalUrl(raw);
    if (!normalized) continue;
    if (excludeImageUrl && normalized === excludeImageUrl.trim()) continue;
    if (isPureImageLink(normalized)) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    const described = describeLink(normalized);
    if (described) results.push(described);
  }

  return results;
}

export function isExternalDriveOrWebLink(raw: string): boolean {
  const url = normalizeExternalUrl(raw);
  if (!url) return false;
  if (isPureImageLink(url)) return false;
  return !isLikelyImageUrl(url) || url.includes('drive.google.com') || url.includes('docs.google.com') || url.includes('forms.gle') || /^https?:\/\//i.test(url);
}
