import { describeLink, type DescribedLink, type LinkProvider } from '../lib/linkUtils';

interface LinkCardProps {
  url: string;
  title?: string;
  variant?: 'dark' | 'light';
  onRemove?: () => void;
}

function GoogleDriveSvg() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M8.5 3.5h7l6 10.5h-7L8.5 3.5z" fill="#FFC107" />
      <path d="M2.5 14L8.5 3.5l3.5 6.1L6 20.1 2.5 14z" fill="#0F9D58" />
      <path d="M6 20.1l3.5-6.1h12l-3.5 6.1H6z" fill="#4285F4" />
    </svg>
  );
}

function ProviderIcon({ provider, accentColor }: { provider: LinkProvider; accentColor: string }) {
  if (provider === 'google_drive') {
    return <GoogleDriveSvg />;
  }

  const iconMap: Record<LinkProvider, string> = {
    google_drive: 'add_to_drive',
    google_docs: 'article',
    google_sheets: 'table_chart',
    google_slides: 'slideshow',
    google_forms: 'assignment',
    youtube: 'play_circle',
    web: 'link',
  };

  return (
    <span
      className="material-symbols-outlined text-[20px] shrink-0"
      style={{ color: accentColor }}
      aria-hidden="true"
    >
      {iconMap[provider]}
    </span>
  );
}

export function LinkCard({ url, title, variant = 'dark', onRemove }: LinkCardProps) {
  const info: DescribedLink | null = describeLink(url);
  if (!info) return null;

  const isLight = variant === 'light';

  return (
    <div
      className={`group flex items-center gap-2.5 rounded-[16px] border px-3 py-2 transition-colors ${
        isLight
          ? 'bg-white/90 border-sage-green/70 hover:border-primary text-[#242131] shadow-xs'
          : 'bg-surface/85 border-sage-green/50 hover:border-sage-green text-on-surface'
      }`}
    >
      <a
        href={info.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2.5 min-w-0 flex-1"
      >
        <span
          className={`w-9 h-9 rounded-[12px] flex items-center justify-center shrink-0 ${
            isLight ? 'bg-[#F1EEF7]' : 'bg-surface-container-high'
          }`}
        >
          <ProviderIcon provider={info.provider} accentColor={info.accentColor} />
        </span>

        <span className="min-w-0 flex-1 flex flex-col text-left">
          <span className="flex items-center gap-1.5">
            <span
              className="font-label text-[10px] font-semibold uppercase tracking-wide"
              style={{ color: info.accentColor }}
            >
              {info.providerLabel}
            </span>
          </span>
          <span
            className={`font-title text-[12px] leading-[16px] font-medium truncate ${
              isLight ? 'text-[#242131]' : 'text-on-surface'
            }`}
          >
            {title?.trim() || info.shortDisplay}
          </span>
          {title?.trim() && (
            <span
              className={`font-mono text-[10px] truncate ${
                isLight ? 'text-[#6D667D]' : 'text-soft-lilac/80'
              }`}
            >
              {info.shortDisplay}
            </span>
          )}
        </span>

        <span
          className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full font-label text-[11px] font-medium shrink-0 transition-colors ${
            isLight
              ? 'bg-[#EEF6F0] text-[#285E3D] group-hover:bg-[#5E9472] group-hover:text-white'
              : 'bg-secondary/20 text-sage-green group-hover:bg-secondary group-hover:text-on-secondary'
          }`}
        >
          <span>Abrir</span>
          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
            open_in_new
          </span>
        </span>
      </a>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          title="Quitar enlace"
          aria-label="Quitar enlace"
          className={`inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 transition-colors ${
            isLight
              ? 'text-[#A0485A] hover:bg-[#FCECEE]'
              : 'text-[#FFB4AB] hover:bg-[#93000A]/40'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            close
          </span>
        </button>
      )}
    </div>
  );
}
