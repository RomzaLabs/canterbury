import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "./card";

/** The text of each element in the card, in the order it is read. */
function parts(html: string): string[] {
  return [...html.matchAll(/>([^<]+)</g)].map((match) => match[1]);
}

describe("Card", () => {
  it("reads top line, title, sub line, then body", () => {
    const html = renderToStaticMarkup(
      <Card top="Charter" title="One member, one vote." sub="Adopted 2945">
        <p>Body text.</p>
      </Card>,
    );
    expect(html).toMatch(/^<article [^>]*>.*<\/article>$/);
    expect(parts(html)).toEqual(["Charter", "One member, one vote.", "Adopted 2945", "Body text."]);
  });

  it("makes the title the card's heading", () => {
    const html = renderToStaticMarkup(<Card title="One member, one vote." />);
    expect(html).toMatch(/<h2 [^>]*>One member, one vote\.<\/h2>/);
  });

  it("leaves out the lines it is not given", () => {
    const html = renderToStaticMarkup(
      <Card title="One member, one vote.">
        <p>Body text.</p>
      </Card>,
    );
    expect(parts(html)).toEqual(["One member, one vote.", "Body text."]);
    // One element for the title and one for the body: nothing empty left behind.
    expect(html).toMatch(/^<article [^>]*><div [^>]*><h2 [^>]*>[^<]*<\/h2><div [^>]*><p>/);
  });

  it("has no body without children", () => {
    const html = renderToStaticMarkup(<Card title="One member, one vote." />);
    expect(html).toMatch(/<\/h2><\/div><\/article>$/);
  });
});
