/**
 * Every word and link on the front page and the not-found page. Edit the copy
 * here, not in the components that lay it out.
 */

export const HEADER = {
  logoAlt: "Pur & Kleen Company",
  name: "Pur N’ Kleen Company",
  label: "A worker-owned resources and trading co-op",
} as const;

/** The login group in the header and the banner under it. */
export const LOGIN = {
  logIn: "Log in with Discord",
  logOut: "Log out",
  admin: "Admin",
  member: "Member",
  notMember: "Not a member",
  notMemberBanner:
    "You’re logged in, but you’re not a Pur N’ Kleen member yet. Membership is by invitation from someone already in.",
  failedBanner:
    "Discord login was cancelled or didn’t go through. Nothing was saved. You can try again.",
} as const;

export const CARD = {
  title: "We do the work that keeps everyone else flying.",
  body: "Resources, trading, supply runs: the unglamorous jobs. No PvP, no mandatory ops, no drama. New or veteran, fly with the crew or run a load solo at 2am; both count. What we build belongs to the members: one member, one vote. We stay small on purpose, so you join by invitation from someone already in.",
} as const;

/** The page an unknown address gets: a Card, and a Frame around one Stat Tile. */
export const NOT_FOUND = {
  top: "Error 404",
  title: "Nothing at this address.",
  body: "The link may be old, or the address was typed wrong. Nothing is broken on your end.",
  back: "Back to the front page",
  frameTitle: "Address lookup",
  statusLabel: "Status",
  statusValue: "404",
  statusCaption: "NO PAGE AT THIS ADDRESS",
  requested: "Requested",
} as const;

export const ORG_FRAME_TITLE = "Organization // PNK";

export type OrgTileId =
  "commitment" | "rolePlay" | "language" | "activities" | "founded" | "membership";

export interface OrgTile {
  id: OrgTileId;
  label: string;
  value: string;
}

/** In desktop reading order. The frame decides where each one sits. */
export const ORG_TILES: readonly OrgTile[] = [
  { id: "commitment", label: "Commitment", value: "CASUAL" },
  { id: "rolePlay", label: "Role play", value: "NO" },
  { id: "language", label: "Language", value: "ENGLISH" },
  { id: "activities", label: "Activities", value: "RESOURCE AND TRADING" },
  { id: "founded", label: "Founded", value: "DEC 2945" },
  { id: "membership", label: "Membership", value: "BY INVITATION" },
];

/** Permanent invite to the Pur N' Kleen Discord server (133959356424257536). */
export const DISCORD_INVITE_URL = "https://discord.gg/QADycb2";

export interface FooterLink {
  label: string;
  href: string;
}

export const FOOTER_LINKS: readonly FooterLink[] = [
  { label: "Org page on RSI", href: "https://robertsspaceindustries.com/en/orgs/PNK" },
  { label: "Join our Discord", href: DISCORD_INVITE_URL },
  { label: "Star Citizen official site", href: "https://robertsspaceindustries.com/" },
];

export const FOOTER_NOTICE =
  "This is an unofficial Star Citizen fan site, not affiliated with the Cloud Imperium group of companies. All content on this site not authored by its host or users are property of their respective owners. The Pur N’ Kleen name comes from The Expanse; this site is not affiliated with or endorsed by the authors or publishers of those books.";

export const BADGE_ALT = "Made by the Community";
