/**
 * The two variables the bot posts with. Each is read when it is asked for,
 * never when this module loads, so `next build` needs neither.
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
