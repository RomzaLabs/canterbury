"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionSecret } from "@/auth/config";
import { readSession, SESSION_COOKIE } from "@/auth/session";
import { ping } from "@/core/crew-night-messages";
import { currentNight, hasStarted, listIn, setRsvp } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import type { RsvpStatus } from "@/db/schema";
import { botSettings } from "@/discord/config";
import { createMessage } from "@/discord/messages";

/**
 * What the crew night panel's buttons post to. Each is a Server Action, so
 * the form posts without JavaScript.
 *
 * An action can be posted to directly, from any address, by anyone. So who is
 * posting comes from the session cookie and never from the form, and every
 * post is checked again here on the server. A post that is refused ends on
 * the front page, with nothing recorded and nothing sent.
 */

/** The Discord ID of whoever sent the request. Undefined without a session. */
async function whoPosted(): Promise<string | undefined> {
  const seal = (await cookies()).get(SESSION_COOKIE)?.value;
  return seal ? readSession(seal, sessionSecret()) : undefined;
}

/**
 * Records the answer of whoever sent the request, for the night the form
 * names in `nightId`: the night their page showed. `setRsvp` checks that they
 * are a member and that the night is the current one.
 *
 * It ends on the front page, where the list and the button show the result.
 * There is no message.
 */
async function answer(form: FormData, status: RsvpStatus): Promise<never> {
  const discordId = await whoPosted();

  if (discordId !== undefined) {
    // An ID that cannot be read is no night's ID, and `setRsvp` refuses it as over.
    const nightId = Number(form.get("nightId"));
    setRsvp(getDb(), { nightId, discordId, status, source: "SITE" }, new Date());
  }
  redirect("/");
}

/** The member who posted the form is in for the night. */
export async function imIn(form: FormData): Promise<void> {
  await answer(form, "IN");
}

/** The member who posted the form cannot make the night. */
export async function cantMakeIt(form: FormData): Promise<void> {
  await answer(form, "OUT");
}

/**
 * What a press of "Ping the crew" came to, for the button to show.
 *
 * - `ok`: the bot mentioned `count` people in the org channel.
 * - Not `ok`: the bot's post failed, and nobody was pinged.
 */
export type PingResult = { ok: true; count: number } | { ok: false };

/**
 * Has the bot mention everyone who is in for the current night, in the org
 * channel. Only the night's host can: whoever sent the request must be the
 * account the night names as its host. It reads nothing from the form.
 *
 * Nothing is sent for anyone else, for a night that has started, or when
 * nobody is in. Those posts end on the front page, which shows how things
 * stand. The panel offers none of them: its button is not there or is
 * disabled.
 *
 * There is no limit per night. Each post that gets this far pings once.
 * Outside production, with no bot token, nothing is posted and the answer is
 * the one a ping would give.
 */
export async function pingCrew(): Promise<PingResult> {
  const discordId = await whoPosted();
  const db = getDb();
  const now = new Date();

  const poster = discordId === undefined ? undefined : findByDiscordId(db, discordId);
  const night = currentNight(db, now);
  if (poster === undefined || night === undefined || night.hostUserId !== poster.id) redirect("/");
  if (hasStarted(night, now)) redirect("/");

  const crew = listIn(db, night.id).map((member) => member.discordId);
  if (crew.length === 0) redirect("/");

  const bot = botSettings();
  if (bot === "off") return { ok: true, count: crew.length };
  if (bot === "unset") {
    console.error("discord post: DISCORD_BOT_TOKEN or DISCORD_CHANNEL_ID is not set");
    return { ok: false };
  }

  const messageId = await createMessage(bot, ping({ startsAt: night.startsAt, discordIds: crew }));
  return messageId === undefined ? { ok: false } : { ok: true, count: crew.length };
}
