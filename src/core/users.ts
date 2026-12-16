import { eq } from "drizzle-orm";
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
