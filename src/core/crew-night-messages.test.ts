import { describe, expect, it } from "vitest";
import { announcement } from "./crew-night-messages";

/** Saturday 26 December 2026, 19:00 in Los Angeles: 1798340400 in Unix seconds. */
const START = new Date("2026-12-27T03:00:00Z");
const HOST = "100000000000000001";
const SITE = "https://purnkleen.com";

describe("announcement", () => {
  const message = announcement({ startsAt: START, hostDiscordId: HOST, siteUrl: SITE });

  it("is the spec's two lines, with the start in Unix seconds and the host mentioned", () => {
    expect(message.content).toBe(
      "**Crew night** // <t:1798340400:F> (<t:1798340400:R>)\nHost: <@100000000000000001>",
    );
  });

  it("lets the host be mentioned, and nobody else", () => {
    expect(message.mentions).toEqual([HOST]);
  });

  it("has one button, which opens the site", () => {
    expect(message.buttons).toEqual([{ label: "Open purnkleen.com", url: SITE }]);
  });

  it("points the button at the site it is given", () => {
    const local = announcement({
      startsAt: START,
      hostDiscordId: HOST,
      siteUrl: "http://localhost:3000",
    });

    expect(local.buttons).toEqual([{ label: "Open purnkleen.com", url: "http://localhost:3000" }]);
  });
});
