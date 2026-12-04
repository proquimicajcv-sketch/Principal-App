import { Fragment } from 'react';

interface MentionTextProps {
  text: string;
}

export function MentionText({ text }: MentionTextProps) {
  const parts = text.split(/(@[A-Za-zÁÉÍÓÚáéíóúÑñ]+)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith('@') && part.length > 1 ? (
          <span key={idx} className="font-semibold underline decoration-current/40 underline-offset-2">
            {part}
          </span>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}
