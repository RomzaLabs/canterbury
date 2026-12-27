import { describe, expect, it } from "vitest";
import { announcement, ping, rsvpPress, rsvpReply } from "./crew-night-messages";

/** Saturday 26 December 2026, 19:00 in Los Angeles: 1798340400 in Unix seconds. */
const START = new Date("2026-12-27T03:00:00Z");
const HOST = "100000000000000001";
const SITE = "https://purnkleen.com";
/** The night's row ID. */
const NIGHT = 7;

describe("announcement", () => {
  const message = announcement({
    nightId: NIGHT,
    startsAt: START,
    hostDiscordId: HOST,
    siteUrl: SITE,
  });

  it("is the spec's two lines, with the start in Unix seconds and the host mentioned", () => {
    expect(message.content).toBe(
      "**Crew night** // <t:1798340400:F> (<t:1798340400:R>)\nHost: <@100000000000000001>",
    );
  });

  it("lets the host be mentioned, and nobody else", () => {
    expect(message.mentions).toEqual([HOST]);
  });

  it("has the two RSVP buttons, then the button that opens the site", () => {
    expect(message.buttons.map((button) => button.label)).toEqual([
      "I’m in",
      "Can’t make it",
      "Open purnkleen.com",
    ]);
  });

  it("makes “I’m in” green and “Can’t make it” grey", () => {
    expect(message.buttons.slice(0, 2)).toMatchObject([
      { label: "I’m in", style: "success" },
      { label: "Can’t make it", style: "secondary" },
    ]);
  });

  it("names the answer and the night in each RSVP button's ID", () => {
    expect(message.buttons.slice(0, 2)).toMatchObject([
      { customId: "rsvp:in:7" },
      { customId: "rsvp:out:7" },
    ]);
  });

  it("names the night it is given, not always the same one", () => {
    const next = announcement({ nightId: 12, startsAt: START, hostDiscordId: HOST, siteUrl: SITE });

    expect(next.buttons.slice(0, 2)).toMatchObject([
      { customId: "rsvp:in:12" },
      { customId: "rsvp:out:12" },
    ]);
  });

  it("points the last button at the site it is given", () => {
    const local = announcement({
      nightId: NIGHT,
      startsAt: START,
      hostDiscordId: HOST,
      siteUrl: "http://localhost:3000",
    });

    expect(message.buttons.at(-1)).toEqual({ label: "Open purnkleen.com", url: SITE });
    expect(local.buttons.at(-1)).toEqual({
      label: "Open purnkleen.com",
      url: "http://localhost:3000",
    });
  });
});

describe("ping", () => {
  const KELL = "500000000000000001";
  const MARA = "500000000000000002";
  const JUN = "500000000000000004";
  const message = ping({ startsAt: START, discordIds: [KELL, MARA, JUN] });

  it("is the spec's one line: how far off the start is, then everyone who is in", () => {
    expect(message.content).toBe(
      "Crew night starts <t:1798340400:R>. <@500000000000000001> <@500000000000000002> <@500000000000000004>",
    );
  });

  it("lets exactly the people it names be mentioned", () => {
    expect(message.mentions).toEqual([KELL, MARA, JUN]);
  });

  it("names them in the order it is given", () => {
    const reversed = ping({ startsAt: START, discordIds: [JUN, KELL] });

    expect(reversed.content).toBe(
      "Crew night starts <t:1798340400:R>. <@500000000000000004> <@500000000000000001>",
    );
    expect(reversed.mentions).toEqual([JUN, KELL]);
  });

  it("names the start of the night it is given", () => {
    const later = ping({ startsAt: new Date("2027-01-03T03:00:00Z"), discordIds: [KELL] });

    expect(later.content).toBe("Crew night starts <t:1798945200:R>. <@500000000000000001>");
  });

  it("has no buttons", () => {
    expect(message.buttons).toEqual([]);
  });
});

describe("rsvpPress", () => {
  it("reads the answer and the night from a button's ID", () => {
    expect(rsvpPress("rsvp:in:7")).toEqual({ status: "IN", nightId: 7 });
    expect(rsvpPress("rsvp:out:7")).toEqual({ status: "OUT", nightId: 7 });
  });

  it("reads back what the announcement wrote", () => {
    const { buttons } = announcement({
      nightId: 31,
      startsAt: START,
      hostDiscordId: HOST,
      siteUrl: SITE,
    });
    const ids = buttons.flatMap((button) => ("customId" in button ? [button.customId] : []));

    expect(ids.map(rsvpPress)).toEqual([
      { status: "IN", nightId: 31 },
      { status: "OUT", nightId: 31 },
    ]);
  });

  it.each([
    ["has no night", "rsvp:in:"],
    ["has a night that is not a number", "rsvp:in:seven"],
    ["has more after the night", "rsvp:in:7x"],
    ["has more before it", "xrsvp:in:7"],
    ["gives an answer that is neither in nor out", "rsvp:maybe:7"],
    ["is another button's", "ping:7"],
    ["is empty", ""],
  ])("reads nothing from an ID that %s", (_, customId) => {
    expect(rsvpPress(customId)).toBeUndefined();
  });
});

describe("rsvpReply", () => {
  /** The answer went in, for the night that starts at `START`. */
  const taken = {
    ok: true,
    night: {
      id: NIGHT,
      startsAt: START,
      hostUserId: 1,
      announcedAt: new Date("2026-12-20T18:00:00Z"),
      discordMessageId: null,
    },
  } as const;

  it("tells a member who is in when the night starts, as a full date and time", () => {
    expect(rsvpReply("IN", taken)).toBe("You’re in for crew night, <t:1798340400:F>.");
  });

  it("tells a member who is out which day they are out for", () => {
    expect(rsvpReply("OUT", taken)).toBe("Got it. You’re out for crew night on <t:1798340400:D>.");
  });

  it("names the start of the night that was answered", () => {
    const later = {
      ...taken,
      night: { ...taken.night, startsAt: new Date("2027-01-03T03:00:00Z") },
    };

    expect(rsvpReply("IN", later)).toContain("<t:1798945200:F>");
    expect(rsvpReply("OUT", later)).toContain("<t:1798945200:D>");
  });

  it.each(["IN", "OUT"] as const)(
    "tells an account that is not linked who to ask, whichever button it pressed (%s)",
    (status) => {
      expect(rsvpReply(status, { ok: false, error: "not-member" })).toBe(
        "You’re not linked as an official member of the org. Please reach out to @rommel.",
      );
    },
  );

  it("mentions the admin it is given, so the name can be clicked", () => {
    expect(rsvpReply("IN", { ok: false, error: "not-member" }, HOST)).toBe(
      "You’re not linked as an official member of the org. Please reach out to <@100000000000000001>.",
    );
  });

  it("names the admin in no other reply", () => {
    expect(rsvpReply("IN", taken, HOST)).not.toContain(HOST);
    expect(rsvpReply("OUT", taken, HOST)).not.toContain(HOST);
    expect(rsvpReply("IN", { ok: false, error: "over" }, HOST)).not.toContain(HOST);
  });

  it.each(["IN", "OUT"] as const)(
    "says a night that is over already happened, whichever button was pressed (%s)",
    (status) => {
      expect(rsvpReply(status, { ok: false, error: "over" })).toBe("This event already happened.");
    },
  );
});
