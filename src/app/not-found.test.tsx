import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NOT_FOUND } from "./content";
import NotFound from "./not-found";

const html = () => renderToStaticMarkup(<NotFound />);

describe("the not-found page", () => {
  it("names itself in a heading", () => {
    expect(html()).toContain(`>${NOT_FOUND.title}</h2>`);
  });

  it("says what may have happened", () => {
    expect(html()).toContain(`<p>${NOT_FOUND.body}</p>`);
  });

  it("gives a way back to the front page", () => {
    expect(html()).toMatch(new RegExp(`<a [^>]*href="/"[^>]*>${NOT_FOUND.back}</a>`));
  });

  it("shows the status as a readout in a named frame", () => {
    const page = html();
    expect(page).toMatch(new RegExp(`<section [^>]*>.*${NOT_FOUND.frameTitle}.*</section>`));
    expect(page).toContain(`<b>${NOT_FOUND.statusValue}</b>`);
    expect(page).toContain(NOT_FOUND.statusCaption);
  });
});
