import { Fragment } from 'react';
import { normalizeExternalUrl } from '../lib/linkUtils';

interface MentionTextProps {
  text: string;
}

const TOKEN_REGEX = /(https?:\/\/[^\s"'<>()]+|@[A-Za-zÁÉÍÓÚáéíóúÑñ]+)/g;

export function MentionText({ text }: MentionTextProps) {
  const parts = text.split(TOKEN_REGEX);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^https?:\/\//i.test(part)) {
          const safeUrl = normalizeExternalUrl(part);
          if (safeUrl) {
            return (
              <a
                key={idx}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-current/60 underline-offset-2 hover:opacity-80 break-all"
              >
                {part}
              </a>
            );
          }
        }
        if (part.startsWith('@') && part.length > 1) {
          return (
            <span
              key={idx}
              className="font-semibold underline decoration-current/40 underline-offset-2"
            >
              {part}
            </span>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </>
  );
}
