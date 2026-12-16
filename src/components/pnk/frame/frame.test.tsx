import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Frame } from "./frame";

describe("Frame", () => {
  it("names the section after its title", () => {
    const html = renderToStaticMarkup(<Frame title="Organization // PNK">tiles</Frame>);
    const labelledBy = /^<section [^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toMatch(/<header [^>]*><h2 [^>]*>Organization \/\/ PNK<\/h2><\/header>/);
    expect(html).toContain(`<h2 id="${labelledBy}"`);
  });

  it("gives two frames on one page different title ids", () => {
    const html = renderToStaticMarkup(
      <>
        <Frame title="Unlinked" />
        <Frame title="Members" />
      </>,
    );
    const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("puts the plate in the head, after the title", () => {
    const html = renderToStaticMarkup(
      <Frame title="Members" plate={<b>NOMINAL</b>}>
        rows
      </Frame>,
    );
    expect(html).toMatch(/<header [^>]*><h2 [^>]*>Members<\/h2><b>NOMINAL<\/b><\/header>/);
  });

  it("shows a plate without a title, and then has no name", () => {
    const html = renderToStaticMarkup(<Frame plate={<b>NOMINAL</b>}>rows</Frame>);
    expect(html).toMatch(/<header [^>]*><b>NOMINAL<\/b><\/header>/);
    expect(html).not.toContain("<h2");
    expect(html).not.toContain("aria-labelledby");
  });

  it("has no head without a title or a plate", () => {
    const html = renderToStaticMarkup(<Frame>rows</Frame>);
    expect(html).not.toContain("<header");
    expect(html).not.toContain("aria-labelledby");
  });

  it("puts its children in the body, under the head", () => {
    const html = renderToStaticMarkup(
      <Frame title="Members">
        <p>rows</p>
      </Frame>,
    );
    expect(html).toMatch(/<\/header><div [^>]*><p>rows<\/p><\/div><\/section>$/);
  });
});
