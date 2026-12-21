import { describe, expect, it } from "vitest";
import { clockReading, localWhen } from "./night-time";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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

describe("clockReading", () => {
  /** The reading when the night is `ms` away; `ms` after its start when negative. */
  const readingWith = (ms: number) => clockReading(start, new Date(start.getTime() - ms));

  it("counts the days, hours and minutes left, as the design draws them", () => {
    expect(readingWith(6 * DAY + 22 * HOUR + 31 * MINUTE)).toEqual({
      started: false,
      groups: ["06", "22", "31"],
    });
  });

  it("gives every group two digits", () => {
    expect(readingWith(1 * DAY + 2 * HOUR + 3 * MINUTE).groups).toEqual(["01", "02", "03"]);
  });

  it("rounds down to the whole minute", () => {
    expect(readingWith(2 * HOUR + 59 * SECOND).groups).toEqual(["00", "02", "00"]);
    expect(readingWith(2 * HOUR - SECOND).groups).toEqual(["00", "01", "59"]);
  });

  it("reads zero through the last minute, and has not started", () => {
    expect(readingWith(30 * SECOND)).toEqual({ started: false, groups: ["00", "00", "00"] });
  });

  it("has started at the night's start, at zero", () => {
    expect(readingWith(0)).toEqual({ started: true, groups: ["00", "00", "00"] });
  });

  it("counts up once the night has started", () => {
    expect(readingWith(-(1 * HOUR + 15 * MINUTE))).toEqual({
      started: true,
      groups: ["00", "01", "15"],
    });
  });

  it("rounds the time since the start down to the whole minute too", () => {
    expect(readingWith(-(3 * HOUR + 59 * MINUTE + 59 * SECOND)).groups).toEqual(["00", "03", "59"]);
  });
});
