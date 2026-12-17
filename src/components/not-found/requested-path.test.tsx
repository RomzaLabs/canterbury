import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NOT_FOUND } from "@/app/content";
import { RequestedPath, RequestedPathView } from "./requested-path";

/** The text of each element in the line, in the order it is read. */
function parts(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map((match) => match[1]);
}

describe("the requested address line", () => {
  it("shows the address that was asked for", () => {
    const html = renderToStaticMarkup(<RequestedPathView path="/hangar" />);
    expect(parts(html).join("")).toBe(`${NOT_FOUND.requested} /hangar`);
  });

  it("shows an address as text, whatever it holds", () => {
    const html = renderToStaticMarkup(<RequestedPathView path="/<b>hangar</b>" />);
    expect(html).not.toContain("<b>");
    expect(html).toContain("/&lt;b&gt;hangar&lt;/b&gt;");
  });

  it("keeps its place, empty, until it has an address", () => {
    const html = renderToStaticMarkup(<RequestedPathView path={undefined} />);
    expect(html).toMatch(/^<p [^>]*><\/p>$/);
  });

  it("has no address when the server renders it", () => {
    expect(renderToStaticMarkup(<RequestedPath />)).toBe(
      renderToStaticMarkup(<RequestedPathView path={undefined} />),
    );
  });
});
