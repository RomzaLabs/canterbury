import { rsvpPress, rsvpReply } from "@/core/crew-night-messages";
import { setRsvp } from "@/core/crew-nights";
import type { Db } from "@/db";

/**
 * What the app answers when Discord calls it: Discord's own PING, and a press
 * of an RSVP button on the announcement. The answer goes back in the response
 * to the same request, so there is nothing to send afterwards.
 *
 * Whether the request came from Discord is checked before this is called.
 * Discord's reference:
 * https://docs.discord.com/developers/interactions/receiving-and-responding
 */

/** Discord's numbers for what it sends and what it takes back. */
const PING = 1;
const MESSAGE_COMPONENT = 3;
const PONG = 1;
const MESSAGE = 4;
/** Only the person who pressed the button sees the message. */
const EPHEMERAL = 64;

export type InteractionAnswer =
  { type: typeof PONG } | { type: typeof MESSAGE; data: { content: string; flags: number } };

/** `value[key]`, when `value` is an object that has it. */
function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/**
 * The answer to an interaction that arrived at `now`, or undefined when it is
 * not one the app takes.
 *
 * A press records the presser's answer through `setRsvp`, which decides
 * whether they are a member and whether the night is current. The reply says
 * what came of it, to the presser alone. The presser is the server member
 * Discord names, so a press from outside a server is not taken.
 *
 * `contactId` is the Discord ID of the admin that someone who is not linked
 * is sent to.
 */
export function answerInteraction(
  db: Db,
  interaction: unknown,
  now: Date,
  contactId?: string,
): InteractionAnswer | undefined {
  const type = field(interaction, "type");
  if (type === PING) return { type: PONG };
  if (type !== MESSAGE_COMPONENT) return undefined;

  const customId = field(field(interaction, "data"), "custom_id");
  const press = typeof customId === "string" ? rsvpPress(customId) : undefined;
  // A snowflake is a string of digits. As a number it has lost its last ones.
  const discordId = field(field(field(interaction, "member"), "user"), "id");
  if (press === undefined || typeof discordId !== "string") return undefined;

  const result = setRsvp(db, { ...press, discordId, source: "DISCORD" }, now);
  return {
    type: MESSAGE,
    data: { content: rsvpReply(press.status, result, contactId), flags: EPHEMERAL },
  };
}
