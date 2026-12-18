import { parseAdminIds } from "@/core/admin";

/**
 * The variables Discord login needs. Each is read when it is asked for, never
 * when this module loads, so `next build` and a visitor with no session
 * cookie need none of them.
 */

/** A variable Discord login needs is missing or unusable. */
export class AuthConfigError extends Error {
  override name = "AuthConfigError";
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new AuthConfigError(
      `${name} is not set. The README's "Discord application" section says where it comes from.`,
    );
  }
  return value;
}

/** The site's one public origin. Redirects and the Discord return URL start here. */
export function appUrl(): URL {
  const value = required("APP_URL");
  if (!URL.canParse(value)) {
    throw new AuthConfigError(
      `APP_URL is not a URL: it needs its scheme, as in https://purnkleen.com.`,
    );
  }
  return new URL(value);
}

/** Whether cookies get the Secure flag. Off for http://localhost, where Safari would drop them. */
export function secureCookies(): boolean {
  return appUrl().protocol === "https:";
}

export function discordClientId(): string {
  return required("DISCORD_CLIENT_ID");
}

export function discordClientSecret(): string {
  return required("DISCORD_CLIENT_SECRET");
}

/** Seals the session cookie. Changing it logs everyone out. */
export function sessionSecret(): string {
  return required("SESSION_SECRET");
}

/** The Discord IDs of the admins. Never required: unset means nobody is an admin. */
export function adminIds(): ReadonlySet<string> {
  return parseAdminIds(process.env.ADMIN_DISCORD_IDS);
}
