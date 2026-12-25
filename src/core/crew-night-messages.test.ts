import { describe, expect, it } from "vitest";
import { announcement, rsvpPress } from "./crew-night-messages";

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
