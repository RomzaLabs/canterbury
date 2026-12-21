import { desc, gt } from "drizzle-orm";
import type { Db } from "@/db";
import { crewNights, type CrewNight } from "@/db/schema";

/**
 * Crew nights and their RSVPs. The website and the Discord endpoint both go
 * through these functions, so the rules are written once. Each takes the
 * database, and the time when a rule depends on it.
 */

/** How long after its start a night stays current. */
const CURRENT_FOR_MS = 4 * 60 * 60 * 1000;

/**
 * The night the site shows at `now`: the one with the latest start that is
 * less than 4 hours ago. Undefined means the next night is not posted.
 */
export function currentNight(db: Db, now: Date): CrewNight | undefined {
  return db
    .select()
    .from(crewNights)
    .where(gt(crewNights.startsAt, new Date(now.getTime() - CURRENT_FOR_MS)))
    .orderBy(desc(crewNights.startsAt))
    .limit(1)
    .get();
}

/**
 * The night with the latest start, however long ago it was, or undefined when
 * none has ever been announced. The announce form prefills from it.
 */
export function lastNight(db: Db): CrewNight | undefined {
  return db.select().from(crewNights).orderBy(desc(crewNights.startsAt)).limit(1).get();
}

/**
 * What announcing a night came to. Nothing is added unless it is `ok`.
 *
 * - `current`: a night is still current, and there is one at a time.
 * - `past`: the start is not later than `now`.
 */
export type AnnounceResult =
  { ok: true; night: CrewNight } | { ok: false; error: "current" } | { ok: false; error: "past" };

/**
 * Announces a night at `now`, hosted by the account with this row ID.
 *
 * The host must be an admin. The admin list is a variable, not a table, so
 * the caller checks that before it calls this.
 *
 * The check and the write cannot be split by another request: the driver is
 * synchronous and nothing here awaits.
 */
export function announceNight(
  db: Db,
  night: { startsAt: Date; hostUserId: number },
  now: Date,
): AnnounceResult {
  if (currentNight(db, now) !== undefined) return { ok: false, error: "current" };
  if (night.startsAt.getTime() <= now.getTime()) return { ok: false, error: "past" };

  const added = db
    .insert(crewNights)
    .values({ startsAt: night.startsAt, hostUserId: night.hostUserId, announcedAt: now })
    .returning()
    .get();
  return { ok: true, night: added };
}
