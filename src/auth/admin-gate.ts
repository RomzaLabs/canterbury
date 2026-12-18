import { isAdmin } from "@/core/admin";
import { readSession } from "./session";

/**
 * Whether a session cookie belongs to an admin. The proxy asks this before
 * `/admin` renders, so it reads no database: the cookie holds the Discord ID,
 * and `ADMIN_DISCORD_IDS` says which IDs are admins.
 *
 * The secret and the admin list arrive as functions so that neither is touched
 * until it is needed: a visitor with no cookie costs neither.
 */
export async function isAdminSession(
  seal: string | undefined,
  secret: () => string,
  adminIds: () => ReadonlySet<string>,
): Promise<boolean> {
  if (!seal) return false;

  const discordId = await readSession(seal, secret());
  if (discordId === undefined) return false;

  return isAdmin(discordId, adminIds());
}
