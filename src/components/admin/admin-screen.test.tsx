import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ADD_FORM, type ResolvedNotice } from "@/app/admin/notice";
import { AdminScreenView } from "./admin-screen";

vi.mock("@/app/admin/actions", async () => (await import("./test-actions")).TEST_ACTIONS);

const TESSA = {
  discordId: "1187345920441128963",
  discordName: "Tessa Okoro",
  rsiHandle: null,
  lastLoginAt: new Date("2026-12-14T21:07:00Z"),
};
const KELL = {
  discordId: "500000000000000001",
  discordName: "Kell Ashgrove",
  rsiHandle: "Ashgrove_Kell",
  membership: "MAIN",
} as const;

const html = renderToStaticMarkup(<AdminScreenView unlinked={[TESSA]} members={[KELL]} />);

describe("the admin screen", () => {
  it("is the page's main content", () => {
    expect(html).toMatch(/^<main /);
  });

  it("is titled Admin // Members, one level under the site name", () => {
    expect(html).toMatch(/<h2 [^>]*>Admin \/\/ Members<\/h2>/);
    expect(html).not.toContain("<h1");
  });

  it("says who decides membership and what to do here", () => {
    expect(html).toContain(
      "The RSI org page decides who is a member. Check the roster, then link each Discord account to its RSI handle.",
    );
  });

  it("links to the org's roster on RSI as a text link", () => {
    expect(html).toMatch(
      /<a [^>]*href="https:\/\/robertsspaceindustries\.com\/en\/orgs\/PNK\/members"[^>]*>Check the RSI roster<\/a>/,
    );
    expect(html).toMatch(/<a [^>]*data-variant="link"[^>]*>Check the RSI roster<\/a>/);
  });

  it("links to the announce form as a text link, after the roster's", () => {
    const announce = /<a [^>]*>(?=Announce crew night<\/a>)/.exec(html)?.[0] ?? "";

    expect(announce).toContain('href="/admin/crew-night"');
    expect(announce).toContain('data-variant="link"');
    expect(html.indexOf("Check the RSI roster")).toBeLessThan(html.indexOf("Announce crew night"));
  });

  it("has that link once: the frames do not repeat it", () => {
    expect(html.match(/Announce crew night/g)).toHaveLength(1);
  });

  it("shows the unlinked accounts, then the members, then the way to add someone by ID", () => {
    const members = html.indexOf("Members // 1");
    const add = html.indexOf("Add by Discord ID");

    expect(add).toBeGreaterThan(members);
    expect(html).toMatch(/<form [^>]*action="addMember"/);
  });

  it("shows the unlinked accounts, then the members", () => {
    const unlinked = html.indexOf("Unlinked // 1");
    const members = html.indexOf("Members // 1");

    expect(unlinked).toBeGreaterThan(-1);
    expect(members).toBeGreaterThan(unlinked);
    expect(html).toContain("Tessa Okoro");
    expect(html).toContain("Ashgrove_Kell");
  });
});

describe("the admin screen after a form was posted", () => {
  const render = (notice?: ResolvedNotice) =>
    renderToStaticMarkup(<AdminScreenView unlinked={[TESSA]} members={[KELL]} notice={notice} />);

  /** Every Form Message on the screen, as [tone, label, sentence]. */
  const messages = (html: string) =>
    [
      ...html.matchAll(
        /<p [^>]*data-tone="([^"]*)"[^>]*><b [^>]*>(.*?)<\/b><span[^>]*>(.*?)<\/span><\/p>/g,
      ),
    ].map((match) => [match[1], match[2], match[3]]);

  /** The markup of the unlinked row's form, and of the add form. */
  const forms = (html: string) => ({
    row: /<form [^>]*action="linkMember".*?<\/form>/.exec(html)?.[0] ?? "",
    add: /<form [^>]*action="addMember".*?<\/form>/.exec(html)?.[0] ?? "",
  });

  /** The name of the field a form's one error sits directly under. */
  const fieldInError = (form: string) =>
    /<input [^>]*name="([^"]*)"[^>]*\/><p [^>]*data-tone="error"/.exec(form)?.[1];

  const typed = (form: string, name: string) =>
    new RegExp(`<input [^>]*name="${name}"[^>]*value="([^"]*)"`).exec(form)?.[1];

  it("says nothing when there is no notice", () => {
    expect(messages(render())).toEqual([]);
  });

  it("confirms a new affiliate above the lists, and says how to undo it", () => {
    const html = render({
      kind: "linked",
      name: "Tessa Okoro",
      handle: "Tess_Okoro",
      membership: "AFFILIATE",
    });

    expect(messages(html)).toEqual([
      [
        "ok",
        "Linked",
        "Tessa Okoro is now an affiliate as Tess_Okoro. Unlink them below if that was a mistake.",
      ],
    ]);
    expect(html.indexOf('data-tone="ok"')).toBeGreaterThan(html.indexOf("Check the RSI roster"));
    expect(html.indexOf('data-tone="ok"')).toBeLessThan(html.indexOf("Unlinked // 1"));
  });

  it("confirms a new main member in its own words", () => {
    const html = render({
      kind: "linked",
      name: "ID 733000111222333444",
      handle: "Saltmarsh_Ito",
      membership: "MAIN",
    });

    expect(messages(html)).toEqual([
      [
        "ok",
        "Linked",
        "ID 733000111222333444 is now a main member as Saltmarsh_Ito. Unlink them below if that was a mistake.",
      ],
    ]);
  });

  it("puts a taken handle under that row's field, with the holder and what to do", () => {
    const html = render({
      kind: "error",
      error: "taken",
      target: TESSA.discordId,
      id: "",
      handle: "Corvid_Halloran",
      holder: "Mara Lindqvist",
    });

    expect(messages(html)).toEqual([
      [
        "error",
        "Already linked",
        "Corvid_Halloran belongs to Mara Lindqvist. Check the roster for the right handle, or unlink Mara Lindqvist first.",
      ],
    ]);
    expect(fieldInError(forms(html).row)).toBe("handle");
    expect(typed(forms(html).row, "handle")).toBe("Corvid_Halloran");
    expect(fieldInError(forms(html).add)).toBeUndefined();
  });

  it("puts a blank handle under that row's field", () => {
    const html = render({
      kind: "error",
      error: "empty",
      target: TESSA.discordId,
      id: "",
      handle: "",
    });

    expect(messages(html)).toEqual([
      ["error", "Handle needed", "Type the RSI handle as it appears on the roster."],
    ]);
    expect(fieldInError(forms(html).row)).toBe("handle");
  });

  it("puts a wrong ID under the add form's Discord ID field, with both fields as typed", () => {
    const html = render({
      kind: "error",
      error: "bad-id",
      target: ADD_FORM,
      id: "12ab",
      handle: "Saltmarsh_Ito",
    });

    expect(messages(html)).toEqual([["error", "Check the ID", "A Discord ID is 17 to 19 digits."]]);
    expect(fieldInError(forms(html).add)).toBe("discordId");
    expect(typed(forms(html).add, "discordId")).toBe("12ab");
    expect(typed(forms(html).add, "handle")).toBe("Saltmarsh_Ito");
    expect(fieldInError(forms(html).row)).toBeUndefined();
  });

  it.each<[string, ResolvedNotice, string]>([
    [
      "a blank handle",
      { kind: "error", error: "empty", target: ADD_FORM, id: "733000111222333444", handle: "" },
      "Handle needed",
    ],
    [
      "a taken handle",
      {
        kind: "error",
        error: "taken",
        target: ADD_FORM,
        id: "733000111222333444",
        handle: "Ashgrove_Kell",
        holder: "Kell Ashgrove",
      },
      "Already linked",
    ],
  ])("puts %s from the add form under its RSI handle field", (_, notice, label) => {
    const html = render(notice);

    expect(messages(html).map(([tone, name]) => [tone, name])).toEqual([["error", label]]);
    expect(fieldInError(forms(html).add)).toBe("handle");
    expect(typed(forms(html).add, "discordId")).toBe("733000111222333444");
    expect(fieldInError(forms(html).row)).toBeUndefined();
  });
});
