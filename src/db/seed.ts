import { announceNight, setRsvp } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import type { Db } from "./index";
import { users, type Membership, type RsvpStatus } from "./schema";

/**
 * Fake accounts for a local database, so the admin page can be seen with
 * people other than the developer: the sample people of the admin design. Run
 * it with `pnpm db:seed`. It is the only way in for test accounts; there is no
 * dev-only login.
 *
 * The same command adds one crew night that some of them have answered.
 */

interface SeedUser {
  discordId: string;
  /** Left out for an account an admin added by ID, which has never logged in. */
  name?: string;
  handle?: string;
  membership?: Membership;
  /** How long before `now` the account last logged in. Needs a name. */
  hoursSinceLogin?: number;
}

/** A member who has logged in. */
const member = (
  discordId: string,
  name: string,
  handle: string,
  membership: Membership,
  hoursSinceLogin: number,
): SeedUser => ({ discordId, name, handle, membership, hoursSinceLogin });

/** Kell Ashgrove, who hosts the seeded night when no admin has a row. */
const KELL = "500000000000000001";

const PEOPLE: readonly SeedUser[] = [
  // Waiting to be linked. The last one never logged in.
  { discordId: "1187345920441128963", name: "Tessa Okoro", hoursSinceLogin: 15 },
  { discordId: "902214467310592041", name: "Deshawn Pruitt", hoursSinceLogin: 152 },
  { discordId: "733000111222333441" },

  // Members. The last one never logged in.
  member(KELL, "Kell Ashgrove", "Ashgrove_Kell", "MAIN", 2),
  member("500000000000000002", "Mara Lindqvist", "Corvid_Halloran", "MAIN", 30),
  member("500000000000000003", "Owen Tarkington", "DustyManifest", "AFFILIATE", 70),
  member("500000000000000004", "Jun Fennimore", "Fennimore_J", "MAIN", 8),
  member("500000000000000005", "Paloma Reyes", "Hollow_Reyes", "MAIN", 400),
  member("500000000000000006", "Chidi Abara", "Kestrel_Abara", "AFFILIATE", 26),
  member("500000000000000007", "Annika Voss", "Quillon_Voss", "MAIN", 5),
  member("500000000000000008", "Hiro Ito", "Saltmarsh_Ito", "AFFILIATE", 96),
  { discordId: "733000111222333442", handle: "Wren_Adeyemi", membership: "AFFILIATE" },
];

/**
 * Who has answered the seeded night, by RSI handle. The four who are in are
 * the ones in the crew night design.
 */
const ANSWERS: Readonly<Record<string, RsvpStatus>> = {
  Ashgrove_Kell: "IN",
  Corvid_Halloran: "IN",
  DustyManifest: "OUT",
  Fennimore_J: "IN",
  Quillon_Voss: "IN",
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Every fake account was first seen a month before `now`. */
const MONTH = 30 * DAY;

/**
 * Adds the fake accounts to `db` and returns how many were new. An account
 * that is already there, or whose handle a member already holds, is left as
 * it is, so running it twice changes nothing.
 *
 * It refuses to run when `NODE_ENV` is `production`.
 */
export function seedUsers(db: Db, now: Date): number {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The seed is for a local database. It does not run in production.");
  }

  const createdAt = new Date(now.getTime() - MONTH);
  const result = db
    .insert(users)
    .values(
      PEOPLE.map((person) => ({
        discordId: person.discordId,
        discordName: person.name,
        rsiHandle: person.handle,
        membership: person.membership ?? "NONE",
        createdAt,
        lastLoginAt:
          person.hoursSinceLogin === undefined
            ? undefined
            : new Date(now.getTime() - person.hoursSinceLogin * HOUR),
        linkedAt: person.membership === undefined ? undefined : createdAt,
      })),
    )
    .onConflictDoNothing()
    .run();

  return result.changes;
}

/**
 * Announces one crew night, 6 days after `now`, with four of the fake members
 * in and one out, and returns whether it did. Run `seedUsers` first.
 *
 * The host is the first of `adminIds` that has a row, so a developer who is an
 * admin sees the host's panel. With no such account it is Kell Ashgrove.
 *
 * It goes through `announceNight`, so it adds nothing while a night is
 * current: running it twice leaves one night.
 */
export function seedCrewNight(db: Db, now: Date, adminIds: ReadonlySet<string>): boolean {
  const host = [...adminIds, KELL]
    .map((discordId) => findByDiscordId(db, discordId))
    .find((user) => user !== undefined);
  if (host === undefined) return false;

  const startsAt = new Date(now.getTime() + 6 * DAY);
  const result = announceNight(db, { startsAt, hostUserId: host.id }, now);
  if (!result.ok) return false;

  for (const person of PEOPLE) {
    const status = person.handle === undefined ? undefined : ANSWERS[person.handle];
    if (status === undefined) continue;
    setRsvp(
      db,
      { nightId: result.night.id, discordId: person.discordId, status, source: "SITE" },
      now,
    );
  }
  return true;
}
