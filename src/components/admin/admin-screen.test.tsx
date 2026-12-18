import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminScreenView } from "./admin-screen";

const TESSA = {
  discordId: "1187345920441128963",
  discordName: "Tessa Okoro",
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

  it("shows the unlinked accounts, then the members", () => {
    const unlinked = html.indexOf("Unlinked // 1");
    const members = html.indexOf("Members // 1");

    expect(unlinked).toBeGreaterThan(-1);
    expect(members).toBeGreaterThan(unlinked);
    expect(html).toContain("Tessa Okoro");
    expect(html).toContain("Ashgrove_Kell");
  });

  it("offers nothing that changes data", () => {
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<input");
  });
});
