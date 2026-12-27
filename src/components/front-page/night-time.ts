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
  /** Days, hours, minutes and seconds, two digits each. */
  groups: [string, string, string, string];
}

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

/**
 * The clock for a night that starts at `startsAt`, read at `now`: the time
 * left before the start, and the time since it afterwards. Both round down to
 * the whole second, so the last second before the start reads zero.
 */
export function clockReading(startsAt: Date, now: Date): ClockReading {
  const untilStart = startsAt.getTime() - now.getTime();
  const started = untilStart <= 0;
  const seconds = Math.floor(Math.abs(untilStart) / SECOND_MS);

  const two = (count: number) => String(count).padStart(2, "0");
  return {
    started,
    groups: [
      two(Math.floor(seconds / (24 * 60 * 60))),
      two(Math.floor(seconds / (60 * 60)) % 24),
      two(Math.floor(seconds / 60) % 60),
      two(seconds % 60),
    ],
  };
}

/**
 * Calls `onTick` each time the reading for a night that starts at `startsAt`
 * changes, which is once a minute, and returns the way to stop. The minutes
 * are counted from the night's start, not from the wall clock, so a tick
 * lands when the digits are due to change.
 *
 * Before the start a reading holds through its whole minute and changes a
 * millisecond after it, so each wait runs one millisecond past the minute.
 * Every wait is worked out again from the clock, so a late timer, as in a
 * background tab, does not push the later ticks back.
 */
export function everyMinute(startsAt: Date, onTick: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;

  const wait = () => {
    const untilStart = startsAt.getTime() - Date.now();
    // How long until the time to the start, or since it, is a whole number of minutes.
    const toWholeMinute = ((untilStart % MINUTE_MS) + MINUTE_MS) % MINUTE_MS;
    const delay = untilStart > 0 ? toWholeMinute + 1 : toWholeMinute || MINUTE_MS;

    timer = setTimeout(() => {
      onTick();
      wait();
    }, delay);
  };

  wait();
  return () => clearTimeout(timer);
}
