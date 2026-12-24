import type { BotMessage } from "@/core/crew-night-messages";
import type { Bot } from "./config";

/**
 * The one request the bot makes, written out by hand: Discord's "create
 * message". There is no connection to hold open, so it works on a machine
 * that stops when it is idle.
 *
 * The address is fixed but for the channel, so the token can only ever go to
 * discord.com. Discord's reference:
 * https://docs.discord.com/developers/resources/message#create-message
 */

const API_URL = "https://discord.com/api/v10";

/** Discord asks every client to name itself, and may block one that does not. */
const USER_AGENT = "DiscordBot (https://purnkleen.com, 1)";

/** A post that Discord has not answered by now has failed. */
const TIMEOUT_MS = 5_000;

/** Discord's numbers for the parts of a message that hold a button. */
const ACTION_ROW = 1;
const BUTTON = 2;
const LINK_STYLE = 5;

/**
 * Posts a message to the org channel and answers with its ID. Undefined when
 * anything at all goes wrong, or when Discord takes longer than 5 seconds.
 * The caller treats that as a post that failed. Nothing is tried twice.
 *
 * Only the people in `mentions` can be pinged. The empty `parse` turns off
 * `@everyone`, roles and anyone else the content names.
 */
export async function createMessage(
  bot: Bot,
  message: BotMessage,
  fetcher: typeof fetch = fetch,
): Promise<string | undefined> {
  // A timer of our own, not AbortSignal.timeout: a test's clock can move it.
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(new Error("no answer in 5 seconds")), TIMEOUT_MS);

  try {
    const response = await fetcher(`${API_URL}/channels/${bot.channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${bot.token}`,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        content: message.content,
        allowed_mentions: { parse: [], users: message.mentions },
        components: [
          {
            type: ACTION_ROW,
            components: message.buttons.map((button) => ({
              type: BUTTON,
              style: LINK_STYLE,
              label: button.label,
              url: button.url,
            })),
          },
        ],
      }),
      signal: patience.signal,
    });
    if (!response.ok) return failed(`Discord answered ${response.status}`);

    const posted: unknown = await response.json();
    const id =
      typeof posted === "object" && posted !== null
        ? (posted as Record<string, unknown>).id
        : undefined;
    // A snowflake is a string of digits. As a number it would lose its last ones.
    if (typeof id !== "string" || !/^\d{1,20}$/.test(id)) {
      return failed("the answer held no message ID");
    }

    return id;
  } catch (error) {
    // Unreachable, out of time, or an answer that is not JSON.
    return failed(error instanceof Error ? error.message : "an unknown error");
  } finally {
    clearTimeout(timer);
  }
}

/** One log line for whoever looks into a post that did not go out. Never the token. */
function failed(reason: string): undefined {
  console.error(`discord post: ${reason}`);
  return undefined;
}
