import type { User } from "@/db/schema";

/**
 * Whether this person is in Pur N' Kleen: an admin has linked their Discord
 * account to an RSI handle as an affiliate or a main member. Takes what
 * `findByDiscordId` returns, so no row means no.
 */
export function isMember(user: Pick<User, "membership"> | undefined): boolean {
  return user !== undefined && user.membership !== "NONE";
}
