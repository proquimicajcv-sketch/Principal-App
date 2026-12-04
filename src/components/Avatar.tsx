import { useEffect, useState } from 'react';

interface AvatarProps {
  name: string;
  photoURL?: string;
  sizeClass?: string;
  borderClass?: string;
  extraClass?: string;
  title?: string;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Lic\.?|Prof\.?|Dra?\.?|MSc\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  photoURL,
  sizeClass = 'w-8 h-8',
  borderClass = 'border border-soft-lilac',
  extraClass = '',
  title,
}: AvatarProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photoURL]);

  if (!photoURL || hasError) {
    return (
      <span
        title={title ?? name}
        aria-label={name}
        className={`${sizeClass} ${borderClass} ${extraClass} inline-flex items-center justify-center rounded-full bg-column-header text-on-column-header font-label text-[11px] font-medium shrink-0 select-none`}
      >
        {getInitials(name)}
      </span>
    );
  }

  return (
    <img
      src={photoURL}
      alt={name}
      title={title ?? name}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} ${borderClass} ${extraClass} rounded-full object-cover shrink-0 bg-surface-container`}
    />
  );
}
