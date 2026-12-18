import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UnlinkedFrame } from "./unlinked-frame";

const TESSA = {
  discordId: "1187345920441128963",
  discordName: "Tessa Okoro",
  lastLoginAt: new Date("2026-12-14T21:07:42Z"),
};
const DESHAWN = {
  discordId: "902214467310592041",
  discordName: "Deshawn Pruitt",
  lastLoginAt: new Date("2026-12-09T03:42:00Z"),
};
/** A row an admin added by ID: no name yet, and no login. */
const ADDED_BY_ID = { discordId: "733000111222333444", discordName: null, lastLoginAt: null };

const render = (users: Parameters<typeof UnlinkedFrame>[0]["users"]) =>
  renderToStaticMarkup(<UnlinkedFrame users={users} />);

/** The text of each row, one string per line of it. */
const rows = (html: string) =>
  [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((row) =>
    [...row[1].matchAll(/<span[^>]*>(.*?)<\/span>/g)].map((line) => line[1]),
  );

describe("the Unlinked frame", () => {
  it("counts the accounts in its title", () => {
    expect(render([TESSA, DESHAWN])).toMatch(/<h2 [^>]*>Unlinked \/\/ 2<\/h2>/);
  });

  it("shows each account's Discord name, its ID and its last login in UTC", () => {
    expect(rows(render([TESSA, DESHAWN]))).toEqual([
      ["Tessa Okoro", "ID 1187345920441128963", "Last login 2026-12-14 21:07 UTC"],
      ["Deshawn Pruitt", "ID 902214467310592041", "Last login 2026-12-09 03:42 UTC"],
    ]);
  });

  it("keeps the order it is given", () => {
    const html = render([DESHAWN, TESSA]);

    expect(html.indexOf("Deshawn Pruitt")).toBeLessThan(html.indexOf("Tessa Okoro"));
  });

  it("shows the ID once, as the name, for an account that never logged in", () => {
    expect(rows(render([ADDED_BY_ID]))).toEqual([["ID 733000111222333444", "Never logged in"]]);
  });

  it("says so when nobody is waiting", () => {
    const html = render([]);

    expect(html).toMatch(/<h2 [^>]*>Unlinked \/\/ 0<\/h2>/);
    expect(html).toMatch(/<p [^>]*>Nobody is waiting to be linked\.<\/p>/);
    expect(html).not.toContain("<li");
  });
});
