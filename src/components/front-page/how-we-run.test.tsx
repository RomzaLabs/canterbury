import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HOW_WE_RUN } from "@/app/content";
import { HowWeRun } from "./how-we-run";

const html = renderToStaticMarkup(<HowWeRun />);

/** Each term with the description that directly follows it, in the order drawn. */
const pairs = [...html.matchAll(/<dt [^>]*>([^<]*)<\/dt><dd [^>]*>([^<]*)<\/dd>/g)].map((pair) => ({
  term: pair[1],
  text: pair[2],
}));

describe("the How we run frame", () => {
  it("is a frame titled How we run", () => {
    expect(html).toMatch(/^<section [^>]*aria-labelledby=/);
    expect(html).toMatch(/<h2 [^>]*>How we run<\/h2>/);
  });

  it("holds one description list", () => {
    expect(html.match(/<dl/g)).toHaveLength(1);
  });

  it("pairs each term with its description, in the content's order", () => {
    expect(pairs).toEqual(HOW_WE_RUN.rows);
    expect(html.match(/<dt/g)).toHaveLength(5);
    expect(html.match(/<dd/g)).toHaveLength(5);
  });
});
