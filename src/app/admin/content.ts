/**
 * Every word and link on the admin page. Edit the copy here, not in the
 * components that lay it out.
 */

export const ADMIN = {
  title: "Admin // Members",
  intro:
    "The RSI org page decides who is a member. Check the roster, then link each Discord account to its RSI handle.",
  roster: "Check the RSI roster",
  rosterUrl: "https://robertsspaceindustries.com/en/orgs/PNK/members",
} as const;

/** What stands in for the Discord name of an account that has never logged in. */
export const idLabel = (discordId: string) => `ID ${discordId}`;

/** The Discord accounts no admin has linked yet. */
export const UNLINKED = {
  title: (count: number) => `Unlinked // ${count}`,
  empty: "Nobody is waiting to be linked.",
  /** `when` is a time already written out, as in "2026-12-14 21:07 UTC". */
  lastLogin: (when: string) => `Last login ${when}`,
  neverLoggedIn: "Never logged in",
} as const;

/** Everyone an admin has linked to an RSI handle. */
export const MEMBERS = {
  title: (count: number) => `Members // ${count}`,
  empty: "Nobody is linked yet.",
  handle: "RSI handle",
  name: "Discord name",
  membership: "Membership",
  main: "Main",
  affiliate: "Affiliate",
  note: "Unlinking removes member status and keeps the person’s record. Link them again at any time.",
} as const;

/** A member's public page on RSI. */
export const citizenUrl = (handle: string) =>
  `https://robertsspaceindustries.com/en/citizens/${encodeURIComponent(handle)}`;
