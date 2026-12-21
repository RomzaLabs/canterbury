import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrewNightFallback, CrewNightView } from "./crew-night";

/** The night in the design, as the panel is given it. */
const NIGHT = { startsAt: "2026-12-27T03:00:00.000Z", host: "Rommel", inCount: 4 };
const HANDLES = ["Ashgrove_Kell", "Corvid_Halloran", "Fennimore_J", "Quillon_Voss"];

/** The handles in the list of who is in, in the order they are drawn. */
function listed(html: string): string[] {
  return [...html.matchAll(/<li [^>]*>([^<]*)<\/li>/g)].map((match) => match[1]);
}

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

  describe("with a night posted, for a member", () => {
    const html = renderToStaticMarkup(<CrewNightView night={{ ...NIGHT, handles: HANDLES }} />);

    it("is a frame titled Crew night, without the not-posted sentence", () => {
      expect(html).toMatch(/<h2 [^>]*>Crew night<\/h2>/);
      expect(html).not.toContain("posted yet");
    });

    it("shows the host beside the clock", () => {
      expect(html).toMatch(/>Host<\/span><span [^>]*><b>Rommel<\/b>/);
      expect(html).toContain('data-power="external"');
    });

    it("counts who is in, under the clock", () => {
      expect(html).toContain(">In // 4<");
      expect(html.indexOf("data-power")).toBeLessThan(html.indexOf(">In // 4<"));
    });

    it("lists their handles in the order it is given, as they are written", () => {
      expect(listed(html)).toEqual(HANDLES);
    });
  });

  describe("with a night posted, for everyone else", () => {
    const html = renderToStaticMarkup(<CrewNightView night={NIGHT} />);

    it("shows the host and the count", () => {
      expect(html).toMatch(/>Host<\/span><span [^>]*><b>Rommel<\/b>/);
      expect(html).toContain(">In // 4<");
    });

    it("has no list of who is in", () => {
      expect(html).not.toContain("<ul");
      expect(html).not.toContain("<li");
    });
  });

  it("counts zero, with no list, when a member sees that nobody is in", () => {
    const html = renderToStaticMarkup(
      <CrewNightView night={{ ...NIGHT, inCount: 0, handles: [] }} />,
    );
    expect(html).toContain(">In // 0<");
    expect(html).not.toContain("<ul");
  });
});
