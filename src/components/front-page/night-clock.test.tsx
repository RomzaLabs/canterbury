import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NightClock, NightClockView } from "./night-clock";
import type { ClockReading } from "./night-time";

const WHEN = { date: "SAT 26 DEC", time: "7:00 PM PST" };
const AHEAD: ClockReading = { started: false, groups: ["06", "22", "31", "07"] };
const UNDERWAY: ClockReading = { started: true, groups: ["00", "01", "15", "07"] };

/** A Stat Tile with this label, this value and this caption. */
const tile = (label: string, value: string, caption: string) =>
  new RegExp(
    `<span [^>]*>${label}</span><span [^>]*><b>${value}</b></span><span [^>]*>${caption}</span>`,
  );

/** The digits each group of the Countdown is announced as. */
function groupLabels(html: string): string[] {
  return [...html.matchAll(/<svg [^>]*aria-label="([^"]*)"/g)].map((match) => match[1]);
}

/** How many digit segments are lit. The colons between groups are not digits. */
const litSegments = (html: string) =>
  [...html.matchAll(/<polygon [^>]*class="eu-7seg-on"/g)].length;

describe("the night clock", () => {
  describe("with the viewer's time", () => {
    const html = renderToStaticMarkup(<NightClockView host="Rommel" when={WHEN} reading={AHEAD} />);

    it("shows the day, with the time and the zone under it", () => {
      expect(html).toMatch(tile("When", "SAT 26 DEC", "7:00 PM PST"));
    });

    it("shows the host, with an empty caption that keeps the row's height", () => {
      expect(html).toMatch(tile("Host", "Rommel", ""));
    });

    it("counts down in days, hours, minutes and seconds", () => {
      expect(groupLabels(html)).toEqual(["06", "22", "31", "07"]);
      expect(html).toMatch(
        /aria-label="06".*>DAYS<.*aria-label="22".*>HRS<.*aria-label="31".*>MIN<.*aria-label="07".*>SEC</,
      );
    });

    it("is a calm clock, labelled Starts in", () => {
      expect(html).toContain('data-power="external"');
      expect(html).toContain(">Starts in<");
      expect(html).not.toContain(">T plus<");
    });

    it("puts the tiles before the clock", () => {
      expect(html.indexOf(">Host<")).toBeLessThan(html.indexOf("data-power"));
    });
  });

  describe("once the night has started", () => {
    const html = renderToStaticMarkup(
      <NightClockView host="Rommel" when={WHEN} reading={UNDERWAY} />,
    );

    it("counts up, labelled T plus", () => {
      expect(groupLabels(html)).toEqual(["00", "01", "15", "07"]);
      expect(html).toContain(">T plus<");
      expect(html).not.toContain(">Starts in<");
    });

    it("stays a calm clock", () => {
      expect(html).toContain('data-power="external"');
    });
  });

  describe("before the browser has filled it in", () => {
    const html = renderToStaticMarkup(
      <NightClockView host="Rommel" when={undefined} reading={undefined} />,
    );

    it("keeps the When tile, with no day and no time", () => {
      expect(html).toMatch(tile("When", "", ""));
    });

    it("shows the host", () => {
      expect(html).toMatch(tile("Host", "Rommel", ""));
    });

    it("draws every digit unlit, under the same units", () => {
      expect(groupLabels(html)).toHaveLength(4);
      expect(litSegments(html)).toBe(0);
      expect(html).toMatch(/>DAYS<.*>HRS<.*>MIN<.*>SEC</);
    });
  });

  it("has no time when the server renders it, whatever zone the server is in", () => {
    expect(
      renderToStaticMarkup(<NightClock startsAt="2026-12-27T03:00:00.000Z" host="Rommel" />),
    ).toBe(
      renderToStaticMarkup(<NightClockView host="Rommel" when={undefined} reading={undefined} />),
    );
  });
});
