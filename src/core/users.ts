import { eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { users, type User } from "@/db/schema";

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
