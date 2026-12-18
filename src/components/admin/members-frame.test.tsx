import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MembersFrame } from "./members-frame";

const KELL = {
  discordId: "500000000000000001",
  discordName: "Kell Ashgrove",
  rsiHandle: "Ashgrove_Kell",
  membership: "MAIN",
} as const;
const OWEN = {
  discordId: "500000000000000002",
  discordName: "Owen Tarkington",
  rsiHandle: "DustyManifest",
  membership: "AFFILIATE",
} as const;
/** A member an admin added by ID, who has not logged in yet. */
const ADDED_BY_ID = {
  discordId: "733000111222333444",
  discordName: null,
  rsiHandle: "Saltmarsh_Ito",
  membership: "AFFILIATE",
} as const;

const render = (members: Parameters<typeof MembersFrame>[0]["members"]) =>
  renderToStaticMarkup(<MembersFrame members={members} />);

/** The text of each body row, one string per cell, with the markup inside a cell removed. */
const rows = (html: string) =>
  [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)]
    .map((row) =>
      [...row[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((cell) => cell[1].replace(/<[^>]+>/g, "")),
    )
    .filter((cells) => cells.length > 0);

describe("the Members frame", () => {
  it("counts the members in its title", () => {
    expect(render([KELL, OWEN])).toMatch(/<h2 [^>]*>Members \/\/ 2<\/h2>/);
  });

  it("heads the table with the three columns, and none for actions", () => {
    const headers = [...render([KELL]).matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map((th) => th[1]);

    expect(headers).toEqual(["RSI handle", "Discord name", "Membership"]);
  });

  it("shows each member's handle, Discord name and membership, in the order given", () => {
    expect(rows(render([KELL, OWEN]))).toEqual([
      ["Ashgrove_Kell", "Kell Ashgrove", "Main"],
      ["DustyManifest", "Owen Tarkington", "Affiliate"],
    ]);
  });

  it("links each handle to that citizen's page on RSI", () => {
    const html = render([KELL, OWEN]);

    expect(html).toMatch(
      /<a [^>]*href="https:\/\/robertsspaceindustries\.com\/en\/citizens\/Ashgrove_Kell"[^>]*>Ashgrove_Kell<\/a>/,
    );
    expect(html).toContain('href="https://robertsspaceindustries.com/en/citizens/DustyManifest"');
  });

  it("is one table that stacks its rows on a narrow screen", () => {
    const html = render([KELL, OWEN]);

    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain('data-stack="true"');
    expect(html.match(/Kell Ashgrove/g)).toHaveLength(1);
  });

  it("shows the ID as the Discord name of a member who never logged in", () => {
    expect(rows(render([ADDED_BY_ID]))).toEqual([
      ["Saltmarsh_Ito", "ID 733000111222333444", "Affiliate"],
    ]);
  });

  it("says under the table what unlinking does", () => {
    expect(render([KELL])).toMatch(
      /<\/table><\/div><p [^>]*>Unlinking removes member status and keeps the person’s record\. Link them again at any time\.<\/p>/,
    );
  });

  it("shows one sentence, with no table and no note, when nobody is linked", () => {
    const html = render([]);

    expect(html).toMatch(/<h2 [^>]*>Members \/\/ 0<\/h2>/);
    expect(html.match(/<p /g)).toHaveLength(1);
    expect(html).toMatch(/<p [^>]*>Nobody is linked yet\.<\/p>/);
    expect(html).not.toContain("<table");
    expect(html).not.toContain("Unlinking");
  });
});
