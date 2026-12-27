import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CancelNight, CancelNightView } from "./cancel-night";

// The real action reads cookies and the database. No test here posts the form.
vi.mock("@/app/admin/crew-night/actions", async () => {
  const { namedAction } = await import("@/components/admin/test-actions");
  const cancel = namedAction("cancel");
  // `useActionState` binds the last result to its action. A compiled action
  // keeps its marker through that, so the stand-in has to as well.
  return { cancel: Object.assign(cancel, { bind: () => cancel }) };
});

const SENTENCE =
  "A crew night is already announced. The next one can be announced when it is over or cancelled.";
const NOTE =
  "Cancelling removes the night, every answer to it and the post in Discord. It can’t be undone.";

const render = (props: Partial<Parameters<typeof CancelNightView>[0]> = {}) =>
  renderToStaticMarkup(<CancelNightView action={() => {}} {...props} />);

/** The messages in the control, each as [tone, label, sentence]. */
const messages = (html: string) =>
  [
    ...html.matchAll(
      /<p [^>]*data-tone="(\w+)"[^>]*><b [^>]*>(.*?)<\/b><span[^>]*>(.*?)<\/span><\/p>/g,
    ),
  ].map((match) => [match[1], match[2], match[3]]);

describe("the cancel control", () => {
  const html = render();

  it("says a night is already announced, and when the next one can be", () => {
    expect(html).toContain(`>${SENTENCE}</p>`);
  });

  it("is one form with an emergency button, Cancel crew night, which submits it", () => {
    expect(html.match(/<form /g)).toHaveLength(1);
    expect(html).toMatch(
      /<form [^>]*><button [^>]*data-variant="emergency"[^>]*type="submit"[^>]*>Cancel crew night<\/button><\/form>/,
    );
  });

  it("posts nothing of its own: the action finds the night itself", () => {
    expect(html).not.toContain("<input");
  });

  it("can be pressed", () => {
    expect(html).not.toContain(' disabled=""');
  });

  it("puts the button after the sentence, in one row with it", () => {
    expect(html).toMatch(
      new RegExp(`<div [^>]*><p [^>]*>${SENTENCE}</p><form [^>]*>.*?</form></div>`),
    );
  });

  it("says under the row what cancelling removes, and that it cannot be undone", () => {
    expect(html).toMatch(new RegExp(`</form></div><p [^>]*>${NOTE}</p></div>`));
  });

  it("says nothing before the first press", () => {
    expect(messages(html)).toEqual([]);
  });

  describe("after a press that Discord did not take", () => {
    const refused = render({ refusal: "discord" });

    it("says so as an error, with what to do next", () => {
      expect(messages(refused)).toEqual([
        [
          "error",
          "Discord not reached",
          "Nothing was cancelled. Press Cancel crew night again in a minute.",
        ],
      ]);
    });

    it("puts the message first, ahead of the row", () => {
      expect(refused).toMatch(/^<div [^>]*><p [^>]*data-tone="error"/);
      expect(refused.indexOf('data-tone="error"')).toBeLessThan(refused.indexOf(SENTENCE));
    });

    it("can be pressed again", () => {
      expect(refused).toMatch(/<button [^>]*type="submit"[^>]*>Cancel crew night<\/button>/);
      expect(refused).not.toContain(' disabled=""');
    });
  });
});

describe("the cancel control on the page", () => {
  const html = renderToStaticMarkup(<CancelNight />);

  it("posts to the cancel action", () => {
    expect(html).toMatch(/<form [^>]*action="cancel"[^>]*><button [^>]*>Cancel crew night</);
  });

  it("starts out with nothing said", () => {
    expect(messages(html)).toEqual([]);
  });
});
