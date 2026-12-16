import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { users, type User } from "@/db/schema";

/** The row of this Discord account, or undefined when it has none. */
export function findByDiscordId(db: Db, discordId: string): User | undefined {
  return db.select().from(users).where(eq(users.discordId, discordId)).get();
}
