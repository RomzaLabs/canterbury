/**
 * The announce form's dates and times. The form works on the admin's own
 * clock, so everything here uses the zone the code runs in, which in a browser
 * is the admin's. The server never runs it: it does not know that zone.
 *
 * Each function takes the times it works from, so none of it reads the clock.
 */

/** What the form starts with. */
export interface Prefill {
  /** The day the picker starts on, as `YYYY-MM-DD`: 6 days from today. */
  date: string;
  /** The earliest day that can be picked, as `YYYY-MM-DD`: today. */
  min: string;
  /** A 24-hour time such as "19:00", or "" when no night gives one. */
  time: string;
}

/** How far ahead the date starts. */
const DAYS_AHEAD = 6;

const two = (count: number) => String(count).padStart(2, "0");

/** The calendar day a moment falls on, on the admin's clock. */
const dayOf = (moment: Date) =>
  `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`;

/**
 * What the form starts with at `now`. The date is 6 days from today, whatever
 * the last night was. The time is the last night's, as the admin's clock read
 * it that evening, so it is the same clock time across a daylight-saving
 * change.
 */
export function prefill(now: Date, lastStartsAt?: Date): Prefill {
  // The Date constructor carries a day past the month's end into the next month.
  const ahead = new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAYS_AHEAD);

  return {
    date: dayOf(ahead),
    min: dayOf(now),
    time:
      lastStartsAt === undefined
        ? ""
        : `${two(lastStartsAt.getHours())}:${two(lastStartsAt.getMinutes())}`,
  };
}

/** A 24-hour time: one or two digits for the hour, a colon and two for the minutes. */
const TIME = /^(\d{1,2}):(\d{2})$/;

/**
 * The instant a night starts: `date`, a `YYYY-MM-DD` day, at `time` on the
 * admin's clock. Undefined when the time cannot be read as a 24-hour time.
 */
export function startInstant(date: string, time: string): Date | undefined {
  const read = TIME.exec(time.trim());
  if (read === null) return undefined;

  const [hours, minutes] = [Number(read[1]), Number(read[2])];
  if (hours > 23 || minutes > 59) return undefined;

  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

/**
 * The short name of the admin's time zone at a moment, as the browser gives
 * it: "PST" for some zones and "GMT+1" for others.
 */
export function zoneName(at: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(at);
  return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
}
