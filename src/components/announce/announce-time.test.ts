import { afterEach, describe, expect, it, vi } from "vitest";
import { prefill, startInstant, zoneName } from "./announce-time";

/**
 * These work in the zone the code runs in, which in a browser is the admin's.
 * Each test picks that zone first: Node reads `TZ` again whenever it is set.
 */
const inZone = (timeZone: string) => vi.stubEnv("TZ", timeZone);

const LOS_ANGELES = "America/Los_Angeles";
const BERLIN = "Europe/Berlin";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("prefill", () => {
  it("sets the date 6 days from today, and the earliest day to today", () => {
    inZone(LOS_ANGELES);

    // Sunday 20 December, 10:00 in Los Angeles.
    expect(prefill(new Date("2026-12-20T18:00:00Z"))).toMatchObject({
      date: "2026-12-26",
      min: "2026-12-20",
    });
  });

  it("counts today in the admin's zone, not in UTC", () => {
    // 05:00 UTC on the 21st is still the evening of the 20th in Los Angeles.
    const now = new Date("2026-12-21T05:00:00Z");

    inZone(LOS_ANGELES);
    expect(prefill(now)).toMatchObject({ date: "2026-12-26", min: "2026-12-20" });

    inZone(BERLIN);
    expect(prefill(now)).toMatchObject({ date: "2026-12-27", min: "2026-12-21" });
  });

  it("crosses the end of a month and of a year", () => {
    inZone(LOS_ANGELES);

    expect(prefill(new Date("2026-12-28T20:00:00Z"))).toMatchObject({
      date: "2027-01-03",
      min: "2026-12-28",
    });
  });

  it("does not depend on the last night for the date", () => {
    inZone(LOS_ANGELES);
    const now = new Date("2026-12-20T18:00:00Z");

    expect(prefill(now, new Date("2026-11-08T03:00:00Z")).date).toBe("2026-12-26");
  });

  it("takes the time from the last night, on the admin's own clock", () => {
    const lastNight = new Date("2026-12-20T03:00:00Z");
    const now = new Date("2026-12-20T18:00:00Z");

    inZone(LOS_ANGELES);
    expect(prefill(now, lastNight).time).toBe("19:00");

    inZone(BERLIN);
    expect(prefill(now, lastNight).time).toBe("04:00");
  });

  it("keeps the clock time across a daylight-saving change", () => {
    inZone(LOS_ANGELES);

    // The last night was at 19:00 in summer time. It is winter time now.
    const lastNight = new Date("2026-10-25T02:00:00Z");

    expect(prefill(new Date("2026-11-03T18:00:00Z"), lastNight).time).toBe("19:00");
  });

  it("keeps the minutes, and both digits of an early hour", () => {
    inZone(LOS_ANGELES);

    expect(prefill(new Date("2026-12-20T18:00:00Z"), new Date("2026-12-19T17:30:00Z")).time).toBe(
      "09:30",
    );
  });

  it("leaves the time empty when no night has ever been announced", () => {
    inZone(LOS_ANGELES);

    expect(prefill(new Date("2026-12-20T18:00:00Z")).time).toBe("");
  });
});

describe("startInstant", () => {
  it("reads the date and the time on the admin's own clock", () => {
    inZone(LOS_ANGELES);
    expect(startInstant("2026-12-26", "19:00")?.toISOString()).toBe("2026-12-27T03:00:00.000Z");

    inZone(BERLIN);
    expect(startInstant("2026-12-26", "19:00")?.toISOString()).toBe("2026-12-26T18:00:00.000Z");
  });

  it("follows daylight saving on the day itself", () => {
    inZone(LOS_ANGELES);

    expect(startInstant("2026-07-04", "19:00")?.toISOString()).toBe("2026-07-05T02:00:00.000Z");
  });

  it("gives back the time the form was prefilled with", () => {
    inZone(LOS_ANGELES);
    const lastNight = new Date("2026-12-20T03:00:00Z");
    const filled = prefill(new Date("2026-12-20T18:00:00Z"), lastNight);

    expect(startInstant(filled.date, filled.time)?.toISOString()).toBe("2026-12-27T03:00:00.000Z");
  });

  it("reads an hour with one digit, midnight and the last minute of the day", () => {
    inZone(LOS_ANGELES);

    expect(startInstant("2026-12-26", "7:05")?.toISOString()).toBe("2026-12-26T15:05:00.000Z");
    expect(startInstant("2026-12-26", "00:00")?.toISOString()).toBe("2026-12-26T08:00:00.000Z");
    expect(startInstant("2026-12-26", "23:59")?.toISOString()).toBe("2026-12-27T07:59:00.000Z");
  });

  it("ignores spaces around the time", () => {
    inZone(LOS_ANGELES);

    expect(startInstant("2026-12-26", " 19:00 ")?.toISOString()).toBe("2026-12-27T03:00:00.000Z");
  });

  it.each(["", "7pm", "7:00 PM", "19", "1900", "19:0", "19:000", "24:00", "25:00", "19:60"])(
    "cannot read %j as a time",
    (time) => {
      inZone(LOS_ANGELES);

      expect(startInstant("2026-12-26", time)).toBeUndefined();
    },
  );
});

describe("zoneName", () => {
  it("is the zone's short name, as the browser gives it", () => {
    inZone(LOS_ANGELES);
    expect(zoneName(new Date("2026-12-20T18:00:00Z"))).toBe("PST");

    inZone(BERLIN);
    expect(zoneName(new Date("2026-12-20T18:00:00Z"))).toBe("GMT+1");
  });

  it("follows daylight saving", () => {
    inZone(LOS_ANGELES);

    expect(zoneName(new Date("2026-07-04T18:00:00Z"))).toBe("PDT");
  });
});
