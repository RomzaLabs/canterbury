/**
 * What the crew night panel's clock shows: the night's start in the viewer's
 * own zone. Everything here takes the times it works from, so none of it
 * reads the clock, and it runs the same in a test as in a browser.
 */

/** A night's start as one viewer reads it. */
export interface LocalWhen {
  /** The weekday, the day and the month, such as "SAT 26 DEC". */
  date: string;
  /** A 12-hour time and the zone's short name, such as "7:00 PM PST". */
  time: string;
}

/**
 * When `startsAt` is in `timeZone`, in English words. Left out, the zone is
 * the one the code runs in, which in a browser is the viewer's.
 *
 * The zone's name is whatever the browser calls it: "PST" for some zones and
 * "GMT+1" for others. The parts are joined here with plain spaces, because a
 * browser puts a narrow no-break space before "PM".
 */
export function localWhen(startsAt: Date, timeZone?: string): LocalWhen {
  const part = (options: Intl.DateTimeFormatOptions, type: Intl.DateTimeFormatPartTypes) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone })
      .formatToParts(startsAt)
      .find((found) => found.type === type)?.value ?? "";

  const day: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };
  const clock: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  };

  return {
    date: [part(day, "weekday"), part(day, "day"), part(day, "month")].join(" ").toUpperCase(),
    time: `${part(clock, "hour")}:${part(clock, "minute")} ${part(clock, "dayPeriod")} ${part(clock, "timeZoneName")}`,
  };
}

/** What the Countdown shows at one moment. */
export interface ClockReading {
  /**
   * False while the clock counts down to the night's start. True from the
   * start on, when it counts up, as a launch clock does after T-0.
   */
  started: boolean;
  /** Days, hours and minutes, two digits each. */
  groups: [string, string, string];
}

const MINUTE_MS = 60 * 1000;

/**
 * The clock for a night that starts at `startsAt`, read at `now`: the time
 * left before the start, and the time since it afterwards. Both round down to
 * the whole minute, so the last minute before the start reads zero.
 */
export function clockReading(startsAt: Date, now: Date): ClockReading {
  const untilStart = startsAt.getTime() - now.getTime();
  const started = untilStart <= 0;
  const minutes = Math.floor(Math.abs(untilStart) / MINUTE_MS);

  const two = (count: number) => String(count).padStart(2, "0");
  return {
    started,
    groups: [
      two(Math.floor(minutes / (24 * 60))),
      two(Math.floor(minutes / 60) % 24),
      two(minutes % 60),
    ],
  };
}
