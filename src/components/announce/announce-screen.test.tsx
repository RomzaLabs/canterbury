import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { announceNight } from "@/core/crew-nights";
import { findByDiscordId, recordLogin } from "@/core/users";
import type { Db } from "@/db";
import { createTestDb } from "@/db/test-db";
import { AnnounceScreenView, readAnnounce } from "./announce-screen";

// The form imports the action, which reads cookies and the database.
vi.mock("@/app/admin/crew-night/actions", () => ({ announce: async () => "past" }));

const HOUR = 60 * 60 * 1000;
const ROMMEL = "100000000000000001";

/** Sunday 20 December 2026, 10:00 in Los Angeles. */
const NOW = new Date("2026-12-20T18:00:00Z");

const NO_SCRIPT = "This form needs JavaScript to read your time zone.";
const NOTE =
  "A night can’t be edited once it is announced. To change it, cancel it and announce it again.";
const CURRENT = "A crew night is already announced. The next one can be announced when it is over.";

describe("the announce screen", () => {
  const html = renderToStaticMarkup(<AnnounceScreenView current={false} />);

  it("is the page's main content", () => {
    expect(html).toMatch(/^<main /);
  });

  it("is titled Admin // Crew night, one level under the site name", () => {
    expect(html).toMatch(/<h2 [^>]*>Admin \/\/ Crew night<\/h2>/);
    expect(html).not.toContain("<h1");
  });

  it("says what announcing does, and who hosts", () => {
    expect(html).toMatch(
      /<p [^>]*>Announce the next crew night\. It goes on the front page and to the org channel on Discord, with you as host\.<\/p>/,
    );
  });

  it("holds one frame, titled Announce", () => {
    expect(html.match(/<section /g)).toHaveLength(1);
    expect(html).toMatch(/<section [^>]*aria-labelledby=.*<h2 [^>]*>Announce<\/h2>/);
  });

  it("says under the form that a night is changed by cancelling and announcing again", () => {
    expect(html).toContain(`>${NOTE}</p>`);
  });

  it("says why there is no form, to a browser with JavaScript off", () => {
    expect(html).toMatch(new RegExp(`<noscript><p [^>]*>${NO_SCRIPT}</p></noscript>`));
  });

  it("leaves the form to the browser, which knows the admin's time zone", () => {
    expect(html).not.toContain("<form");
  });

  it("does not say a night is already announced", () => {
    expect(html).not.toContain(CURRENT);
  });
});

describe("the announce screen while a night is current", () => {
  const html = renderToStaticMarkup(
    <AnnounceScreenView current lastStartsAt="2026-12-27T03:00:00.000Z" />,
  );

  it("keeps its title and its frame", () => {
    expect(html).toMatch(/<h2 [^>]*>Admin \/\/ Crew night<\/h2>/);
    expect(html).toMatch(/<h2 [^>]*>Announce<\/h2>/);
  });

  it("says the next night can be announced when this one is over", () => {
    expect(html).toContain(`>${CURRENT}</p>`);
  });

  it("holds no form, and nothing that belongs to one", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<noscript");
    expect(html).not.toContain(NOTE);
  });
});

describe("readAnnounce", () => {
  /** A database with one account, and that account's row ID. */
  function withHost(): { db: Db; hostUserId: number } {
    const db = createTestDb();
    recordLogin(db, { discordId: ROMMEL, discordName: "Rommel" }, NOW);
    return { db, hostUserId: findByDiscordId(db, ROMMEL)?.id ?? 0 };
  }

  it("has no night to go by before the first one is announced", () => {
    const { db } = withHost();

    expect(readAnnounce(db, NOW)).toEqual({ current: false, lastStartsAt: undefined });
  });

  it("says a night is current from its announcement until 4 hours after its start", () => {
    const { db, hostUserId } = withHost();
    const startsAt = new Date("2026-12-27T03:00:00.000Z");
    announceNight(db, { startsAt, hostUserId }, NOW);

    expect(readAnnounce(db, NOW).current).toBe(true);
    expect(readAnnounce(db, new Date(startsAt.getTime() + 3 * HOUR)).current).toBe(true);
    expect(readAnnounce(db, new Date(startsAt.getTime() + 5 * HOUR)).current).toBe(false);
  });

  it("gives the last night's start as an instant, for the form's time, once it is over", () => {
    const { db, hostUserId } = withHost();
    const startsAt = new Date("2026-12-20T03:00:00.000Z");
    announceNight(db, { startsAt, hostUserId }, new Date("2026-12-14T18:00:00Z"));

    expect(readAnnounce(db, NOW)).toEqual({
      current: false,
      lastStartsAt: "2026-12-20T03:00:00.000Z",
    });
  });
});
