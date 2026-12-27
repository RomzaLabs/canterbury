import { and, desc, eq, gt, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  crewNightRsvps,
  crewNights,
  type CrewNight,
  type RsvpSource,
  type RsvpStatus,
  type User,
  users,
} from "@/db/schema";
import { isMember } from "./membership";
import { findByDiscordId } from "./users";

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
 * Whether a night has started by `now`. One that starts at this very instant
 * has. A night stays current for 4 hours after this.
 */
export function hasStarted(night: Pick<CrewNight, "startsAt">, now: Date): boolean {
  return night.startsAt.getTime() <= now.getTime();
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

/**
 * Records the ID of the message the bot posted for a night. A night has one
 * only once Discord has it.
 */
export function setDiscordMessageId(db: Db, nightId: number, messageId: string): void {
  db.update(crewNights)
    .set({ discordMessageId: messageId })
    .where(eq(crewNights.id, nightId))
    .run();
}

/**
 * Takes a night out, with every answer to it. Its one use is a night that is
 * seconds old and that Discord never heard about: announcing saves the night
 * before the bot posts it, and takes it out again when the post fails.
 *
 * The answers go first, because each one points at its night. Both go
 * together or not at all.
 */
export function removeNight(db: Db, nightId: number): void {
  db.transaction((tx) => {
    tx.delete(crewNightRsvps).where(eq(crewNightRsvps.nightId, nightId)).run();
    tx.delete(crewNights).where(eq(crewNights.id, nightId)).run();
  });
}

/**
 * The name a night's host goes by: their RSI handle when they are a member,
 * and their Discord name when no admin has linked them. An admin can announce
 * a night without being a member, and a host can be unlinked afterwards.
 */
export function hostName(db: Db, night: Pick<CrewNight, "hostUserId">): string {
  const host = db.select().from(users).where(eq(users.id, night.hostUserId)).get();
  const name = isMember(host) ? host?.rsiHandle : host?.discordName;
  return name ?? "";
}

/**
 * What an RSVP came to. Nothing is written unless it is `ok`, which comes
 * with the night that was answered: a reply in Discord names its start.
 *
 * - `not-member`: no admin has linked this Discord account, or it has no row.
 * - `over`: the night is not the current night.
 */
export type RsvpResult =
  | { ok: true; night: CrewNight }
  | { ok: false; error: "not-member" }
  | { ok: false; error: "over" };

/**
 * Records at `now` that the member with this Discord ID is in or out for a
 * night, and where the answer came from. One answer is kept per member per
 * night, so a new one overwrites the old.
 *
 * The website and a button in Discord both know the person by their Discord
 * ID. A night ID that has no row is `over` too.
 */
export function setRsvp(
  db: Db,
  rsvp: { nightId: number; discordId: string; status: RsvpStatus; source: RsvpSource },
  now: Date,
): RsvpResult {
  const user = findByDiscordId(db, rsvp.discordId);
  if (user === undefined || !isMember(user)) return { ok: false, error: "not-member" };

  const night = currentNight(db, now);
  if (night === undefined || night.id !== rsvp.nightId) return { ok: false, error: "over" };

  const answer = { status: rsvp.status, source: rsvp.source, updatedAt: now };
  db.insert(crewNightRsvps)
    .values({ nightId: rsvp.nightId, userId: user.id, ...answer })
    .onConflictDoUpdate({ target: [crewNightRsvps.nightId, crewNightRsvps.userId], set: answer })
    .run();
  return { ok: true, night };
}

/**
 * The members who are in for a night, sorted by RSI handle whatever its letter
 * case. Current members only: someone unlinked after answering is not listed,
 * and their answer stays in the table.
 *
 * The row ID is there so a page can tell which of them is its viewer. The
 * Discord ID is there for the bot's mention. It is private: a page shows the
 * handle and never passes the Discord ID to a component or into markup.
 */
export function listIn(db: Db, nightId: number): Pick<User, "id" | "rsiHandle" | "discordId">[] {
  return db
    .select({ id: users.id, rsiHandle: users.rsiHandle, discordId: users.discordId })
    .from(crewNightRsvps)
    .innerJoin(users, eq(users.id, crewNightRsvps.userId))
    .where(
      and(
        eq(crewNightRsvps.nightId, nightId),
        eq(crewNightRsvps.status, "IN"),
        ne(users.membership, "NONE"),
      ),
    )
    .orderBy(sql`lower(${users.rsiHandle})`)
    .all();
}
