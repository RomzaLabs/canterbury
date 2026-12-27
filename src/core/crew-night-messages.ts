/**
 * What the bot says in Discord about a crew night, as plain data. The module
 * that talks to Discord turns it into a request, so nothing here knows how a
 * message is sent.
 *
 * A start goes into Discord's timestamp tags as Unix seconds. Discord shows a
 * tag in each reader's own time zone: `F` is the full date and time, and `R`
 * is how far off it is, as in "in 3 days", and `D` is the date alone.
 */

import type { RsvpStatus } from "@/db/schema";
import type { RsvpResult } from "./crew-nights";

/** A night's start as Discord's timestamp tags take it: Unix seconds. */
const unixSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** A button that opens an address. It sends nothing to the app. */
export interface LinkButton {
  label: string;
  url: string;
}

/**
 * A button that sends a press to the app. Discord hands `customId` back with
 * the press, so it says what was pressed. The style is its colour: `success`
 * is green and `secondary` is grey.
 */
export interface PressButton {
  label: string;
  style: "success" | "secondary";
  customId: string;
}

export type Button = LinkButton | PressButton;

/** A message for the bot to post. */
export interface BotMessage {
  content: string;
  /**
   * The Discord IDs the message may mention. Nobody else is pinged, whatever
   * the content holds.
   */
  mentions: string[];
  buttons: Button[];
}

/** How each answer is written in a button's ID. */
const ANSWERS = { IN: "in", OUT: "out" } as const satisfies Record<RsvpStatus, string>;

/** The ID of the button that gives this answer for this night: `rsvp:in:7`. */
const rsvpButtonId = (status: RsvpStatus, nightId: number) => `rsvp:${ANSWERS[status]}:${nightId}`;

/**
 * What a pressed button's ID says: the answer, and the row ID of the night it
 * is for. Undefined when the ID is not one `announcement` writes. The night
 * may still be one that has no row.
 */
export function rsvpPress(customId: string): { status: RsvpStatus; nightId: number } | undefined {
  const [, answer, night] = /^rsvp:(in|out):(\d+)$/.exec(customId) ?? [];
  if (answer === undefined) return undefined;

  return { status: answer === ANSWERS.IN ? "IN" : "OUT", nightId: Number(night) };
}

/**
 * The announcement of a night: when it starts and who hosts it. It mentions
 * the host and nobody else.
 *
 * Its buttons are "I’m in" and "Can’t make it", each naming the night by its
 * row ID, and then a link to the site at `siteUrl`.
 */
export function announcement(night: {
  nightId: number;
  startsAt: Date;
  hostDiscordId: string;
  siteUrl: string;
}): BotMessage {
  const start = unixSeconds(night.startsAt);

  return {
    content: `**Crew night** // <t:${start}:F> (<t:${start}:R>)\nHost: <@${night.hostDiscordId}>`,
    mentions: [night.hostDiscordId],
    buttons: [
      { label: "I’m in", style: "success", customId: rsvpButtonId("IN", night.nightId) },
      { label: "Can’t make it", style: "secondary", customId: rsvpButtonId("OUT", night.nightId) },
      { label: "Open purnkleen.com", url: night.siteUrl },
    ],
  };
}

/**
 * The host's call to a night: how far off its start is, then a mention of
 * each of these Discord IDs, in the order given. Nobody else can be pinged.
 * It has no buttons.
 */
export function ping(night: { startsAt: Date; discordIds: string[] }): BotMessage {
  const crew = night.discordIds.map((id) => `<@${id}>`).join(" ");

  return {
    content: `Crew night starts <t:${unixSeconds(night.startsAt)}:R>. ${crew}`,
    mentions: night.discordIds,
    buttons: [],
  };
}

/**
 * What the bot says back to someone who pressed an RSVP button, given what
 * `setRsvp` made of the press. Only the presser sees it.
 *
 * `over` covers a night that has no row as well: either way there is nothing
 * left to answer.
 *
 * Someone who is not linked is sent to the admin with the Discord ID
 * `contactId`, as a mention they can click. Nobody else sees the reply, so the
 * mention pings no one. With no ID it names Rommel in plain text.
 */
export function rsvpReply(status: RsvpStatus, result: RsvpResult, contactId?: string): string {
  if (!result.ok) {
    const contact = contactId === undefined ? "@rommel" : `<@${contactId}>`;
    return result.error === "not-member"
      ? `You’re not linked as an official member of the org. Please reach out to ${contact}.`
      : "This event already happened.";
  }

  const start = unixSeconds(result.night.startsAt);
  return status === "IN"
    ? `You’re in for crew night, <t:${start}:F>.`
    : `Got it. You’re out for crew night on <t:${start}:D>.`;
}
