interface OrganicTwigProps {
  percent: number;
  variant?: 'compact' | 'wide';
}

export function OrganicTwig({ percent, variant = 'compact' }: OrganicTwigProps) {
  const clamped = Math.max(8, Math.min(100, percent));

  if (variant === 'wide') {
    const fillEnd = Math.round((clamped / 100) * 350) + 4;
    const midX = Math.min(fillEnd, 155);
    return (
      <svg
        className="w-full h-5"
        viewBox="0 0 360 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M4 11C95 9 235 13 354 9.5"
          stroke="#C3A6D4"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d={`M4 11C95 9 ${midX} 11.5 ${fillEnd} 10.5`}
          stroke="#A2C69D"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {clamped >= 25 && (
          <path d="M68 10C73 4 82 3 85 7C81 10.5 73 11.5 68 10Z" fill="#A2C69D" />
        )}
        {clamped >= 55 && (
          <path d="M138 11C143 16 152 17 155 13.5C150 10 143 9.5 138 11Z" fill="#A2C69D" />
        )}
        {clamped >= 75 && (
          <path d="M224 10.5C229 5 237 4.5 240 8C236 11 229 11.5 224 10.5Z" fill="#A2C69D" />
        )}
        {clamped >= 90 && (
          <path d="M296 10C301 15 309 16 312 12.5C308 9 301 9 296 10Z" fill="#A2C69D" />
        )}
      </svg>
    );
  }

  const fillWidth = Math.round((clamped / 100) * 180) + 12;
  const clampedFill = Math.min(194, fillWidth);
  const midX = Math.min(clampedFill, 125);

  return (
    <svg
      className="w-full h-4"
      viewBox="0 0 200 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M4 11C55 9 125 12 194 9"
        stroke="#C3A6D4"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d={`M4 11C55 9 ${midX} 11 ${clampedFill} 9.5`}
        stroke="#A2C69D"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {clamped >= 25 && (
        <path d="M46 10C49 5 55 4 57 7C54 10 49 11 46 10Z" fill="#A2C69D" />
      )}
      {clamped >= 55 && (
        <path d="M102 10.5C105 15 111 16 113 13C110 10 105 9.5 102 10.5Z" fill="#A2C69D" />
      )}
      {clamped >= 85 && (
        <path d="M156 10C159 5 165 4 167 7C164 10 159 11 156 10Z" fill="#A2C69D" />
      )}
    </svg>
  );
}
