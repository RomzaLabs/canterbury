"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionSecret } from "@/auth/config";
import { readSession, SESSION_COOKIE } from "@/auth/session";
import { setRsvp } from "@/core/crew-nights";
import { getDb } from "@/db";
import type { RsvpStatus } from "@/db/schema";

/**
 * What the crew night panel's button posts to. Each is a Server Action: the
 * form posts without JavaScript and the action redirects back to the front
 * page, where the list and the button show the result. There is no message.
 *
 * An action can be posted to directly, from any address, by anyone. So who is
 * answering comes from the session cookie and never from the form, and
 * `setRsvp` checks on every post that they are a member and that the night is
 * the current one. A post it refuses ends on the front page like any other,
 * with nothing recorded.
 */

/**
 * Records the answer of whoever sent the request, for the night the form
 * names in `nightId`: the night their page showed.
 */
async function answer(form: FormData, status: RsvpStatus): Promise<never> {
  const seal = (await cookies()).get(SESSION_COOKIE)?.value;
  const discordId = seal ? await readSession(seal, sessionSecret()) : undefined;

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
