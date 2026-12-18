"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isAdminSession } from "@/auth/admin-gate";
import { adminIds, sessionSecret } from "@/auth/config";
import { SESSION_COOKIE } from "@/auth/session";
import {
  addByDiscordId,
  linkUser,
  setMembership,
  unlinkUser,
  type AddResult,
  type MemberKind,
} from "@/core/users";
import { getDb } from "@/db";
import { ADD_FORM, noticeUrl } from "./notice";

/**
 * What the forms on the admin page post to. Each is a Server Action: the form
 * posts without JavaScript, the action redirects back to `/admin`, and the
 * page builds its message from the query string.
 *
 * An action can be posted to directly, from any address, by anyone. So each
 * one checks for an admin itself, before it reads the form.
 */

/** The admin page with nothing to say. */
const ADMIN_PAGE = "/admin";

/**
 * Ends the action with the not-found page unless an admin sent the request,
 * as the proxy does for the page itself. It reads the session cookie and
 * `ADMIN_DISCORD_IDS`, not the database.
 */
async function requireAdmin(): Promise<void> {
  const seal = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await isAdminSession(seal, sessionSecret, adminIds))) notFound();
}

/** A text field of the form, or "" when it is missing. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** The membership the form chose, or undefined when it is neither. */
function memberKind(form: FormData): MemberKind | undefined {
  const value = text(form, "membership");
  return value === "MAIN" || value === "AFFILIATE" ? value : undefined;
}

/**
 * Where a link ended up: the linked message, or the error on the form it came
 * from, with what was typed. A form the page never offers, for an account
 * with no row, gets the plain page.
 */
function afterLink(result: AddResult, typed: { target: string; id: string; handle: string }) {
  if (result.ok) return noticeUrl({ kind: "linked", discordId: result.user.discordId });
  if (result.error === "missing") return ADMIN_PAGE;
  return noticeUrl({ kind: "error", error: result.error, ...typed, handle: typed.handle.trim() });
}

/** Links an unlinked account to the RSI handle typed on its row. */
export async function linkMember(form: FormData): Promise<void> {
  await requireAdmin();

  const discordId = text(form, "discordId");
  const handle = text(form, "handle");
  const membership = memberKind(form);
  // The form's choice always posts one of the two.
  if (membership === undefined) redirect(ADMIN_PAGE);

  const result = linkUser(getDb(), { discordId, handle, membership }, new Date());
  redirect(afterLink(result, { target: discordId, id: "", handle }));
}

/**
 * Takes member status from a member. The members table shows the result, so
 * there is no message.
 */
export async function unlinkMember(form: FormData): Promise<void> {
  await requireAdmin();

  unlinkUser(getDb(), text(form, "discordId"));
  redirect(ADMIN_PAGE);
}

/**
 * Switches a member between main and affiliate. The members table shows the
 * result, so there is no message.
 */
export async function changeMembership(form: FormData): Promise<void> {
  await requireAdmin();

  const membership = memberKind(form);
  if (membership !== undefined) setMembership(getDb(), text(form, "discordId"), membership);
  redirect(ADMIN_PAGE);
}

/** Makes a member of an account by its Discord ID, before its first login. */
export async function addMember(form: FormData): Promise<void> {
  await requireAdmin();

  const discordId = text(form, "discordId");
  const handle = text(form, "handle");
  const membership = memberKind(form);
  // The form's choice always posts one of the two.
  if (membership === undefined) redirect(ADMIN_PAGE);

  const result = addByDiscordId(getDb(), { discordId, handle, membership }, new Date());
  redirect(afterLink(result, { target: ADD_FORM, id: discordId, handle }));
}
