import type { ReactNode } from "react";

/**
 * Card: the white-edged title card for prose. A top line, a title, a mono sub
 * line and body text. It is the only place the serif appears, so use it once
 * per screen, for the blurb or the charter.
 *
 * The border, padding and fill are EVA-UI's Episode Card. The type inside is
 * Pur N' Kleen's.
 *
 * Design system: project/components/Card/README.md.
 */

export interface CardProps {
  /** A short label above the title. */
  top?: ReactNode;
  /** One sentence. It is the card's heading. */
  title?: ReactNode;
  /** A mono line under the title, for a date or a reference. */
  sub?: ReactNode;
  className?: string;
  /** The body, as paragraphs. */
  children?: ReactNode;
}

export function Card({ top, title, sub, className, children }: CardProps) {
  return (
    <article className={className ? `eu-episode-card ${className}` : "eu-episode-card"}>
      {/* A single child, so the card's space-between leaves the text at the top. */}
      <div className="text-(--eu-ink)">
        {top != null ? (
          <div className="font-telop text-xs leading-none font-bold tracking-[0.08em] uppercase">
            {top}
          </div>
        ) : null}
        {title != null ? (
          <h2 className="font-mincho mt-2.5 text-[34px] leading-[1.15] font-extrabold tracking-[0.02em]">
            {title}
          </h2>
        ) : null}
        {sub != null ? (
          <div className="mt-2.5 font-mono text-[13px] leading-[1.3] text-(--eu-muted) uppercase">
            {sub}
          </div>
        ) : null}
        {children != null ? (
          <div className="mt-3.5 max-w-[70ch] font-serif text-[15px] leading-[1.65] [&>p]:mb-[1.25em] [&>p:last-child]:mb-0">
            {children}
          </div>
        ) : null}
      </div>
    </article>
  );
}
