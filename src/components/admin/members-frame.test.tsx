import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MembersFrame } from "./members-frame";

vi.mock("@/app/admin/actions", async () => (await import("./test-actions")).TEST_ACTIONS);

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

/** The markup of each cell of each body row. */
const cells = (html: string) =>
  [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)]
    .map((row) => [...row[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((cell) => cell[1]))
    .filter((row) => row.length > 0);

/** Who each body row is: the text of its cells, without the actions cell that ends it. */
const rows = (html: string) =>
  cells(html).map((row) => row.slice(0, 3).map((cell) => cell.replace(/<[^>]+>/g, "")));

/** The forms in each body row's actions cell: where each posts, what it posts and its button. */
const actions = (html: string) =>
  cells(html).map((row) =>
    [...(row[3] ?? "").matchAll(/<form [^>]*action="([^"]*)"[^>]*>(.*?)<\/form>/g)].map((form) => ({
      action: form[1],
      fields: Object.fromEntries(
        [...form[2].matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)"\/>/g)].map(
          (field) => [field[1], field[2]],
        ),
      ),
      button: /<button [^>]*>(.*?)<\/button>/.exec(form[2])?.[1],
    })),
  );

describe("the Members frame", () => {
  it("counts the members in its title", () => {
    expect(render([KELL, OWEN])).toMatch(/<h2 [^>]*>Members \/\/ 2<\/h2>/);
  });

  it("heads the table with the three columns, then Actions on the right", () => {
    const html = render([KELL]);
    const headers = [...html.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map((th) => th[1]);

    expect(headers).toEqual(["RSI handle", "Discord name", "Membership", "Actions"]);
    expect(html).toMatch(/<th [^>]*class="[^"]*text-right[^"]*"[^>]*>Actions<\/th>/);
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

  describe("the actions on each row", () => {
    it("offers to make a main member an affiliate, then to unlink them", () => {
      expect(actions(render([KELL]))).toEqual([
        [
          {
            action: "changeMembership",
            fields: { discordId: "500000000000000001", membership: "AFFILIATE" },
            button: "Make affiliate",
          },
          {
            action: "unlinkMember",
            fields: { discordId: "500000000000000001" },
            button: "Unlink",
          },
        ],
      ]);
    });

    it("offers to make an affiliate a main member, then to unlink them", () => {
      expect(actions(render([OWEN]))).toEqual([
        [
          {
            action: "changeMembership",
            fields: { discordId: "500000000000000002", membership: "MAIN" },
            button: "Make main",
          },
          {
            action: "unlinkMember",
            fields: { discordId: "500000000000000002" },
            button: "Unlink",
          },
        ],
      ]);
    });

    it("posts each row's own Discord ID", () => {
      const ids = actions(render([KELL, OWEN, ADDED_BY_ID])).map((row) =>
        row.map((form) => form.fields.discordId),
      );

      expect(ids).toEqual([
        ["500000000000000001", "500000000000000001"],
        ["500000000000000002", "500000000000000002"],
        ["733000111222333444", "733000111222333444"],
      ]);
    });

    it("draws every action as a quiet link that submits its form", () => {
      const buttons = [...render([KELL, OWEN]).matchAll(/<button ([^>]*)>/g)].map(
        (button) => button[1],
      );

      expect(buttons).toHaveLength(4);
      for (const attributes of buttons) {
        expect(attributes).toContain('type="submit"');
        expect(attributes).toContain('data-variant="link"');
      }
    });
  });
});
