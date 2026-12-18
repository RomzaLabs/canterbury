import { and, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { users, type Membership, type User } from "@/db/schema";

/** What a member can be: every membership but `NONE`. */
export type MemberKind = Exclude<Membership, "NONE">;

/**
 * What linking an account to a handle came to. Nothing is changed unless it
 * is `ok`.
 *
 * - `empty`: the handle was blank.
 * - `taken`: another member holds the handle, in some letter case.
 * - `missing`: the account has no row. The admin page only offers accounts
 *   that have one.
 */
export type LinkResult =
  | { ok: true; user: User }
  | { ok: false; error: "empty" }
  | { ok: false; error: "taken"; holder: User }
  | { ok: false; error: "missing" };

/**
 * Records that this Discord account logged in at `now`. The first login
 * creates its row, unlinked. A later one updates the name and the login time
 * and leaves the handle and the membership alone: only an admin sets those.
 */
export function recordLogin(
  db: Db,
  login: { discordId: string; discordName: string },
  now: Date,
): void {
  db.insert(users)
    .values({ ...login, createdAt: now, lastLoginAt: now })
    .onConflictDoUpdate({
      target: users.discordId,
      set: { discordName: login.discordName, lastLoginAt: now },
    })
    .run();
}

/** The row of this Discord account, or undefined when it has none. */
export function findByDiscordId(db: Db, discordId: string): User | undefined {
  return db.select().from(users).where(eq(users.discordId, discordId)).get();
}

/**
 * The accounts no admin has linked, for the admin page: the newest login
 * first, `limit` at most. A row an admin added by ID has never logged in, and
 * comes after every row that has.
 */
export function listUnlinked(db: Db, limit: number): User[] {
  return db
    .select()
    .from(users)
    .where(eq(users.membership, "NONE"))
    .orderBy(sql`${users.lastLoginAt} desc nulls last`)
    .limit(limit)
    .all();
}

/**
 * Everyone an admin has linked, main members and affiliates alike, for the
 * admin page. Sorted by RSI handle whatever its letter case, which is also how
 * the table keeps handles unique.
 */
export function listMembers(db: Db): User[] {
  return db
    .select()
    .from(users)
    .where(ne(users.membership, "NONE"))
    .orderBy(sql`lower(${users.rsiHandle})`)
    .all();
}

/**
 * The member who holds this RSI handle, whatever its letter case, or
 * undefined. An unlinked account that kept the handle does not hold it.
 */
export function findMemberByHandle(db: Db, handle: string): User | undefined {
  return db
    .select()
    .from(users)
    .where(and(ne(users.membership, "NONE"), sql`lower(${users.rsiHandle}) = lower(${handle})`))
    .get();
}

/**
 * Makes this Discord account a member under an RSI handle, at `now`. An admin
 * does this after checking the RSI roster. The handle is trimmed, and linking
 * a member again changes their handle and membership.
 *
 * The check and the write cannot be split by another request: the driver is
 * synchronous and nothing here awaits.
 */
export function linkUser(
  db: Db,
  link: { discordId: string; handle: string; membership: MemberKind },
  now: Date,
): LinkResult {
  const handle = link.handle.trim();
  if (handle === "") return { ok: false, error: "empty" };

  const user = findByDiscordId(db, link.discordId);
  if (user === undefined) return { ok: false, error: "missing" };

  const holder = findMemberByHandle(db, handle);
  if (holder !== undefined && holder.id !== user.id) return { ok: false, error: "taken", holder };

  const linked = db
    .update(users)
    .set({ rsiHandle: handle, membership: link.membership, linkedAt: now })
    .where(eq(users.id, user.id))
    .returning()
    .get();
  return { ok: true, user: linked };
}

/**
 * Takes member status from this Discord account. The row and its handle stay,
 * so the account goes back to the unlinked list with the handle to hand, and
 * the handle is free for another account.
 */
export function unlinkUser(db: Db, discordId: string): void {
  db.update(users).set({ membership: "NONE" }).where(eq(users.discordId, discordId)).run();
}

/**
 * Switches a member between main and affiliate. Only a member is switched: an
 * unlinked account has no handle to be a member under, and becomes one through
 * `linkUser`.
 */
export function setMembership(db: Db, discordId: string, membership: MemberKind): void {
  db.update(users)
    .set({ membership })
    .where(and(eq(users.discordId, discordId), ne(users.membership, "NONE")))
    .run();
}

/** A Discord ID is a snowflake: digits only. Today's are 17 to 19 long. */
const DISCORD_ID = /^\d{17,20}$/;

/** As `LinkResult`, and `bad-id` when the Discord ID is not 17 to 20 digits. */
export type AddResult = LinkResult | { ok: false; error: "bad-id" };

/**
 * Makes a member of a Discord account by its ID, for setting someone up
 * before their first login. An account that has no row gets one, with no name
 * until that login; one that has a row is linked as `linkUser` would.
 *
 * Nothing is added when the ID is wrong or the handle is blank or taken, so a
 * mistyped form leaves no row behind.
 */
export function addByDiscordId(
  db: Db,
  add: { discordId: string; handle: string; membership: MemberKind },
  now: Date,
): AddResult {
  if (!DISCORD_ID.test(add.discordId)) return { ok: false, error: "bad-id" };

  const handle = add.handle.trim();
  if (handle === "") return { ok: false, error: "empty" };

  const holder = findMemberByHandle(db, handle);
  if (holder !== undefined && holder.discordId !== add.discordId) {
    return { ok: false, error: "taken", holder };
  }

  db.insert(users).values({ discordId: add.discordId, createdAt: now }).onConflictDoNothing().run();
  return linkUser(db, add, now);
}
