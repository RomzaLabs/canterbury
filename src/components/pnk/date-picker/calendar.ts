/**
 * What the Date Picker's calendar shows. A day here is a `YYYY-MM-DD` string:
 * a calendar day with no time zone. Two of them compare as text, so the
 * earlier day is the smaller string.
 *
 * Nothing here reads the clock. UTC is used only to count weekdays and the
 * days in a month, so the viewer's time zone never shifts a day.
 */

/** A month of one year. `month` is 0 for January. */
export interface Month {
  year: number;
  month: number;
}

/** One day button of the calendar. */
export interface DayCell {
  /** The day as it posts, such as "2026-12-26". */
  day: string;
  /** The day of the month, from 1. */
  date: number;
  /** The day in full, such as "Saturday 26 December 2026", for a screen reader. */
  label: string;
  /** Before the earliest day, so it cannot be picked. */
  disabled: boolean;
  chosen: boolean;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The weekday of a day, 0 for Sunday. */
const weekdayOf = ({ year, month }: Month, date: number) =>
  new Date(Date.UTC(year, month, date)).getUTCDay();

const two = (count: number) => String(count).padStart(2, "0");

/** The month a day is in. */
export function monthOf(day: string): Month {
  const [year, month] = day.split("-").map(Number);
  return { year, month: month - 1 };
}

/** A day as the closed picker shows it, such as "SAT 26 DEC 2026". */
export function dayLabel(day: string): string {
  const month = monthOf(day);
  const date = Number(day.split("-")[2]);
  const weekday = WEEKDAYS[weekdayOf(month, date)];

  return `${weekday.slice(0, 3)} ${date} ${MONTHS[month.month].slice(0, 3)} ${month.year}`.toUpperCase();
}

/** A month's heading, such as "December 2026". */
export function monthTitle({ year, month }: Month): string {
  return `${MONTHS[month]} ${year}`;
}

/**
 * The cells of one month, in a week that starts on Sunday: how many blanks
 * come before the 1st, then a cell for each day. `chosen` is the picked day.
 * Days before `min` are disabled; with no `min` none is.
 */
export function monthCells(
  month: Month,
  chosen: string,
  min?: string,
): { blanks: number; days: DayCell[] } {
  const count = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate();

  const days = Array.from({ length: count }, (_, index): DayCell => {
    const date = index + 1;
    const day = `${month.year}-${two(month.month + 1)}-${two(date)}`;
    return {
      day,
      date,
      label: `${WEEKDAYS[weekdayOf(month, date)]} ${date} ${monthTitle(month)}`,
      disabled: min !== undefined && day < min,
      chosen: day === chosen,
    };
  });

  return { blanks: weekdayOf(month, 1), days };
}

/**
 * Whether the calendar can page back from a month. It stops at the month that
 * holds `min`, so there is no way to page into the past.
 */
export function canPageBack(month: Month, min?: string): boolean {
  if (min === undefined) return true;

  const earliest = monthOf(min);
  return (
    month.year > earliest.year || (month.year === earliest.year && month.month > earliest.month)
  );
}
