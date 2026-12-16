import { useId, type ReactNode } from "react";
import "@/components/evangelion/styles/evangelion-sync.css";

/**
 * Frame: the gold-edged panel every readout sits in, with an optional head
 * holding a title and a Status Plate pushed to the right. One idea per frame;
 * never nest one inside another.
 *
 * It is the root and head of EVA-UI's Sync Block, which EVA-UI ships only
 * inside that block.
 *
 * Design system: project/components/Frame/README.md.
 */

export interface FrameProps {
  /** Names the frame. It is a heading, so keep it to a few words. */
  title?: ReactNode;
  /** A Status Plate. It sits at the right end of the head. */
  plate?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function Frame({ title, plate, className, children }: FrameProps) {
  const titleId = useId();
  const hasTitle = title != null;

  return (
    <section
      className={className ? `eu-sync ${className}` : "eu-sync"}
      aria-labelledby={hasTitle ? titleId : undefined}
    >
      {hasTitle || plate != null ? (
        <header className="eu-sync-head">
          {hasTitle ? (
            <h2
              id={titleId}
              className="font-telop text-[15px] leading-none font-bold tracking-[0.08em] whitespace-nowrap text-(--eu-accent) uppercase"
            >
              {title}
            </h2>
          ) : null}
          {plate}
        </header>
      ) : null}
      <div className="p-3.5">{children}</div>
    </section>
  );
}
