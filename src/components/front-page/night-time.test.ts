import { describe, expect, it } from "vitest";
import { localWhen } from "./night-time";

/** The night in the design: Saturday evening on the west coast of the US. */
const start = new Date("2026-12-27T03:00:00Z");

describe("localWhen", () => {
  it("gives the day and the time in the viewer's zone, as the design writes them", () => {
    expect(localWhen(start, "America/Los_Angeles")).toEqual({
      date: "SAT 26 DEC",
      time: "7:00 PM PST",
    });
  });

  it("gives another day to a viewer for whom the night starts after midnight", () => {
    expect(localWhen(start, "Europe/Paris")).toEqual({
      date: "SUN 27 DEC",
      time: "4:00 AM GMT+1",
    });
  });

  it("writes UTC as a zone of its own", () => {
    expect(localWhen(start, "UTC")).toEqual({ date: "SUN 27 DEC", time: "3:00 AM UTC" });
  });

  it("writes a day below ten without a leading zero", () => {
    expect(localWhen(new Date("2026-12-06T03:00:00Z"), "America/Los_Angeles").date).toBe(
      "SAT 5 DEC",
    );
  });

  it("keeps both digits of the minutes, and calls midnight 12", () => {
    expect(localWhen(new Date("2026-12-27T08:05:00Z"), "America/Los_Angeles").time).toBe(
      "12:05 AM PST",
    );
  });

  it("names the zone as it is on that day, summer time included", () => {
    expect(localWhen(new Date("2026-07-05T02:30:00Z"), "America/Los_Angeles")).toEqual({
      date: "SAT 4 JUL",
      time: "7:30 PM PDT",
    });
  });
});
