"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminIds, sessionSecret } from "@/auth/config";
import { readSession, SESSION_COOKIE } from "@/auth/session";
import { isAdmin } from "@/core/admin";
import { announceNight } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import type { User } from "@/db/schema";
import { ANNOUNCE_URL } from "./content";

/**
 * What the announce form posts to.
 *
 * An action can be posted to directly, from any address, by anyone. So it
 * checks for an admin itself, before it reads the form.
 */

/**
 * Why a night was not announced, for the form to say under the field it is
 * about.
 *
 * - `past`: the start is not later than now.
 * - `time`: the form held no start that can be read.
 */
export type AnnounceRefusal = "past" | "time";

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
 * Announces the next crew night, hosted by the admin who posted the form.
 *
 * The form posts `startsAt`, an instant in UTC. The browser made it from the
 * picked date and the typed time: only the browser knows the admin's time
 * zone. A time the browser could not read posts no instant.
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
  if (result.ok) redirect("/");
  if (result.error === "current") redirect(ANNOUNCE_URL);
  return result.error;
}
