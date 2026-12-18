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
