import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrewNightFallback, CrewNightView } from "./crew-night";

/** The class of the one line in the frame's body. */
const lineClass = (html: string) => /<p class="([^"]*)"/.exec(html)?.[1];

describe("the crew night panel", () => {
  describe("with no night posted", () => {
    const html = renderToStaticMarkup(<CrewNightView night={undefined} />);

    it("is a frame titled Crew night", () => {
      expect(html).toMatch(/^<section [^>]*aria-labelledby=/);
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
    });

    it("says so in one sentence, as the design words it", () => {
      expect(html).toMatch(/<p [^>]*>The next crew night isn’t posted yet\.<\/p>/);
    });

    it("has no clock and no count", () => {
      expect(html).not.toContain("<svg");
      expect(html).not.toContain("In //");
    });
  });

  describe("while it loads", () => {
    const html = renderToStaticMarkup(<CrewNightFallback />);

    it("is the same frame, with nothing in its line", () => {
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
      expect(html).toMatch(/<p [^>]*><\/p>/);
    });

    it("keeps the line at the height of the sentence, so the frame does not grow", () => {
      const sentence = renderToStaticMarkup(<CrewNightView night={undefined} />);
      expect(lineClass(html)).toBeTruthy();
      expect(lineClass(html)).toBe(lineClass(sentence));
    });
  });
});
