import { CREW_NIGHT } from "@/app/content";
import { Frame } from "@/components/pnk";

/**
 * The crew night panel: one Frame across the top of the front page. It says
 * when the next night is, or that none is posted. It has no buttons.
 */

/** The panel spans both columns of the front page's grid. */
const PANEL = "col-span-full min-w-0";

/** One line of mono text. It keeps its height when it is empty. */
const LINE = "min-h-[1.4em] font-mono text-[13px] leading-[1.4] text-(--eu-ink)";

export function CrewNightView({ night }: { night: undefined }) {
  if (night !== undefined) return null;

  return (
    <Frame title={CREW_NIGHT.title} className={PANEL}>
      <p className={LINE}>{CREW_NIGHT.notPosted}</p>
    </Frame>
  );
}

/**
 * Holds the panel's place while the night is read: the frame at the height of
 * the not-posted state, with nothing in it. The design has no loading frame.
 */
export function CrewNightFallback() {
  return (
    <Frame title={CREW_NIGHT.title} className={PANEL}>
      <p className={LINE} />
    </Frame>
  );
}
