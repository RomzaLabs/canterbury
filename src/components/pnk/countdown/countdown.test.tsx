import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Countdown } from "./countdown";

/** How many times `text` appears in `html`. */
const count = (html: string, text: string) => html.split(text).length - 1;

/** A segment, by its whole class. The chassis names these classes in its own. */
const LIT = 'class="eu-7seg-on"';
const UNLIT = 'class="eu-7seg-off"';

/** The digits each group is announced as, in the order they are drawn. */
function groupLabels(html: string): string[] {
  return [...html.matchAll(/<svg [^>]*aria-label="([^"]*)"/g)].map((match) => match[1]);
}

describe("Countdown", () => {
  it("draws one group for each entry, announced as its digits", () => {
    const html = renderToStaticMarkup(<Countdown groups={["06", "22", "31"]} />);
    expect(groupLabels(html)).toEqual(["06", "22", "31"]);
    expect(count(html, 'role="img"')).toBe(3);
  });

  it("puts each unit after its own group", () => {
    const html = renderToStaticMarkup(
      <Countdown groups={["06", "22", "31"]} units={["DAYS", "HRS", "MIN"]} />,
    );
    const order = [
      'aria-label="06"',
      ">DAYS<",
      'aria-label="22"',
      ">HRS<",
      'aria-label="31"',
      ">MIN<",
    ];
    const places = order.map((text) => html.indexOf(text));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("draws the groups without units when it is given none", () => {
    const html = renderToStaticMarkup(<Countdown groups={["0", "29"]} />);
    expect(groupLabels(html)).toEqual(["0", "29"]);
    expect(html).not.toContain("<span");
  });

  it("puts a colon between groups, hidden from a screen reader", () => {
    const html = renderToStaticMarkup(<Countdown groups={["06", "22", "31"]} />);
    expect(count(html, 'aria-hidden="true"')).toBe(2);
    expect(html).toMatch(/aria-label="06".*aria-hidden="true".*aria-label="22"/);
  });

  it("shows its label before the digits", () => {
    const html = renderToStaticMarkup(<Countdown label="Starts in" groups={["06"]} />);
    expect(html).toMatch(/>Starts in<.*aria-label="06"/);
  });

  it("is an internal clock unless it is told otherwise", () => {
    expect(renderToStaticMarkup(<Countdown groups={["06"]} />)).toMatch(
      /^<div [^>]*data-power="internal"/,
    );
    expect(renderToStaticMarkup(<Countdown power="external" groups={["06"]} />)).toMatch(
      /^<div [^>]*data-power="external"/,
    );
  });

  it.each([
    ["8", 7],
    ["1", 2],
    ["7", 3],
    ["0", 6],
  ])("lights the segments of %s", (digit, lit) => {
    const html = renderToStaticMarkup(<Countdown groups={[digit]} />);
    expect(count(html, LIT)).toBe(lit);
    expect(count(html, UNLIT)).toBe(7 - lit);
  });

  it("draws a blank digit as seven unlit segments", () => {
    const html = renderToStaticMarkup(<Countdown groups={["  "]} />);
    expect(count(html, LIT)).toBe(0);
    expect(count(html, UNLIT)).toBe(14);
  });

  it("keeps a class it is given", () => {
    const html = renderToStaticMarkup(<Countdown className="mt-4" groups={["06"]} />);
    expect(html).toMatch(/^<div class="[^"]*\bmt-4\b/);
  });
});
