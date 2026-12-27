import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PingCrew, PingCrewView } from "./ping-crew";

// The real action reads cookies and the database. No test here posts the form.
vi.mock("@/app/actions", async () => {
  const { namedAction } = await import("@/components/admin/test-actions");
  const pingCrew = namedAction("pingCrew");
  // `useActionState` binds the last result to its action. A compiled action
  // keeps its marker through that, so the stand-in has to as well.
  return { pingCrew: Object.assign(pingCrew, { bind: () => pingCrew }) };
});

const render = (props: Partial<Parameters<typeof PingCrewView>[0]> = {}) =>
  renderToStaticMarkup(<PingCrewView canPing action={() => {}} {...props} />);

/** The opening tag of the ping button. */
const pingButton = (html: string) => /<button [^>]*>(?=Ping the crew<\/button>)/.exec(html)?.[0];

const disabled = (html: string) => pingButton(html)?.includes(' disabled=""');

/** The messages under the buttons, each as [tone, label, sentence]. */
const messages = (html: string) =>
  [
    ...html.matchAll(
      /<p [^>]*data-tone="(\w+)"[^>]*><b [^>]*>(.*?)<\/b><span[^>]*>(.*?)<\/span><\/p>/g,
    ),
  ].map((match) => [match[1], match[2], match[3]]);

describe("the ping button", () => {
  const html = render();

  it("is one form with a secondary button, Ping the crew, which submits it", () => {
    expect(html.match(/<form /g)).toHaveLength(1);
    expect(html).toMatch(
      /<form [^>]*><button [^>]*data-variant="secondary"[^>]*type="submit"[^>]*>Ping the crew<\/button><\/form>/,
    );
  });

  it("posts nothing of its own: the action knows the host by their session", () => {
    expect(html).not.toContain("<input");
  });

  it("can be pressed while a ping can go out", () => {
    expect(disabled(html)).toBe(false);
  });

  it("says nothing before the first press", () => {
    expect(messages(html)).toEqual([]);
  });

  it("is disabled when no ping can go out, and says nothing about it", () => {
    const off = render({ canPing: false });

    expect(disabled(off)).toBe(true);
    expect(messages(off)).toEqual([]);
  });

  it("is disabled while a press is on its way, so a double click cannot ping twice", () => {
    expect(disabled(render({ pending: true }))).toBe(true);
  });

  describe("with the host's own RSVP button", () => {
    const both = render({ children: <form id="rsvp" /> });

    it("comes after it", () => {
      expect(both.indexOf('<form id="rsvp">')).toBeGreaterThan(-1);
      expect(both.indexOf("Ping the crew")).toBeGreaterThan(both.indexOf('<form id="rsvp">'));
    });

    it("shares one wrapper with it, as the design's two buttons do", () => {
      expect(both).toMatch(/^<div [^>]*><form id="rsvp"><\/form><form [^>]*>.*?<\/form><\/div>/);
    });
  });

  describe("after a ping that went out", () => {
    const pinged = render({ result: { ok: true, count: 5 } });

    it("says how many people the bot mentioned, as a confirmation", () => {
      expect(messages(pinged)).toEqual([
        ["ok", "Pinged", "The bot mentioned 5 people in the org channel."],
      ]);
    });

    it("says 1 person for one", () => {
      expect(messages(render({ result: { ok: true, count: 1 } }))).toEqual([
        ["ok", "Pinged", "The bot mentioned 1 person in the org channel."],
      ]);
    });

    it("stays disabled for the rest of the page view", () => {
      expect(disabled(pinged)).toBe(true);
    });

    it("puts the message under the buttons, outside their wrapper", () => {
      expect(pinged).toMatch(/<\/form><\/div><p [^>]*data-tone="ok"/);
    });
  });

  describe("after a ping that Discord did not take", () => {
    const failed = render({ result: { ok: false } });

    it("says so as an error, with what to do next", () => {
      expect(messages(failed)).toEqual([
        ["error", "Discord not reached", "Nobody was pinged. Try again in a minute."],
      ]);
    });

    it("can be pressed again", () => {
      expect(disabled(failed)).toBe(false);
    });

    it("is still disabled while the next press is on its way", () => {
      expect(disabled(render({ result: { ok: false }, pending: true }))).toBe(true);
    });
  });
});

describe("the ping button on the page", () => {
  const html = renderToStaticMarkup(
    <PingCrew canPing>
      <form id="rsvp" />
    </PingCrew>,
  );

  it("posts to the ping action", () => {
    expect(html).toMatch(/<form [^>]*action="pingCrew"[^>]*><button [^>]*>Ping the crew</);
  });

  it("starts out ready to press, with nothing said, after the RSVP button", () => {
    expect(disabled(html)).toBe(false);
    expect(messages(html)).toEqual([]);
    expect(html.indexOf("Ping the crew")).toBeGreaterThan(html.indexOf('<form id="rsvp">'));
  });

  it("starts out disabled when no ping can go out", () => {
    expect(disabled(renderToStaticMarkup(<PingCrew canPing={false} />))).toBe(true);
  });
});
