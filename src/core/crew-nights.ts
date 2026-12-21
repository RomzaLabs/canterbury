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
