import { isAdmin } from "@/core/admin";
import { isMember } from "@/core/membership";
import { findByDiscordId } from "@/core/users";
import type { Db } from "@/db";
import { readSession } from "./session";

/** The logged-in person, as much of them as a page shows. */
export interface Viewer {
  /** The ID of their `users` row. It is how a page finds what is theirs. */
  userId: number;
  /** Their Discord display name, as of their last login. */
  name: string;
  member: boolean;
  /** Listed in `ADMIN_DISCORD_IDS`. Separate from being a member. */
  admin: boolean;
}

/**
 * Who a session cookie belongs to, or undefined for a logged-out visitor.
 *
 * The secret, the database and the admin list arrive as functions so that none
 * is touched until it is needed: a visitor with no cookie costs no secret and
 * no query.
 * The row is read every time, so linking or unlinking someone shows on their
 * next page load. A session whose row is gone counts as logged out.
 */
export async function findViewer(
  seal: string | undefined,
  secret: () => string,
  db: () => Db,
  adminIds: () => ReadonlySet<string>,
): Promise<Viewer | undefined> {
  if (!seal) return undefined;

  const discordId = await readSession(seal, secret());
  if (discordId === undefined) return undefined;

  const user = findByDiscordId(db(), discordId);
  if (user === undefined) return undefined;

  // Only a row an admin added by ID has no name, and it has never logged in.
  return {
    userId: user.id,
    name: user.discordName ?? "",
    member: isMember(user),
    admin: isAdmin(discordId, adminIds()),
  };
}
