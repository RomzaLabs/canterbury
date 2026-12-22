import { describe, expect, it } from "vitest";
import { canPageBack, dayLabel, monthCells, monthOf, monthTitle } from "./calendar";

const DECEMBER = { year: 2026, month: 11 };
const JANUARY = { year: 2027, month: 0 };

describe("a calendar day", () => {
  it("reads as the weekday, the day, the month and the year", () => {
    expect(dayLabel("2026-12-26")).toBe("SAT 26 DEC 2026");
  });

  it("has no leading zero on the day", () => {
    expect(dayLabel("2027-01-03")).toBe("SUN 3 JAN 2027");
  });

  it("is in the month the calendar opens on", () => {
    expect(monthOf("2026-12-26")).toEqual(DECEMBER);
    expect(monthOf("2027-01-03")).toEqual(JANUARY);
  });
});

describe("a month of the calendar", () => {
  it("is titled with its name and year", () => {
    expect(monthTitle(DECEMBER)).toBe("December 2026");
    expect(monthTitle(JANUARY)).toBe("January 2027");
  });

  it("has a cell for each of its days, in order", () => {
    const { days } = monthCells(DECEMBER, "2026-12-26");

    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ day: "2026-12-01", date: 1 });
    expect(days[30]).toMatchObject({ day: "2026-12-31", date: 31 });
  });

  it("knows a leap year's February", () => {
    expect(monthCells({ year: 2028, month: 1 }, "2028-02-10").days).toHaveLength(29);
    expect(monthCells({ year: 2027, month: 1 }, "2027-02-10").days).toHaveLength(28);
  });

  it("leaves a blank for each weekday before the 1st, in a week that starts on Sunday", () => {
    // 1 December 2026 is a Tuesday, 1 November a Sunday and 1 August a Saturday.
    expect(monthCells(DECEMBER, "2026-12-26").blanks).toBe(2);
    expect(monthCells({ year: 2026, month: 10 }, "2026-12-26").blanks).toBe(0);
    expect(monthCells({ year: 2026, month: 7 }, "2026-12-26").blanks).toBe(6);
  });

  it("names each day in full, for a screen reader", () => {
    const { days } = monthCells(DECEMBER, "2026-12-26");

    expect(days[25].label).toBe("Saturday 26 December 2026");
    expect(days[0].label).toBe("Tuesday 1 December 2026");
  });

  it("marks the chosen day and no other", () => {
    const { days } = monthCells(DECEMBER, "2026-12-26");

    expect(days.filter((cell) => cell.chosen).map((cell) => cell.day)).toEqual(["2026-12-26"]);
  });

  it("marks no day in a month that does not hold the chosen one", () => {
    expect(monthCells(JANUARY, "2026-12-26").days.some((cell) => cell.chosen)).toBe(false);
  });

  it("disables the days before the earliest one, and not that day itself", () => {
    const { days } = monthCells(DECEMBER, "2026-12-26", "2026-12-20");
    const disabled = days.filter((cell) => cell.disabled).map((cell) => cell.date);

    expect(disabled).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it("disables no day of a later month, across a year's end", () => {
    expect(monthCells(JANUARY, "2026-12-26", "2026-12-20").days.some((c) => c.disabled)).toBe(
      false,
    );
  });

  it("disables no day when there is no earliest one", () => {
    expect(monthCells(DECEMBER, "2026-12-26").days.some((cell) => cell.disabled)).toBe(false);
  });
});

describe("paging back", () => {
  it("stops at the month that holds the earliest day", () => {
    expect(canPageBack(DECEMBER, "2026-12-20")).toBe(false);
  });

  it("is allowed from a later month, across a year's end", () => {
    expect(canPageBack(JANUARY, "2026-12-20")).toBe(true);
    expect(canPageBack({ year: 2027, month: 11 }, "2028-01-05")).toBe(false);
  });

  it("is always allowed when there is no earliest day", () => {
    expect(canPageBack(DECEMBER)).toBe(true);
  });
});
