import { parseAdminIds } from "@/core/admin";

/**
 * The variables the bot runs on: two it posts with, the key that proves a
 * button press came from Discord, and the admin list. Each is read when it is
 * asked for, never when this module loads, so `next build` needs none of them.
 */

/** The bot's token, and the org channel it posts to. */
export interface Bot {
  token: string;
  channelId: string;
}

/**
 * What the bot has to post with.
 *
 * - `off`: outside production, with no token. There is no bot, so nothing is
 *   posted and nothing has failed. The site can be worked on without Discord.
 * - `unset`: a variable the bot needs is missing. A post cannot go out, which
 *   counts as a post that failed.
 */
export type BotSettings = Bot | "off" | "unset";

export function botSettings(): BotSettings {
  const token = process.env.DISCORD_BOT_TOKEN;
  const channelId = process.env.DISCORD_CHANNEL_ID;

  if (!token) return process.env.NODE_ENV === "production" ? "unset" : "off";
  if (!channelId) return "unset";
  return { token, channelId };
}

/**
 * The application's public key, as the developer portal shows it: 64 hex
 * characters. Discord signs every button press with the private half.
 *
 * Undefined when it is not set. No press can be checked then, so none is
 * taken.
 */
export function publicKey(): string | undefined {
  return process.env.DISCORD_PUBLIC_KEY || undefined;
}

/**
 * The Discord ID of the admin a reply sends people to: the first one in
 * `ADMIN_DISCORD_IDS`. Undefined when the list is empty.
 */
export function contactId(): string | undefined {
  const [first] = parseAdminIds(process.env.ADMIN_DISCORD_IDS);
  return first;
}
