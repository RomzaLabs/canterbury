"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminIds, appUrl, sessionSecret } from "@/auth/config";
import { readSession, SESSION_COOKIE } from "@/auth/session";
import { isAdmin } from "@/core/admin";
import { announcement } from "@/core/crew-night-messages";
import { announceNight, currentNight, removeNight, setDiscordMessageId } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import type { CrewNight, User } from "@/db/schema";
import { botSettings } from "@/discord/config";
import { createMessage, deleteMessage } from "@/discord/messages";
import { ANNOUNCE_URL } from "./content";

/**
 * What the forms on the announce page post to.
 *
 * An action can be posted to directly, from any address, by anyone. So each
 * one checks for an admin itself, before it does anything else.
 */

/**
 * Why a night was not announced, for the form to say.
 *
 * - `past`: the start is not later than now. Said under the date.
 * - `time`: the form held no start that can be read. Said under the time.
 * - `discord`: the bot's post to the org channel failed. Said above the fields.
 */
export type AnnounceRefusal = "past" | "time" | "discord";

/**
 * The `users` row of the admin who sent the request. Ends the action with the
 * not-found page for anyone else, as the proxy does for the page itself.
 */
async function requireAdmin(): Promise<User> {
  const seal = (await cookies()).get(SESSION_COOKIE)?.value;
  const discordId = seal ? await readSession(seal, sessionSecret()) : undefined;
  if (discordId === undefined || !isAdmin(discordId, adminIds())) notFound();

  // An admin's row is written when they log in, so only a row removed by hand is missing.
  const user = findByDiscordId(getDb(), discordId);
  if (user === undefined) notFound();
  return user;
}

/**
 * Has the bot post a night to the org channel. Answers with the message's ID,
 * `off` when there is no bot to post with, or undefined when the post failed.
 */
async function postToDiscord(night: CrewNight, host: User): Promise<string | "off" | undefined> {
  const bot = botSettings();
  if (bot === "off") return "off";
  if (bot === "unset") {
    console.error("discord post: DISCORD_BOT_TOKEN or DISCORD_CHANNEL_ID is not set");
    return undefined;
  }

  return createMessage(
    bot,
    announcement({
      nightId: night.id,
      startsAt: night.startsAt,
      hostDiscordId: host.discordId,
      siteUrl: appUrl().origin,
    }),
  );
}

/**
 * Announces the next crew night, hosted by the admin who posted the form.
 *
 * The form posts `startsAt`, an instant in UTC. The browser made it from the
 * picked date and the typed time: only the browser knows the admin's time
 * zone. A time the browser could not read posts no instant.
 *
 * Announcing is all or nothing. The night is saved first, because the message
 * is about a night that exists. Then the bot posts it to the org channel. If
 * the post fails, the night is taken out again, with any answer made in those
 * seconds, and the form says so: a night nobody in Discord heard about cannot
 * be posted again later. Outside production, with no bot token, the night is
 * kept and nothing is posted.
 *
 * When the night is announced, this ends on the front page, where the panel
 * shows it. While a night is current it ends back on the announce page, which
 * says so in place of its form. Any other refusal is returned for the form to
 * show.
 */
export async function announce(form: FormData): Promise<AnnounceRefusal> {
  const host = await requireAdmin();

  const posted = form.get("startsAt");
  const startsAt = new Date(typeof posted === "string" ? posted : "");
  if (Number.isNaN(startsAt.getTime())) return "time";

  const result = announceNight(getDb(), { startsAt, hostUserId: host.id }, new Date());
  if (!result.ok) {
    if (result.error === "current") redirect(ANNOUNCE_URL);
    return result.error;
  }

  const messageId = await postToDiscord(result.night, host);
  if (messageId === undefined) {
    removeNight(getDb(), result.night.id);
    return "discord";
  }
  if (messageId !== "off") setDiscordMessageId(getDb(), result.night.id, messageId);
  redirect("/");
}

/**
 * Why a night was not cancelled, for the page to say.
 *
 * - `discord`: the bot could not delete its post from the org channel.
 */
export type CancelRefusal = "discord";

/**
 * Has the bot delete a night's post from the org channel. True when the night
 * can go: its post is deleted, was gone already or never existed, or there is
 * no bot to delete with.
 */
async function deleteFromDiscord(night: CrewNight): Promise<boolean> {
  if (night.discordMessageId === null) return true;

  const bot = botSettings();
  if (bot === "off") return true;
  if (bot === "unset") {
    console.error("discord delete: DISCORD_BOT_TOKEN or DISCORD_CHANNEL_ID is not set");
    return false;
  }

  return deleteMessage(bot, night.discordMessageId);
}

/**
 * Cancels the current crew night, as if it was never announced. Any admin
 * can, host or not, and a night that has started can still be cancelled.
 *
 * It reads nothing from the form. A night's ID would not say which night the
 * admin saw: SQLite gives the next night the ID of one that was removed.
 *
 * Cancelling is all or nothing. The bot deletes its post first, because the
 * post's buttons must not outlive the night. If that fails, nothing is
 * removed and the page says so. Then the night goes, with every answer to it.
 *
 * It ends back on the announce page, which has its form again. With no
 * current night there is nothing to cancel, and it ends there too.
 */
export async function cancel(): Promise<CancelRefusal> {
  await requireAdmin();

  const night = currentNight(getDb(), new Date());
  if (night === undefined) redirect(ANNOUNCE_URL);

  if (!(await deleteFromDiscord(night))) return "discord";

  removeNight(getDb(), night.id);
  redirect(ANNOUNCE_URL);
}
