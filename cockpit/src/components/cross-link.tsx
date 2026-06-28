import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";

/**
 * Resolve `ADR-...`, `OQ-...`, and `#NNN` references inside a plain string
 * into <Link> elements. Unknown ids fall through as plain text.
 */
const PATTERN = /(ADR-[A-Z0-9-]+|OQ-\d+|#\d{2,4})/g;

export function CrossLinkText({ children }: { children: string }) {
  const parts = children.split(PATTERN);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        if (part.startsWith("ADR-")) {
          return (
            <Link
              key={i}
              to="/decisions/$adrId"
              params={{ adrId: part }}
              className="font-mono text-primary-glow underline-offset-2 hover:underline"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith("OQ-")) {
          return (
            <Link
              key={i}
              to="/questions"
              hash={part}
              className="font-mono text-primary-glow underline-offset-2 hover:underline"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith("#")) {
          return (
            <Link
              key={i}
              to="/stories"
              hash={part.slice(1)}
              className="font-mono text-primary-glow underline-offset-2 hover:underline"
            >
              {part}
            </Link>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

export function refLink(id: string): ReactNode {
  if (id.startsWith("ADR-")) {
    return (
      <Link
        to="/decisions/$adrId"
        params={{ adrId: id }}
        className="font-mono text-xs text-primary-glow underline-offset-2 hover:underline"
      >
        {id}
      </Link>
    );
  }
  if (id.startsWith("OQ-")) {
    return (
      <Link
        to="/questions"
        hash={id}
        className="font-mono text-xs text-primary-glow underline-offset-2 hover:underline"
      >
        {id}
      </Link>
    );
  }
  return (
    <Link
      to="/stories"
      hash={id}
      className="font-mono text-xs text-primary-glow underline-offset-2 hover:underline"
    >
      #{id}
    </Link>
  );
}
