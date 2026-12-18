import { findByDiscordId, findMemberByHandle, type MemberKind } from "@/core/users";
import type { Db } from "@/db";
import type { User } from "@/db/schema";
import { idLabel } from "./content";

/**
 * What an admin action leaves for the admin page to say. An action ends by
 * redirecting to `/admin` with a notice in the query string, and the page
 * reads it back, so nothing here needs JavaScript or a cookie.
 *
 * A notice names things, it never holds a sentence: the Discord ID of who was
 * linked, which form an error belongs to and what was typed into it. The page
 * looks the names up and writes the message itself, so an address someone
 * made up cannot put words on the page.
 */

/** In place of a Discord ID, for an error on the "Add by Discord ID" form. */
export const ADD_FORM = "add";

export type NoticeError = "empty" | "taken" | "bad-id";

export type Notice =
  /** This account was just linked. */
  | { kind: "linked"; discordId: string }
  /**
   * A form was not accepted. `target` is the Discord ID of the unlinked row it
   * was, or `ADD_FORM`. `handle` and `id` are what was typed, so the form can
   * show them again; `id` is the add form's Discord ID field and is empty for
   * a row.
   */
  | { kind: "error"; error: NoticeError; target: string; id: string; handle: string };

const ERRORS: readonly string[] = ["empty", "taken", "bad-id"] satisfies NoticeError[];

/** The address an action redirects to, for the page to show this notice. */
export function noticeUrl(notice: Notice): string {
  const query = new URLSearchParams();
  if (notice.kind === "linked") {
    query.set("linked", notice.discordId);
  } else {
    query.set("error", notice.error);
    query.set("for", notice.target);
    if (notice.id !== "") query.set("id", notice.id);
    if (notice.handle !== "") query.set("handle", notice.handle);
  }
  return `/admin?${query}`;
}

type Query = Record<string, string | string[] | undefined>;

/** One value of the query string, or "" when it is missing or given twice. */
function one(query: Query, name: string): string {
  const value = query[name];
  return typeof value === "string" ? value : "";
}

/**
 * The notice in the admin page's query string, or undefined when there is
 * none or it makes no sense. Anyone can type an address, so nothing is
 * trusted: a notice that no action would have written reads as none.
 */
export function readNotice(query: Query): Notice | undefined {
  const linked = one(query, "linked");
  if (linked !== "") return { kind: "linked", discordId: linked };

  const error = one(query, "error");
  const target = one(query, "for");
  if (!ERRORS.includes(error) || target === "") return undefined;

  const notice = {
    kind: "error",
    error: error as NoticeError,
    target,
    id: one(query, "id"),
    handle: one(query, "handle"),
  } as const;

  // Only the add form has an ID field, and a taken handle is always a typed one.
  if (notice.error === "bad-id" && target !== ADD_FORM) return undefined;
  if (notice.error === "taken" && notice.handle === "") return undefined;
  return notice;
}

/** A notice with the names the page needs to write its message. */
export type ResolvedNotice =
  | { kind: "linked"; name: string; handle: string; membership: MemberKind }
  | {
      kind: "error";
      error: Exclude<NoticeError, "taken">;
      target: string;
      id: string;
      handle: string;
    }
  /** `holder` is the name of the member who has the handle. */
  | { kind: "error"; error: "taken"; target: string; id: string; handle: string; holder: string };

/** A person's Discord name, or their ID when they have never logged in. */
const nameOf = (user: User) => user.discordName ?? idLabel(user.discordId);

/**
 * Looks up the names a notice refers to, as they are now. A notice that is no
 * longer true resolves to nothing: an address kept from earlier does not
 * announce a link that has since been undone, or a clash that is gone.
 */
export function resolveNotice(db: Db, notice: Notice | undefined): ResolvedNotice | undefined {
  if (notice === undefined) return undefined;

  if (notice.kind === "linked") {
    const user = findByDiscordId(db, notice.discordId);
    if (user === undefined || user.membership === "NONE" || user.rsiHandle === null) {
      return undefined;
    }
    return {
      kind: "linked",
      name: nameOf(user),
      handle: user.rsiHandle,
      membership: user.membership,
    };
  }

  if (notice.error !== "taken") return { ...notice, error: notice.error };

  const holder = findMemberByHandle(db, notice.handle);
  if (holder === undefined) return undefined;
  return { ...notice, error: "taken", holder: nameOf(holder) };
}
