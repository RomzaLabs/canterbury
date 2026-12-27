import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clockReading, everySecond, localWhen } from "./night-time";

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

  it("counts the days, hours, minutes and seconds left, as the design draws them", () => {
    expect(readingWith(6 * DAY + 22 * HOUR + 31 * MINUTE + 7 * SECOND)).toEqual({
      started: false,
      groups: ["06", "22", "31", "07"],
    });
  });

  it("gives every group two digits", () => {
    expect(readingWith(1 * DAY + 2 * HOUR + 3 * MINUTE + 4 * SECOND).groups).toEqual([
      "01",
      "02",
      "03",
      "04",
    ]);
  });

  it("rounds down to the whole second", () => {
    expect(readingWith(2 * HOUR + 999).groups).toEqual(["00", "02", "00", "00"]);
    expect(readingWith(2 * HOUR - 1).groups).toEqual(["00", "01", "59", "59"]);
  });

  it("reads zero through the last second, and has not started", () => {
    expect(readingWith(500)).toEqual({ started: false, groups: ["00", "00", "00", "00"] });
  });

  it("has started at the night's start, at zero", () => {
    expect(readingWith(0)).toEqual({ started: true, groups: ["00", "00", "00", "00"] });
  });

  it("counts up once the night has started", () => {
    expect(readingWith(-(1 * HOUR + 15 * MINUTE + 7 * SECOND))).toEqual({
      started: true,
      groups: ["00", "01", "15", "07"],
    });
  });

  it("rounds the time since the start down to the whole second too", () => {
    expect(readingWith(-(3 * HOUR + 59 * MINUTE + 59 * SECOND + 999)).groups).toEqual([
      "00",
      "03",
      "59",
      "59",
    ]);
  });
});

describe("everySecond", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Starts the clock `ms` before the night and returns what it read at each tick. */
  function readingsFrom(ms: number) {
    vi.setSystemTime(new Date(start.getTime() - ms));
    const readings: string[] = [];
    const stop = everySecond(start, () => {
      const { started, groups } = clockReading(start, new Date());
      readings.push(`${started ? "T+" : "T-"} ${groups.join(" ")}`);
    });
    return { readings, stop };
  }

  it("waits for the reading to change, however far into a second it starts", () => {
    const { readings } = readingsFrom(2 * SECOND + 500);

    vi.advanceTimersByTime(500);
    expect(readings).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(readings).toEqual(["T- 00 00 00 01"]);
  });

  it("ticks once a second after that, each time with a new reading", () => {
    const { readings } = readingsFrom(2 * SECOND + 500);

    vi.advanceTimersByTime(4 * SECOND);

    expect(readings).toEqual([
      "T- 00 00 00 01",
      "T- 00 00 00 00",
      "T+ 00 00 00 00",
      "T+ 00 00 00 01",
    ]);
  });

  it("changes the minutes when the seconds pass zero", () => {
    const { readings } = readingsFrom(MINUTE + SECOND + 500);

    vi.advanceTimersByTime(2 * SECOND);

    expect(readings).toEqual(["T- 00 00 01 00", "T- 00 00 00 59"]);
  });

  it("ticks one millisecond in when it starts on the whole second", () => {
    const { readings } = readingsFrom(2 * SECOND);

    vi.advanceTimersByTime(1);

    expect(readings).toEqual(["T- 00 00 00 01"]);
  });

  it("stops when it is told to", () => {
    const { readings, stop } = readingsFrom(2 * SECOND + 500);
    vi.advanceTimersByTime(SECOND);

    stop();
    vi.advanceTimersByTime(5 * SECOND);

    expect(readings).toEqual(["T- 00 00 00 01"]);
  });
});
