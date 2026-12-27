import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { announceNight, currentNight, setRsvp } from "@/core/crew-nights";
import { findByDiscordId, linkUser, recordLogin } from "@/core/users";
import type { Db } from "@/db";
import type { RsvpStatus } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { CrewNightFallback, CrewNightView, readCrewNight } from "./crew-night";

vi.mock("@/app/actions", async () => {
  const { namedAction } = await import("@/components/admin/test-actions");
  const pingCrew = namedAction("pingCrew");
  return {
    imIn: namedAction("imIn"),
    cantMakeIt: namedAction("cantMakeIt"),
    // `useActionState` binds the last result to its action. A compiled action
    // keeps its marker through that, so the stand-in has to as well.
    pingCrew: Object.assign(pingCrew, { bind: () => pingCrew }),
  };
});

/** The night in the design, as the panel is given it. */
const NIGHT = { id: 7, startsAt: "2026-12-27T03:00:00.000Z", host: "Rommel", inCount: 4 };
const HANDLES = ["Ashgrove_Kell", "Corvid_Halloran", "Fennimore_J", "Quillon_Voss"];

/** The handles in the list of who is in, in the order they are drawn. */
function listed(html: string): string[] {
  return [...html.matchAll(/<li [^>]*>([^<]*)<\/li>/g)].map((match) => match[1]);
}

/** The forms in the panel: where each posts, what it posts and its button. */
const forms = (html: string) =>
  [...html.matchAll(/<form [^>]*action="([^"]*)"[^>]*>(.*?)<\/form>/g)].map((form) => ({
    action: form[1],
    fields: Object.fromEntries(
      [...form[2].matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)"\/>/g)].map(
        (field) => [field[1], field[2]],
      ),
    ),
    /** The button's opening tag, then its label. */
    tag: /<button [^>]*>/.exec(form[2])?.[0] ?? "",
    label: /<button [^>]*>(.*?)<\/button>/.exec(form[2])?.[1],
  }));

/** The class of the one line in the frame's body. */
const lineClass = (html: string) => /<p class="([^"]*)"/.exec(html)?.[1];

describe("the crew night panel", () => {
  describe("with no night posted", () => {
    const html = renderToStaticMarkup(<CrewNightView night={undefined} />);

    it("is a frame titled Crew night", () => {
      expect(html).toMatch(/^<section [^>]*aria-labelledby=/);
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
    });

    it("says so in one sentence, as the design words it", () => {
      expect(html).toMatch(/<p [^>]*>The next crew night isn’t posted yet\.<\/p>/);
    });

    it("has no clock and no count", () => {
      expect(html).not.toContain("<svg");
      expect(html).not.toContain("In //");
    });
  });

  describe("with no night posted, for an admin", () => {
    const html = renderToStaticMarkup(<CrewNightView night={undefined} admin />);

    /** The way to the announce form, as its opening tag. */
    const announce = /<a [^>]*>(?=Announce crew night<\/a>)/.exec(html)?.[0] ?? "";

    it("still says the next night is not posted", () => {
      expect(html).toMatch(/<p [^>]*>The next crew night isn’t posted yet\.<\/p>/);
    });

    it("offers the way to announce one, as a secondary button beside the sentence", () => {
      expect(announce).toContain('href="/admin/crew-night"');
      expect(announce).toContain('data-variant="secondary"');
      expect(html.indexOf("posted yet")).toBeLessThan(html.indexOf("Announce crew night"));
    });

    it("is the panel's only link", () => {
      expect(html.match(/<a /g)).toHaveLength(1);
    });
  });

  it("offers nobody else the way to announce a night", () => {
    expect(renderToStaticMarkup(<CrewNightView night={undefined} />)).not.toContain("<a ");
    expect(renderToStaticMarkup(<CrewNightView night={undefined} admin={false} />)).not.toContain(
      "Announce",
    );
  });

  it("does not offer it to an admin once a night is posted", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, handles: HANDLES }} admin />,
    );

    expect(html).not.toContain("Announce");
    expect(html).not.toContain("/admin/crew-night");
  });

  describe("while it loads", () => {
    const html = renderToStaticMarkup(<CrewNightFallback />);

    it("is the same frame, with nothing in its line", () => {
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
      expect(html).toMatch(/<p [^>]*><\/p>/);
    });

    it("keeps the line at the height of the sentence, so the frame does not grow", () => {
      const sentence = renderToStaticMarkup(<CrewNightView night={undefined} />);
      expect(lineClass(html)).toBeTruthy();
      expect(lineClass(html)).toBe(lineClass(sentence));
    });
  });

  describe("with a night posted, for a member", () => {
    const html = renderToStaticMarkup(<CrewNightView night={{ ...NIGHT, handles: HANDLES }} />);

    it("is a frame titled Crew night, without the not-posted sentence", () => {
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
      expect(html).not.toContain("posted yet");
    });

    it("shows the host beside the clock", () => {
      expect(html).toMatch(/>Host<\/span><span [^>]*><b>Rommel<\/b>/);
      expect(html).toContain('data-power="external"');
    });

    it("counts who is in, under the clock", () => {
      expect(html).toContain(">In // 4<");
      expect(html.indexOf("data-power")).toBeLessThan(html.indexOf(">In // 4<"));
    });

    it("lists their handles in the order it is given, as they are written", () => {
      expect(listed(html)).toEqual(HANDLES);
    });
  });

  describe("with a night posted, for everyone else", () => {
    const html = renderToStaticMarkup(<CrewNightView night={NIGHT} />);

    it("shows the host and the count", () => {
      expect(html).toMatch(/>Host<\/span><span [^>]*><b>Rommel<\/b>/);
      expect(html).toContain(">In // 4<");
    });

    it("has no list of who is in", () => {
      expect(html).not.toContain("<ul");
      expect(html).not.toContain("<li");
    });
  });

  describe("with a night posted, for a member who is not in", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, handles: HANDLES, viewerIn: false }} />,
    );

    it("offers one button, I’m in, as the primary button", () => {
      expect(forms(html)).toHaveLength(1);
      expect(forms(html)[0].label).toBe("I’m in");
      expect(forms(html)[0].tag).toContain('data-variant="primary"');
    });

    it("posts the night it shows to the action that puts them in", () => {
      expect(forms(html)[0].action).toBe("imIn");
      expect(forms(html)[0].fields).toEqual({ nightId: "7" });
      expect(forms(html)[0].tag).toContain('type="submit"');
    });

    it("puts the button after the list", () => {
      expect(html.indexOf("Quillon_Voss")).toBeLessThan(html.indexOf("<form"));
    });

    it("does not offer Can’t make it", () => {
      expect(html).not.toContain("Can’t make it");
    });
  });

  describe("with a night posted, for a member who is in", () => {
    const html = renderToStaticMarkup(
      <CrewNightView
        night={{ ...NIGHT, inCount: 5, handles: [...HANDLES, "Rommel"], viewerIn: true }}
      />,
    );

    it("offers one button, Can’t make it, as a secondary button", () => {
      expect(forms(html)).toHaveLength(1);
      expect(forms(html)[0].label).toBe("Can’t make it");
      expect(forms(html)[0].tag).toContain('data-variant="secondary"');
    });

    it("posts the night it shows to the action that takes them out", () => {
      expect(forms(html)[0].action).toBe("cantMakeIt");
      expect(forms(html)[0].fields).toEqual({ nightId: "7" });
      expect(forms(html)[0].tag).toContain('type="submit"');
    });

    it("does not offer I’m in, and has no primary button", () => {
      expect(html).not.toContain("I’m in");
      expect(html).not.toContain('data-variant="primary"');
    });

    it("shows their handle in the list", () => {
      expect(listed(html)).toContain("Rommel");
    });
  });

  describe("with a night posted, for its host, who is in", () => {
    /** The design's host frame: Rommel hosts, and is the fifth who is in. */
    const html = renderToStaticMarkup(
      <CrewNightView
        night={{
          ...NIGHT,
          inCount: 5,
          handles: [...HANDLES, "Rommel"],
          viewerIn: true,
          canPing: true,
        }}
      />,
    );

    it("offers Ping the crew after their RSVP button", () => {
      expect(forms(html).map((form) => form.label)).toEqual(["Can’t make it", "Ping the crew"]);
    });

    it("makes both secondary buttons, so the page has no primary one", () => {
      expect(forms(html)[0].tag).toContain('data-variant="secondary"');
      expect(forms(html)[1].tag).toContain('data-variant="secondary"');
      expect(html).not.toContain('data-variant="primary"');
    });

    it("posts the ping to its own action, with nothing from the page", () => {
      expect(forms(html)[1].action).toBe("pingCrew");
      expect(forms(html)[1].fields).toEqual({});
      expect(forms(html)[1].tag).toContain('type="submit"');
    });

    it("lets the ping be pressed", () => {
      expect(forms(html)[1].tag).not.toContain("disabled");
    });

    it("keeps the two buttons in one wrapper, after the list", () => {
      expect(html).toMatch(
        /<\/ul><\/div><div [^>]*><form [^>]*action="cantMakeIt".*?<\/form><form [^>]*action="pingCrew".*?<\/form><\/div>/,
      );
    });

    it("says nothing about a ping before one is sent", () => {
      expect(html).not.toContain("Pinged");
      expect(html).not.toContain("Discord not reached");
    });
  });

  it("offers a host who is not in I’m in, then Ping the crew", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, handles: HANDLES, viewerIn: false, canPing: true }} />,
    );

    expect(forms(html).map((form) => form.label)).toEqual(["I’m in", "Ping the crew"]);
    expect(forms(html)[0].tag).toContain('data-variant="primary"');
    expect(forms(html)[1].tag).toContain('data-variant="secondary"');
  });

  describe("with a night posted, for a host who is not a member", () => {
    const html = renderToStaticMarkup(<CrewNightView night={{ ...NIGHT, canPing: true }} />);

    it("offers Ping the crew alone, with no RSVP button", () => {
      expect(forms(html).map((form) => form.label)).toEqual(["Ping the crew"]);
      expect(forms(html)[0].action).toBe("pingCrew");
    });

    it("still has no list of who is in", () => {
      expect(html).toContain(">In // 4<");
      expect(html).not.toContain("<ul");
    });
  });

  it("disables the host's Ping the crew when no ping can go out", () => {
    const html = renderToStaticMarkup(
      <CrewNightView
        night={{ ...NIGHT, inCount: 0, handles: [], viewerIn: false, canPing: false }}
      />,
    );

    expect(forms(html).map((form) => form.label)).toEqual(["I’m in", "Ping the crew"]);
    expect(forms(html)[1].tag).toContain(' disabled=""');
    expect(forms(html)[0].tag).not.toContain("disabled");
  });

  it.each([
    ["a member who is not in", { ...NIGHT, handles: HANDLES, viewerIn: false }],
    ["a member who is in", { ...NIGHT, handles: HANDLES, viewerIn: true }],
    ["anyone who is not a member", NIGHT],
  ])("does not offer Ping the crew to %s", (_who, night) => {
    expect(renderToStaticMarkup(<CrewNightView night={night} />)).not.toContain("Ping the crew");
  });

  it("offers a member I’m in when nobody is in yet", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, inCount: 0, handles: [], viewerIn: false }} />,
    );
    expect(forms(html).map((form) => form.label)).toEqual(["I’m in"]);
  });

  it("offers no button to anyone who is not a member", () => {
    const html = renderToStaticMarkup(<CrewNightView night={NIGHT} />);

    expect(html).not.toContain("<form");
    expect(html).not.toContain("<button");
  });

  it("offers no button while no night is posted", () => {
    expect(renderToStaticMarkup(<CrewNightView night={undefined} />)).not.toContain("<form");
    expect(renderToStaticMarkup(<CrewNightView night={undefined} admin />)).not.toContain("<form");
  });

  it("counts zero, with no list, when a member sees that nobody is in", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, inCount: 0, handles: [] }} />,
    );
    expect(html).toContain(">In // 0<");
    expect(html).not.toContain("<ul");
  });
});

describe("readCrewNight", () => {
  const HOUR = 60 * 60 * 1000;
  const start = new Date("2026-12-27T03:00:00Z");
  /** Six days before the night, when it is announced and read. */
  const now = new Date(start.getTime() - 6 * 24 * HOUR);

  const MEMBER = { userId: 101, name: "Mara Lindqvist", member: true, admin: false };
  const GUEST = { userId: 102, name: "Tessa Okoro", member: false, admin: false };
  const UNLINKED_ADMIN = { userId: 103, name: "Deshawn Pruitt", member: false, admin: true };

  /** Adds an account that has logged in, as a member when it is given a handle. */
  function addUser(db: Db, discordId: string, discordName: string, handle?: string): string {
    recordLogin(db, { discordId, discordName }, now);
    if (handle !== undefined) linkUser(db, { discordId, handle, membership: "MAIN" }, now);
    return discordId;
  }

  /**
   * A database with the night in the design: Rommel hosts, four members are
   * in, in an order that is not the alphabet's, and one cannot make it.
   */
  function seeded(): Db {
    const db = createTestDb();
    const host = addUser(db, "400000000000000001", "Rommel Rico", "Rommel");
    const answers: Array<[string, string, string, RsvpStatus]> = [
      ["500000000000000007", "Annika Voss", "Quillon_Voss", "IN"],
      ["500000000000000004", "Jun Fennimore", "Fennimore_J", "IN"],
      ["500000000000000001", "Kell Ashgrove", "Ashgrove_Kell", "IN"],
      ["500000000000000003", "Owen Tarkington", "DustyManifest", "OUT"],
      ["500000000000000002", "Mara Lindqvist", "Corvid_Halloran", "IN"],
    ];

    const hostUserId = findByDiscordId(db, host)?.id ?? 0;
    const announced = announceNight(db, { startsAt: start, hostUserId }, now);
    if (!announced.ok) throw new Error(announced.error);

    for (const [discordId, name, handle, status] of answers) {
      addUser(db, discordId, name, handle);
      setRsvp(db, { nightId: announced.night.id, discordId, status, source: "SITE" }, now);
    }
    return db;
  }

  /** In `seeded()`: Kell and Mara are in, Owen cannot make it and Rommel, the host, has not answered. */
  const KELL = "500000000000000001";
  const MARA = "500000000000000002";
  const OWEN = "500000000000000003";
  const ROMMEL = "400000000000000001";

  /** The viewer a member's session gives: the one with this Discord ID's row. */
  const memberWith = (db: Db, discordId: string) => ({
    ...MEMBER,
    userId: findByDiscordId(db, discordId)?.id ?? 0,
  });

  /** The ID of the night `seeded()` announces. */
  const nightId = (db: Db) => currentNight(db, now)?.id;

  it("is undefined when no night is posted", () => {
    expect(readCrewNight(createTestDb(), now, MEMBER)).toBeUndefined();
  });

  it("is undefined once the night is over, 4 hours after its start", () => {
    expect(readCrewNight(seeded(), new Date(start.getTime() + 4 * HOUR), MEMBER)).toBeUndefined();
  });

  it("gives a member the night's ID, start, host and count, and the handles in alphabetical order", () => {
    const db = seeded();

    expect(readCrewNight(db, now, memberWith(db, MARA))).toEqual({
      id: nightId(db),
      startsAt: "2026-12-27T03:00:00.000Z",
      host: "Rommel",
      inCount: 4,
      handles: ["Ashgrove_Kell", "Corvid_Halloran", "Fennimore_J", "Quillon_Voss"],
      viewerIn: true,
    });
  });

  it("tells a member who is in that they are", () => {
    const db = seeded();
    expect(readCrewNight(db, now, memberWith(db, MARA))?.viewerIn).toBe(true);
  });

  it.each([
    ["has not answered", ROMMEL],
    ["answered that they cannot make it", OWEN],
  ])("tells a member who %s that they are not in", (_what, discordId) => {
    const db = seeded();
    expect(readCrewNight(db, now, memberWith(db, discordId))?.viewerIn).toBe(false);
  });

  it("follows the member's latest answer", () => {
    const db = seeded();
    const answer = { nightId: nightId(db) ?? 0, discordId: MARA, source: "SITE" } as const;

    setRsvp(db, { ...answer, status: "OUT" }, now);
    expect(readCrewNight(db, now, memberWith(db, MARA))?.viewerIn).toBe(false);

    setRsvp(db, { ...answer, status: "IN" }, now);
    expect(readCrewNight(db, now, memberWith(db, MARA))?.viewerIn).toBe(true);
  });

  it.each([
    ["a logged-out visitor", undefined],
    ["a logged-in account that is not a member", GUEST],
    ["an admin who is not a member", UNLINKED_ADMIN],
  ])("does not say whether %s is in", (_who, viewer) => {
    expect(readCrewNight(seeded(), now, viewer)).not.toHaveProperty("viewerIn");
  });

  it.each([
    ["a logged-out visitor", undefined],
    ["a logged-in account that is not a member", GUEST],
    ["an admin who is not a member", UNLINKED_ADMIN],
  ])("gives %s the count and no handles", (_who, viewer) => {
    const db = seeded();
    const night = readCrewNight(db, now, viewer);

    expect(night).toEqual({
      id: nightId(db),
      startsAt: "2026-12-27T03:00:00.000Z",
      host: "Rommel",
      inCount: 4,
    });
    expect(JSON.stringify(night)).not.toContain("Ashgrove_Kell");
  });

  it("never holds a Discord ID, which is private", () => {
    const night = readCrewNight(seeded(), now, MEMBER);

    expect(JSON.stringify(night)).not.toMatch(/\d{17,20}/);
  });

  describe("for the night's host", () => {
    const MINUTE = 60 * 1000;

    /** The viewer the host's session gives. In `seeded()` Rommel hosts and is a member. */
    const host = (db: Db) => memberWith(db, ROMMEL);

    /** Has everyone who is in say they cannot make it. */
    function emptyTheList(db: Db) {
      for (const discordId of ["500000000000000007", "500000000000000004", KELL, MARA]) {
        setRsvp(db, { nightId: nightId(db) ?? 0, discordId, status: "OUT", source: "SITE" }, now);
      }
    }

    it("says a ping can go out while people are in and the night has not started", () => {
      const db = seeded();
      expect(readCrewNight(db, now, host(db))?.canPing).toBe(true);
    });

    it("says so to a host who is not a member, and gives them no handles", () => {
      const db = seeded();
      const night = readCrewNight(db, now, { ...host(db), member: false, admin: true });

      expect(night?.canPing).toBe(true);
      expect(night).not.toHaveProperty("handles");
      expect(night).not.toHaveProperty("viewerIn");
    });

    it("says no ping can go out when nobody is in", () => {
      const db = seeded();
      emptyTheList(db);

      expect(readCrewNight(db, now, host(db))?.canPing).toBe(false);
    });

    it("still says one can a minute before the start", () => {
      const db = seeded();
      const before = new Date(start.getTime() - MINUTE);

      expect(readCrewNight(db, before, host(db))?.canPing).toBe(true);
    });

    it.each([
      ["at the very instant it starts", 0],
      ["a minute after its start", MINUTE],
      ["while it is underway", 3 * HOUR],
    ])("says no ping can go out for a night that has started, %s", (_when, sinceStart) => {
      const db = seeded();
      const then = new Date(start.getTime() + sinceStart);

      expect(readCrewNight(db, then, host(db))?.canPing).toBe(false);
    });

    it("still holds no Discord ID", () => {
      const db = seeded();
      expect(JSON.stringify(readCrewNight(db, now, host(db)))).not.toMatch(/\d{17,20}/);
    });
  });

  it.each([
    ["a logged-out visitor", () => undefined],
    ["a logged-in account that is not a member", () => GUEST],
    ["an admin who does not host the night", () => UNLINKED_ADMIN],
    ["a member who does not host the night", (db: Db) => memberWith(db, MARA)],
  ])("says nothing about a ping to %s", (_who, viewer) => {
    const db = seeded();
    expect(readCrewNight(db, now, viewer(db))).not.toHaveProperty("canPing");
  });

  it("still shows the night while it is underway", () => {
    expect(readCrewNight(seeded(), new Date(start.getTime() + HOUR), undefined)?.inCount).toBe(4);
  });
});
