/**
 * What the bot says in Discord about a crew night, as plain data. The module
 * that talks to Discord turns it into a request, so nothing here knows how a
 * message is sent.
 *
 * A start goes into Discord's timestamp tags as Unix seconds. Discord shows a
 * tag in each reader's own time zone: `F` is the full date and time, and `R`
 * is how far off it is, as in "in 3 days".
 */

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

/**
 * The announcement of a night: when it starts and who hosts it, with a button
 * to the site at `siteUrl`. It mentions the host and nobody else.
 */
export function announcement(night: {
  startsAt: Date;
  hostDiscordId: string;
  siteUrl: string;
}): BotMessage {
  const start = Math.floor(night.startsAt.getTime() / 1000);

  return {
    content: `**Crew night** // <t:${start}:F> (<t:${start}:R>)\nHost: <@${night.hostDiscordId}>`,
    mentions: [night.hostDiscordId],
    buttons: [{ label: "Open purnkleen.com", url: night.siteUrl }],
  };
}
