import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { UnlinkedFrame } from "./unlinked-frame";

vi.mock("@/app/admin/actions", async () => (await import("./test-actions")).TEST_ACTIONS);

const TESSA = {
  discordId: "1187345920441128963",
  discordName: "Tessa Okoro",
  rsiHandle: null,
  lastLoginAt: new Date("2026-12-14T21:07:42Z"),
};
const DESHAWN = {
  discordId: "902214467310592041",
  discordName: "Deshawn Pruitt",
  rsiHandle: null,
  lastLoginAt: new Date("2026-12-09T03:42:00Z"),
};
/** A row an admin added by ID: no name yet, and no login. */
const ADDED_BY_ID = {
  discordId: "733000111222333444",
  discordName: null,
  rsiHandle: null,
  lastLoginAt: null,
};
/** A member an admin unlinked: the row kept its handle. */
const UNLINKED_EARLIER = { ...DESHAWN, rsiHandle: "Pruitt_D" };

const render = (users: Parameters<typeof UnlinkedFrame>[0]["users"]) =>
  renderToStaticMarkup(<UnlinkedFrame users={users} />);

/** The markup of each row. */
const items = (html: string) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((row) => row[1]);

/** Who each row is: one string per line of the block that leads it. */
const rows = (html: string) =>
  items(html).map((row) =>
    [...(/<div[^>]*>(.*?)<\/div>/.exec(row)?.[1] ?? "").matchAll(/<span[^>]*>(.*?)<\/span>/g)].map(
      (line) => line[1],
    ),
  );

/** The value of one attribute of the row's handle field, or undefined. */
const handleField = (row: string, attribute: string) =>
  new RegExp(`<input [^>]*\\b${attribute}="([^"]*)"`).exec(
    /<input [^>]*name="handle"[^>]*\/>/.exec(row)?.[0] ?? "",
  )?.[1];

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

  describe("the link form on each row", () => {
    const [tessa, deshawn] = items(render([TESSA, DESHAWN]));

    it("posts that row's Discord ID to the link action", () => {
      expect(tessa).toMatch(
        /^<form [^>]*action="linkMember"[^>]*><input type="hidden" name="discordId" value="1187345920441128963"\/>/,
      );
      expect(deshawn).toMatch(
        /^<form [^>]*action="linkMember"[^>]*><input type="hidden" name="discordId" value="902214467310592041"\/>/,
      );
      expect(tessa).toMatch(/<\/form>$/);
    });

    it("asks for the RSI handle, with an example of the format and nothing typed", () => {
      const id = handleField(tessa, "id");

      expect(tessa).toMatch(new RegExp(`<label [^>]*for="${id}"[^>]*>RSI handle</label>`));
      expect(handleField(tessa, "placeholder")).toBe("Handle_As_On_RSI");
      expect(handleField(tessa, "value")).toBeUndefined();
    });

    it("gives each row's handle field an id of its own", () => {
      expect(handleField(tessa, "id")).not.toBe(handleField(deshawn, "id"));
    });

    it("offers Main or Affiliate, and starts on Affiliate", () => {
      const radios = [...tessa.matchAll(/<input ([^>]*type="radio"[^>]*)\/>/g)].map((radio) => [
        /name="([^"]*)"/.exec(radio[1])?.[1],
        /value="([^"]*)"/.exec(radio[1])?.[1],
        /checked=""/.test(radio[1]),
      ]);

      expect(radios).toEqual([
        ["membership", "MAIN", false],
        ["membership", "AFFILIATE", true],
      ]);
      expect(tessa).toMatch(/<span [^>]*>Membership<\/span>/);
      expect(tessa).toMatch(/<span [^>]*>Main<\/span>/);
      expect(tessa).toMatch(/<span [^>]*>Affiliate<\/span>/);
    });

    it("stretches the choice to the full width where the row stacks", () => {
      expect(tessa).toContain('data-block="true"');
    });

    it("submits with a secondary button that says Link", () => {
      expect(tessa).toMatch(/<button [^>]*type="submit"[^>]*>Link<\/button>/);
      expect(tessa).toMatch(/<button [^>]*data-variant="secondary"[^>]*>Link<\/button>/);
      expect(tessa.match(/<button/g)).toHaveLength(1);
    });

    it("starts with the handle an account kept from when it was unlinked", () => {
      const [row] = items(render([UNLINKED_EARLIER]));

      expect(handleField(row, "value")).toBe("Pruitt_D");
    });
  });

  describe("with a link that was not accepted", () => {
    const TAKEN = {
      discordId: TESSA.discordId,
      handle: "Corvid_Halloran",
      label: "Already linked",
      message:
        "Corvid_Halloran belongs to Mara Lindqvist. Check the roster for the right handle, or unlink Mara Lindqvist first.",
    };
    const renderWith = (
      users: Parameters<typeof UnlinkedFrame>[0]["users"],
      error: Parameters<typeof UnlinkedFrame>[0]["error"],
    ) => items(renderToStaticMarkup(<UnlinkedFrame users={users} error={error} />));

    it("says what is wrong directly under that row's handle field", () => {
      const [tessa] = renderWith([TESSA, DESHAWN], TAKEN);

      expect(tessa).toMatch(
        /<input [^>]*name="handle"[^>]*\/><p [^>]*data-tone="error"[^>]*><b [^>]*>Already linked<\/b><span[^>]*>Corvid_Halloran belongs to Mara Lindqvist\. Check the roster for the right handle, or unlink Mara Lindqvist first\.<\/span><\/p>/,
      );
      expect(handleField(tessa, "aria-invalid")).toBe("true");
    });

    it("keeps the handle that was typed", () => {
      const [tessa] = renderWith([TESSA, DESHAWN], TAKEN);

      expect(handleField(tessa, "value")).toBe("Corvid_Halloran");
    });

    it("shows what was typed in place of a handle the row had kept", () => {
      const [row] = renderWith([UNLINKED_EARLIER], { ...TAKEN, discordId: DESHAWN.discordId });

      expect(handleField(row, "value")).toBe("Corvid_Halloran");
    });

    it("leaves every other row as it was", () => {
      const [, deshawn] = renderWith([TESSA, DESHAWN], TAKEN);

      expect(deshawn).not.toContain("<p");
      expect(handleField(deshawn, "value")).toBeUndefined();
      expect(handleField(deshawn, "aria-invalid")).toBeUndefined();
    });

    it("says nothing when the row is not in the list", () => {
      const html = renderWith([DESHAWN], TAKEN).join("");

      expect(html).not.toContain("Already linked");
      expect(html).not.toContain("<p");
    });
  });
});
