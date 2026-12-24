import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnnounceForm, AnnounceFormView, browserStart } from "./announce-form";

// The real action reads cookies and the database. No test here posts the form.
vi.mock("@/app/admin/crew-night/actions", () => ({ announce: async () => "past" }));

/** The form in the design: opened on Sunday 20 December in Los Angeles. */
const PREFILL = { date: "2026-12-26", min: "2026-12-20", time: "19:00" };

const render = (props: Partial<Parameters<typeof AnnounceFormView>[0]> = {}) =>
  renderToStaticMarkup(
    <AnnounceFormView prefill={PREFILL} zone="PST" action={() => {}} {...props} />,
  );

/** The time's text input, as markup. */
const timeInput = (html: string) =>
  /<input [^>]*type="text"[^>]*name="time"[^>]*\/>/.exec(html)?.[0];

/** The value of one attribute of a tag, or undefined when it has none. */
const attribute = (tag: string | undefined, name: string) =>
  new RegExp(`\\b${name}="([^"]*)"`).exec(tag ?? "")?.[1];

/** The error messages on the form, each as [label, sentence]. */
const messages = (html: string) =>
  [
    ...html.matchAll(
      /<p [^>]*data-tone="error"[^>]*><b [^>]*>(.*?)<\/b><span[^>]*>(.*?)<\/span><\/p>/g,
    ),
  ].map((match) => [match[1], match[2]]);

/** The markup of the date picker: from its label to the time's label. */
const datePart = (html: string) => html.slice(0, html.indexOf(">Time</label>"));

describe("the announce form", () => {
  const html = render();

  it("is one form: the date, the time and the button, in that order", () => {
    expect(html.match(/<form /g)).toHaveLength(1);

    const [date, time, submit] = [">Date</label>", ">Time</label>", ">Announce</button>"].map(
      (part) => html.indexOf(part),
    );
    expect(date).toBeGreaterThan(-1);
    expect(time).toBeGreaterThan(date);
    expect(submit).toBeGreaterThan(time);
  });

  it("starts the date picker closed, on the prefilled day", () => {
    expect(html).toContain("<span>SAT 26 DEC 2026</span>");
    expect(html).toContain(">Change<");
    expect(html).toContain('<input type="hidden" name="date" value="2026-12-26"/>');
  });

  it("says where the date came from", () => {
    expect(datePart(html)).toMatch(/<p [^>]*>Prefilled: 6 days from today\.<\/p>/);
  });

  it("lets no day before today be picked", () => {
    const open = render({ defaultOpen: true });
    const disabled = [...open.matchAll(/<button [^>]* disabled=""[^>]*>(\d+)<\/button>/g)];

    // Every day of December before the 20th, and none from it on.
    expect(disabled.map((match) => match[1])).toEqual(
      Array.from({ length: 19 }, (_, index) => String(index + 1)),
    );
    expect(open).toMatch(/<button [^>]* disabled=""[^>]*>Prev<\/button>/);
  });

  it("starts the time on the prefilled one, as a 24-hour time", () => {
    const id = attribute(timeInput(html), "id");

    expect(html).toMatch(new RegExp(`<label [^>]*for="${id}"[^>]*>Time</label>`));
    expect(attribute(timeInput(html), "value")).toBe("19:00");
  });

  it("says whose clock the time is on, by the browser's name for the zone", () => {
    expect(html).toMatch(/<p [^>]*>Your time, PST\.<\/p>/);
    expect(render({ zone: "GMT+1" })).toMatch(/<p [^>]*>Your time, GMT\+1\.<\/p>/);
  });

  it("leaves the time empty, with an example of the format, when no night gives one", () => {
    const empty = render({ prefill: { ...PREFILL, time: "" } });

    expect(attribute(timeInput(empty), "value")).toBe("");
    expect(attribute(timeInput(empty), "placeholder")).toBe("19:00");
  });

  it("has one primary button, Announce, which submits it", () => {
    expect(html).toMatch(
      /<button [^>]*data-variant="primary"[^>]*type="submit"[^>]*>Announce<\/button>/,
    );
    expect(html.match(/type="submit"/g)).toHaveLength(1);
  });

  it("has no host picker: the host is whoever announces", () => {
    expect(html).not.toMatch(/host/i);
    expect(html).not.toContain("<select");
  });

  it("says nothing is wrong to begin with", () => {
    expect(messages(html)).toEqual([]);
  });

  describe("when the start has passed", () => {
    const refused = render({ refusal: "past", typedTime: "9:30" });

    it("says so under the date, with what to do next", () => {
      expect(messages(refused)).toEqual([
        ["Date has passed", "Pick a date and time that are still ahead."],
      ]);
      expect(messages(datePart(refused))).toHaveLength(1);
    });

    it("keeps the typed time", () => {
      expect(attribute(timeInput(refused), "value")).toBe("9:30");
      expect(refused).toMatch(/<p [^>]*>Your time, PST\.<\/p>/);
    });
  });

  describe("when the time cannot be read", () => {
    const refused = render({ refusal: "time", typedTime: "7pm" });

    it("says so under the time, with the format to use", () => {
      expect(messages(refused)).toEqual([
        ["Check the time", "Write the time as 19:00, on the 24-hour clock."],
      ]);
      expect(messages(datePart(refused))).toEqual([]);
      expect(refused).toMatch(/name="time"[^>]*\/><p [^>]*data-tone="error"/);
    });

    it("keeps what was typed, so it can be corrected", () => {
      expect(attribute(timeInput(refused), "value")).toBe("7pm");
    });

    it("keeps the date and its hint", () => {
      expect(refused).toContain("<span>SAT 26 DEC 2026</span>");
      expect(refused).toMatch(/<p [^>]*>Prefilled: 6 days from today\.<\/p>/);
    });
  });

  describe("when Discord was not reached", () => {
    const refused = render({ refusal: "discord", typedTime: "20:30" });

    it("says nothing was announced, and to press Announce again", () => {
      expect(messages(refused)).toEqual([
        ["Discord not reached", "Nothing was announced. Press Announce again in a minute."],
      ]);
    });

    it("says so above the fields, inside the form", () => {
      const message = refused.indexOf('data-tone="error"');

      expect(message).toBeGreaterThan(refused.indexOf("<form "));
      expect(message).toBeLessThan(refused.indexOf(">Date</label>"));
    });

    it("marks neither field as wrong, and keeps both hints", () => {
      expect(refused).not.toContain('data-invalid="true"');
      expect(refused).toMatch(/<p [^>]*>Prefilled: 6 days from today\.<\/p>/);
      expect(refused).toMatch(/<p [^>]*>Your time, PST\.<\/p>/);
    });

    it("keeps the date and the typed time, ready to announce again", () => {
      expect(refused).toContain("<span>SAT 26 DEC 2026</span>");
      expect(attribute(timeInput(refused), "value")).toBe("20:30");
    });
  });
});

describe("the announce form on the server", () => {
  it("is empty: only the browser knows the admin's date, time and zone", () => {
    expect(renderToStaticMarkup(<AnnounceForm lastStartsAt="2026-12-20T03:00:00.000Z" />)).toBe("");
    expect(renderToStaticMarkup(<AnnounceForm />)).toBe("");
  });
});

describe("what the browser fills in", () => {
  /** The admin opens the page on Sunday 20 December, 10:00 in Los Angeles. */
  const openPage = () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    vi.useFakeTimers({ now: new Date("2026-12-20T18:00:00Z"), toFake: ["Date"] });
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("is today's prefill and the zone's name, with the last night's time", () => {
    openPage();

    expect(browserStart("2026-12-20T03:00:00.000Z")()).toEqual({
      prefill: { date: "2026-12-26", min: "2026-12-20", time: "19:00" },
      zone: "PST",
    });
  });

  it("has no time when no night has ever been announced", () => {
    openPage();

    expect(browserStart(undefined)().prefill.time).toBe("");
  });

  it("is read once, so the form does not change under the admin as the clock moves", () => {
    openPage();
    const read = browserStart(undefined);
    const first = read();

    vi.setSystemTime(new Date("2026-12-21T18:00:00Z"));
    expect(read()).toBe(first);
  });
});
