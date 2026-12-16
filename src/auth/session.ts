import { sealData, unsealData } from "iron-session";

/**
 * The session is one sealed cookie that holds the Discord ID and nothing
 * else. The name, the membership and the admin rights are read from the
 * `users` row on every request, so they are never stale.
 */

export const SESSION_COOKIE = "pnk_session";

/** How long a login lasts: the cookie's max-age and the seal's own expiry. */
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

interface SessionData {
  discordId: string;
}

/** The cookie value for a logged-in Discord account. */
export function sealSession(discordId: string, secret: string): Promise<string> {
  const data: SessionData = { discordId };
  return sealData(data, { password: secret, ttl: SESSION_TTL_SECONDS });
}

/**
 * The Discord ID inside a cookie value, or undefined when the value is
 * tampered with, sealed with another secret, expired or not a seal at all.
 * Every one of those is an ordinary logged-out visitor, never an error.
 */
export async function readSession(seal: string, secret: string): Promise<string | undefined> {
  try {
    const data = await unsealData<Partial<SessionData>>(seal, {
      password: secret,
      ttl: SESSION_TTL_SECONDS,
    });
    return typeof data.discordId === "string" ? data.discordId : undefined;
  } catch {
    return undefined;
  }
}
