import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AddById } from "./add-by-id";

vi.mock("@/app/admin/actions", async () => (await import("./test-actions")).TEST_ACTIONS);

const render = (error?: Parameters<typeof AddById>[0]["error"]) =>
  renderToStaticMarkup(<AddById error={error} />);

/** The text input that posts under this name, as markup. */
const field = (html: string, name: string) =>
  new RegExp(`<input [^>]*type="text"[^>]*name="${name}"[^>]*/>`).exec(html)?.[0] ?? "";

/** The value of one attribute of that input, or undefined when it has none. */
const fieldAttribute = (html: string, name: string, attribute: string) =>
  new RegExp(`\\b${attribute}="([^"]*)"`).exec(field(html, name))?.[1];

/** The error message directly under the input that posts under this name, as [label, sentence]. */
const messageUnder = (html: string, name: string) => {
  const match = new RegExp(
    `name="${name}"[^>]*/><p [^>]*data-tone="error"[^>]*><b [^>]*>(.*?)</b><span[^>]*>(.*?)</span></p>`,
  ).exec(html);
  return match ? [match[1], match[2]] : undefined;
};

describe("the Add by Discord ID section", () => {
  const html = render();

  it("is a section named by its heading, with a sentence on what it is for", () => {
    const labelledBy = /^<section [^>]*aria-labelledby="([^"]*)"/.exec(html)?.[1];

    expect(labelledBy).toBeTruthy();
    expect(html).toMatch(new RegExp(`<h3 [^>]*id="${labelledBy}"[^>]*>Add by Discord ID</h3>`));
    expect(html).toMatch(/<p [^>]*>For setting someone up before their first login\.<\/p>/);
  });

  it("is one form that posts to the add action", () => {
    expect(html.match(/<form /g)).toHaveLength(1);
    expect(html).toMatch(/<form [^>]*action="addMember"/);
  });

  it("asks for the Discord ID with the number keyboard and an example of its length", () => {
    const id = fieldAttribute(html, "discordId", "id");

    expect(html).toMatch(new RegExp(`<label [^>]*for="${id}"[^>]*>Discord ID</label>`));
    expect(fieldAttribute(html, "discordId", "placeholder")).toBe("17 to 19 digits");
    expect(fieldAttribute(html, "discordId", "inputMode")).toBe("numeric");
  });

  it("asks for the RSI handle with an example of the format", () => {
    const id = fieldAttribute(html, "handle", "id");

    expect(html).toMatch(new RegExp(`<label [^>]*for="${id}"[^>]*>RSI handle</label>`));
    expect(fieldAttribute(html, "handle", "placeholder")).toBe("Handle_As_On_RSI");
  });

  it("puts the Discord ID before the handle", () => {
    expect(html.indexOf('name="discordId"')).toBeLessThan(html.indexOf('name="handle"'));
  });

  it("offers Main or Affiliate, and starts on Affiliate", () => {
    const radios = [...html.matchAll(/<input ([^>]*type="radio"[^>]*)\/>/g)].map((radio) => [
      /name="([^"]*)"/.exec(radio[1])?.[1],
      /value="([^"]*)"/.exec(radio[1])?.[1],
      /checked=""/.test(radio[1]),
    ]);

    expect(radios).toEqual([
      ["membership", "MAIN", false],
      ["membership", "AFFILIATE", true],
    ]);
    expect(html).toContain('data-block="true"');
  });

  it("submits with a secondary button that says Add", () => {
    expect(html).toMatch(/<button [^>]*type="submit"[^>]*>Add<\/button>/);
    expect(html).toMatch(/<button [^>]*data-variant="secondary"[^>]*>Add<\/button>/);
  });

  it("starts empty, with nothing wrong", () => {
    expect(fieldAttribute(html, "discordId", "value")).toBeUndefined();
    expect(fieldAttribute(html, "handle", "value")).toBeUndefined();
    expect(html).not.toContain('data-tone="error"');
  });

  describe("with an ID that was not accepted", () => {
    const failed = render({
      field: "id",
      id: "12ab",
      handle: "Saltmarsh_Ito",
      label: "Check the ID",
      message: "A Discord ID is 17 to 19 digits.",
    });

    it("says so directly under the Discord ID field, and nowhere else", () => {
      expect(messageUnder(failed, "discordId")).toEqual([
        "Check the ID",
        "A Discord ID is 17 to 19 digits.",
      ]);
      expect(messageUnder(failed, "handle")).toBeUndefined();
      expect(failed.match(/data-tone="error"/g)).toHaveLength(1);
    });

    it("keeps what was typed in both fields", () => {
      expect(fieldAttribute(failed, "discordId", "value")).toBe("12ab");
      expect(fieldAttribute(failed, "handle", "value")).toBe("Saltmarsh_Ito");
    });
  });

  describe("with a handle that was not accepted", () => {
    const failed = render({
      field: "handle",
      id: "733000111222333444",
      handle: "Corvid_Halloran",
      label: "Already linked",
      message: "Corvid_Halloran belongs to Mara Lindqvist.",
    });

    it("says so directly under the RSI handle field, and nowhere else", () => {
      expect(messageUnder(failed, "handle")).toEqual([
        "Already linked",
        "Corvid_Halloran belongs to Mara Lindqvist.",
      ]);
      expect(messageUnder(failed, "discordId")).toBeUndefined();
      expect(failed.match(/data-tone="error"/g)).toHaveLength(1);
    });

    it("keeps what was typed in both fields", () => {
      expect(fieldAttribute(failed, "discordId", "value")).toBe("733000111222333444");
      expect(fieldAttribute(failed, "handle", "value")).toBe("Corvid_Halloran");
    });
  });
});
