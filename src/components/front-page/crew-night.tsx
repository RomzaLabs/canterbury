import { io } from "next/cache";
import { cantMakeIt, imIn } from "@/app/actions";
import { ANNOUNCE, ANNOUNCE_URL } from "@/app/admin/crew-night/content";
import { CREW_NIGHT } from "@/app/content";
import { getViewer } from "@/auth/current";
import type { Viewer } from "@/auth/viewer";
import { Button, Frame } from "@/components/pnk";
import { currentNight, hasStarted, hostName, listIn } from "@/core/crew-nights";
import { getDb, type Db } from "@/db";
import { NightClock } from "./night-clock";
import { PingCrew } from "./ping-crew";

/**
 * The crew night panel: one Frame across the top of the front page. It says
 * when the next night is, or that none is posted. Its buttons: a member's
 * answer to the night, the host's "Ping the crew", and the admin's way to the
 * announce form while no night is posted.
 */

/** What the panel shows of a night. */
export interface CrewNightSummary {
  /** The night's row ID. An answer names the night it is for. */
  id: number;
  /** The start, as an ISO instant in UTC. The browser puts it in the viewer's zone. */
  startsAt: string;
  /** The name the host goes by. */
  host: string;
  /** How many members are in. */
  inCount: number;
  /**
   * The RSI handles of the members who are in, in the order to list them.
   * Left out for a viewer who is not a member, who sees the count alone: RSI
   * lets a member hide their org, and a public list would show it.
   */
  handles?: string[];
  /**
   * Whether the viewer is in. Not having answered and "can't make it" are both
   * false. Left out for a viewer who is not a member, who cannot answer.
   */
  viewerIn?: boolean;
  /**
   * Whether the viewer, who hosts the night, can ping the crew now: someone is
   * in and the night has not started. Left out for everyone but the host.
   */
  canPing?: boolean;
}

/**
 * What the panel shows `viewer` at `now`, or undefined when the next night is
 * not posted.
 *
 * Only a member is given the handles and whether they are in themselves, and
 * only the night's host is given whether a ping can go out. The host need not
 * be a member. Nobody is given a Discord ID: the list comes out of the database with them,
 * and they stop here.
 */
export function readCrewNight(
  db: Db,
  now: Date,
  viewer: Viewer | undefined,
): CrewNightSummary | undefined {
  const night = currentNight(db, now);
  if (night === undefined) return undefined;

  const members = listIn(db, night.id);
  const summary: CrewNightSummary = {
    id: night.id,
    startsAt: night.startsAt.toISOString(),
    host: hostName(db, night),
    inCount: members.length,
  };
  if (viewer?.member) {
    summary.handles = members.map((member) => member.rsiHandle ?? "");
    summary.viewerIn = members.some((member) => member.id === viewer.userId);
  }
  if (viewer !== undefined && viewer.userId === night.hostUserId) {
    summary.canPing = members.length > 0 && !hasStarted(night, now);
  }
  return summary;
}

/** The panel spans both columns of the front page's grid. */
const PANEL = "col-span-full min-w-0";

/** One line of mono text. It keeps its height when it is empty. */
const LINE = "min-h-[1.4em] font-mono text-[13px] leading-[1.4] text-(--eu-ink)";

/**
 * The panel for a night, or for no night when the next one is not posted.
 * `admin` adds the way to the announce form beside the not-posted sentence.
 *
 * A member gets one button for a night: "I’m in" until they are in, and
 * "Can’t make it" after. It is a form that posts a Server Action, so it works
 * without JavaScript. From lg up it sits to the right of the list. Below that
 * it takes the full width under the list.
 *
 * The night's host gets "Ping the crew" after it, or alone when they are not
 * a member. `PingCrew` draws the two side by side from lg up, and one under
 * the other below that.
 */
export function CrewNightView({
  night,
  admin = false,
}: {
  night: CrewNightSummary | undefined;
  admin?: boolean;
}) {
  if (night === undefined) {
    return (
      <Frame title={CREW_NIGHT.title} className={PANEL}>
        {admin ? (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
            <p className={LINE}>{CREW_NIGHT.notPosted}</p>
            <Button variant="secondary" href={ANNOUNCE_URL}>
              {ANNOUNCE.link}
            </Button>
          </div>
        ) : (
          <p className={LINE}>{CREW_NIGHT.notPosted}</p>
        )}
      </Frame>
    );
  }

  const rsvp =
    night.viewerIn !== undefined ? (
      // Beside the host's ping, the wrapper they share takes the full width instead.
      <form
        action={night.viewerIn ? cantMakeIt : imIn}
        className={night.canPing === undefined ? "max-lg:basis-full" : undefined}
      >
        <input type="hidden" name="nightId" value={night.id} />
        <Button
          type="submit"
          variant={night.viewerIn ? "secondary" : "primary"}
          className="max-lg:w-full"
        >
          {night.viewerIn ? CREW_NIGHT.cantMakeIt : CREW_NIGHT.imIn}
        </Button>
      </form>
    ) : null;

  return (
    <Frame title={CREW_NIGHT.title} className={PANEL}>
      <div className="flex flex-col gap-3.5">
        <NightClock startsAt={night.startsAt} host={night.host} />
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-(--eu-border-soft) pt-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-2">
            <span className="eu-field-label">{`${CREW_NIGHT.inLabel} // ${night.inCount}`}</span>
            {night.handles !== undefined && night.handles.length > 0 ? (
              <ul className="flex flex-wrap gap-x-5 gap-y-[5px]">
                {night.handles.map((handle) => (
                  // A handle is as its member typed it, so it is not uppercased.
                  <li key={handle} className="font-mono text-[15px] leading-[1.3] text-(--eu-ink)">
                    {handle}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {night.canPing === undefined ? rsvp : <PingCrew canPing={night.canPing}>{rsvp}</PingCrew>}
        </div>
      </div>
    </Frame>
  );
}

/**
 * The panel for the person behind this request, as of now. It reads the
 * session and the database on every request, so it must sit inside
 * `<Suspense>`, with `CrewNightFallback` in its place until it arrives.
 *
 * `io()` keeps the clock and the database read out of every prerender.
 */
export async function CrewNight() {
  const viewer = await getViewer();
  await io();
  return <CrewNightView night={readCrewNight(getDb(), new Date(), viewer)} admin={viewer?.admin} />;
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
