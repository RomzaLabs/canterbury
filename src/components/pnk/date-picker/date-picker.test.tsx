import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DatePicker } from "./date-picker";

const render = (props: Partial<Parameters<typeof DatePicker>[0]> = {}) =>
  renderToStaticMarkup(
    <DatePicker label="Date" name="date" defaultValue="2026-12-26" min="2026-12-20" {...props} />,
  );

/** The picker's own button: the first one, which opens and closes the calendar. */
const opener = (html: string) => /<button [^>]*aria-expanded="[^"]*"[^>]*>/.exec(html)?.[0] ?? "";

/** The value of one attribute of a tag, or undefined when it has none. */
const attribute = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

/** Every button of the calendar that carries a day, as its opening tag and its number. */
function dayButtons(html: string): { tag: string; date: string }[] {
  return [...html.matchAll(/(<button [^>]*aria-pressed="[^"]*"[^>]*>)(\d+)<\/button>/g)].map(
    (match) => ({ tag: match[1], date: match[2] }),
  );
}

/** Whether a button's opening tag has the `disabled` attribute. Its classes name the word too. */
const isDisabled = (tag: string) => / disabled=""/.test(tag);

/** The Prev or the Next button's opening tag. */
const pager = (html: string, word: "Prev" | "Next") =>
  new RegExp(`(<button [^>]*>)${word}</button>`).exec(html)?.[1] ?? "";

describe("DatePicker", () => {
  describe("closed", () => {
    const html = render({ id: "d0" });

    it("labels its button, so a tap on the label lands on it", () => {
      expect(attribute(opener(html), "id")).toBe("d0");
      expect(html).toMatch(/<label [^>]*for="d0"[^>]*>Date<\/label>/);
    });

    it("shows the chosen day in words, with Change on the right", () => {
      expect(html).toMatch(
        /<button [^>]*><span>SAT 26 DEC 2026<\/span><b [^>]*>Change<\/b><\/button>/,
      );
    });

    it("says it is closed, and shows no calendar", () => {
      expect(attribute(opener(html), "aria-expanded")).toBe("false");
      expect(html).not.toContain('role="group"');
      expect(dayButtons(html)).toEqual([]);
    });

    it("posts the day from a hidden input, under its name", () => {
      expect(html).toContain('<input type="hidden" name="date" value="2026-12-26"/>');
    });

    it("never submits the form it is in", () => {
      expect(attribute(opener(html), "type")).toBe("button");
    });

    it("has no message and no invalid marks", () => {
      expect(html).not.toContain("<p");
      expect(html).not.toContain("data-invalid");
      expect(html).not.toContain("aria-describedby");
    });
  });

  it("makes up an id of its own, different for each picker on a page", () => {
    const html = renderToStaticMarkup(
      <>
        <DatePicker label="From" name="from" defaultValue="2026-12-26" />
        <DatePicker label="To" name="to" defaultValue="2026-12-27" />
      </>,
    );
    const ids = [...html.matchAll(/<button [^>]*\bid="([^"]*)"/g)].map((match) => match[1]);

    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  describe("with a hint", () => {
    const html = render({ hint: "Prefilled: 6 days from today." });

    it("shows it as one line at the bottom", () => {
      expect(html).toMatch(/<p [^>]*>Prefilled: 6 days from today\.<\/p><\/div>$/);
    });

    it("points the button at the hint, so it is read out with the picker", () => {
      const described = attribute(opener(html), "aria-describedby");

      expect(described).toBeTruthy();
      expect(html).toMatch(new RegExp(`<p [^>]*id="${described}"`));
    });
  });

  describe("with an error", () => {
    const html = render({
      hint: "Prefilled: 6 days from today.",
      errorLabel: "Date has passed",
      error: "Pick a date and time that are still ahead.",
    });

    it("marks the picker as invalid", () => {
      expect(html).toMatch(/^<div [^>]*data-invalid="true"/);
    });

    it("shows an error Form Message at the bottom, in place of the hint", () => {
      expect(html).toMatch(
        /<p [^>]*data-tone="error"[^>]*><b [^>]*>Date has passed<\/b><span[^>]*>Pick a date and time that are still ahead\.<\/span><\/p><\/div>$/,
      );
      expect(html).not.toContain("Prefilled");
    });

    it("points the button at the message, which is how the error is read out", () => {
      const described = attribute(opener(html), "aria-describedby");

      expect(described).toBeTruthy();
      expect(html).toMatch(new RegExp(`<p [^>]*id="${described}"`));
    });

    it("keeps the chosen day", () => {
      expect(html).toContain("SAT 26 DEC 2026");
      expect(html).toContain('value="2026-12-26"');
    });
  });

  describe("open", () => {
    const html = render({ defaultOpen: true, hint: "Prefilled: 6 days from today." });

    it("says it is open, with Close in place of Change", () => {
      expect(attribute(opener(html), "aria-expanded")).toBe("true");
      expect(html).toMatch(/<b [^>]*>Close<\/b>/);
      expect(html).not.toContain(">Change<");
    });

    it("points its button at the calendar it opened", () => {
      const controls = attribute(opener(html), "aria-controls");

      expect(controls).toBeTruthy();
      expect(html).toMatch(new RegExp(`<div [^>]*id="${controls}"[^>]*role="group"`));
    });

    it("names the calendar, and the month it shows", () => {
      expect(html).toMatch(/<div [^>]*role="group"[^>]*aria-label="Choose a date"/);
      expect(html).toMatch(/<span [^>]*aria-live="polite"[^>]*>December 2026<\/span>/);
    });

    it("heads the columns with the weekdays, from Sunday", () => {
      const heads = [...html.matchAll(/<span [^>]*aria-hidden="true"[^>]*>([A-Z]{2})<\/span>/g)];

      expect(heads.map((match) => match[1])).toEqual(["SU", "MO", "TU", "WE", "TH", "FR", "SA"]);
    });

    it("has a button for each day of the month", () => {
      const days = dayButtons(html);

      expect(days.map((day) => day.date)).toEqual(
        Array.from({ length: 31 }, (_, index) => String(index + 1)),
      );
    });

    it("starts the 1st under its weekday", () => {
      // 1 December 2026 is a Tuesday: two empty cells come before it.
      expect(html).toMatch(/>SA<\/span><span><\/span><span><\/span><button /);
    });

    it("names each day in full, for a screen reader", () => {
      const saturday = dayButtons(html).find((day) => day.date === "26");

      expect(attribute(saturday?.tag ?? "", "aria-label")).toBe("Saturday 26 December 2026");
    });

    it("marks the chosen day as pressed, and no other", () => {
      const pressed = dayButtons(html).filter(
        (day) => attribute(day.tag, "aria-pressed") === "true",
      );

      expect(pressed.map((day) => day.date)).toEqual(["26"]);
    });

    it("disables the days before the earliest one", () => {
      const disabled = dayButtons(html).filter((day) => isDisabled(day.tag));

      expect(disabled.map((day) => day.date)).toEqual(
        Array.from({ length: 19 }, (_, index) => String(index + 1)),
      );
    });

    it("cannot page back from the month that holds the earliest day", () => {
      expect(pager(html, "Prev")).not.toBe("");
      expect(isDisabled(pager(html, "Prev"))).toBe(true);
      expect(isDisabled(pager(html, "Next"))).toBe(false);
    });

    it("can page back from a later month", () => {
      const january = render({ defaultOpen: true, defaultValue: "2027-01-02" });

      expect(january).toContain(">January 2027<");
      expect(pager(january, "Prev")).not.toBe("");
      expect(isDisabled(pager(january, "Prev"))).toBe(false);
    });

    it("is real buttons throughout, none of which submits the form", () => {
      const buttons = [...html.matchAll(/<button [^>]*>/g)].map((match) => match[0]);

      // Its own button, Prev, Next and the 31 days.
      expect(buttons).toHaveLength(34);
      expect(buttons.every((tag) => attribute(tag, "type") === "button")).toBe(true);
    });

    it("puts the calendar in the flow, between its button and the hint", () => {
      const calendar = html.indexOf('role="group"');

      expect(calendar).toBeGreaterThan(html.indexOf(">Close<"));
      expect(calendar).toBeLessThan(html.indexOf("Prefilled"));
    });

    it("still posts the day from the hidden input", () => {
      expect(html).toContain('<input type="hidden" name="date" value="2026-12-26"/>');
    });
  });

  it("keeps its own classes beside a given one", () => {
    const own = /^<div class="([^"]*)"/.exec(render())?.[1] ?? "";

    expect(own).not.toBe("");
    expect(render({ className: "max-lg:w-full" })).toContain(`class="${own} max-lg:w-full"`);
  });
});
