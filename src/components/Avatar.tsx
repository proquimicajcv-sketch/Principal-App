import { useState } from 'react';
import type { TeamMember } from '../types/board';

interface AvatarProps {
  member: TeamMember;
  sizeClass?: string;
  borderClass?: string;
  extraClass?: string;
  title?: string;
}

export function Avatar({
  member,
  sizeClass = 'w-8 h-8',
  borderClass = 'border border-soft-lilac',
  extraClass = '',
  title,
}: AvatarProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <span
        title={title ?? member.name}
        aria-label={member.name}
        className={`${sizeClass} ${borderClass} ${extraClass} inline-flex items-center justify-center rounded-full bg-column-header text-on-column-header font-label text-[11px] font-medium shrink-0 select-none`}
      >
        {member.initials}
      </span>
    );
  }

  return (
    <img
      src={member.avatar}
      alt={member.name}
      title={title ?? member.name}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} ${borderClass} ${extraClass} rounded-full object-cover shrink-0`}
    />
  );
}
