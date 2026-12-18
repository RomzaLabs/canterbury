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

/** The form on each unlinked row, and the same two controls on the add form. */
export const LINK = {
  handle: "RSI handle",
  /** An example of the format, not a real handle. */
  handlePlaceholder: "Handle_As_On_RSI",
  membership: "Membership",
  main: "Main",
  affiliate: "Affiliate",
  submit: "Link",
} as const;

/** Main or Affiliate, as the Membership choice posts and labels them. */
export const MEMBERSHIP_OPTIONS = [
  { value: "MAIN", label: LINK.main },
  { value: "AFFILIATE", label: LINK.affiliate },
];

/** Everyone an admin has linked to an RSI handle. */
export const MEMBERS = {
  title: (count: number) => `Members // ${count}`,
  empty: "Nobody is linked yet.",
  handle: "RSI handle",
  name: "Discord name",
  membership: "Membership",
  main: "Main",
  affiliate: "Affiliate",
  actions: "Actions",
  makeAffiliate: "Make affiliate",
  makeMain: "Make main",
  unlink: "Unlink",
  note: "Unlinking removes member status and keeps the person’s record. Link them again at any time.",
} as const;

/** The form that makes a member of someone who has not logged in yet. */
export const ADD = {
  title: "Add by Discord ID",
  intro: "For setting someone up before their first login.",
  id: "Discord ID",
  idPlaceholder: "17 to 19 digits",
  submit: "Add",
} as const;

/**
 * What the page says after a form is posted. Each has a label, the word or
 * two that names the state, and a sentence.
 */
export const MESSAGES = {
  linked: {
    label: "Linked",
    /** `name` is the Discord name, or `idLabel` for someone who never logged in. */
    text: (name: string, handle: string, membership: "MAIN" | "AFFILIATE") =>
      `${name} is now ${membership === "MAIN" ? "a main member" : "an affiliate"} as ${handle}. Unlink them below if that was a mistake.`,
  },
  taken: {
    label: "Already linked",
    text: (handle: string, holder: string) =>
      `${handle} belongs to ${holder}. Check the roster for the right handle, or unlink ${holder} first.`,
  },
  empty: {
    label: "Handle needed",
    text: "Type the RSI handle as it appears on the roster.",
  },
  badId: {
    label: "Check the ID",
    text: "A Discord ID is 17 to 19 digits.",
  },
} as const;

/** A member's public page on RSI. */
export const citizenUrl = (handle: string) =>
  `https://robertsspaceindustries.com/en/citizens/${encodeURIComponent(handle)}`;
