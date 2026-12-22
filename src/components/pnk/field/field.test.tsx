import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Field } from "./field";

const render = (props: Partial<Parameters<typeof Field>[0]> = {}) =>
  renderToStaticMarkup(<Field label="RSI handle" name="handle" {...props} />);

/** The value of one attribute of the input, or undefined when it has none. */
const inputAttribute = (html: string, name: string) =>
  new RegExp(`<input [^>]*\\b${name}="([^"]*)"`).exec(html)?.[1];

describe("Field", () => {
  it("labels its input, so a tap on the label lands in the field", () => {
    const html = render();
    const id = inputAttribute(html, "id");

    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<label [^>]*for="${id}"[^>]*>RSI handle</label>`));
  });

  it("uses the id it is given", () => {
    expect(inputAttribute(render({ id: "h0" }), "id")).toBe("h0");
  });

  it("gives two fields on one page ids of their own", () => {
    const html = renderToStaticMarkup(
      <>
        <Field label="Discord ID" name="discordId" />
        <Field label="RSI handle" name="handle" />
      </>,
    );
    const ids = [...html.matchAll(/<input [^>]*\bid="([^"]*)"/g)].map((match) => match[1]);

    expect(new Set(ids).size).toBe(2);
  });

  it("is a single-line text input that posts under its name", () => {
    const html = render();

    expect(inputAttribute(html, "type")).toBe("text");
    expect(inputAttribute(html, "name")).toBe("handle");
  });

  it("starts with the value it is given and shows the placeholder as an example", () => {
    const html = render({ defaultValue: "Corvid_Halloran", placeholder: "Handle_As_On_RSI" });

    expect(inputAttribute(html, "value")).toBe("Corvid_Halloran");
    expect(inputAttribute(html, "placeholder")).toBe("Handle_As_On_RSI");
  });

  it("asks a phone for the numeric keyboard when told to", () => {
    expect(inputAttribute(render({ inputMode: "numeric" }), "inputMode")).toBe("numeric");
    expect(render()).not.toContain("inputMode");
  });

  it("leaves what is typed alone: no autocomplete and no spell check", () => {
    const html = render();

    expect(inputAttribute(html, "autoComplete")).toBe("off");
    expect(inputAttribute(html, "spellCheck")).toBe("false");
  });

  it("is mono unless told otherwise", () => {
    expect(render()).toContain('data-mono="true"');
    expect(render({ mono: false })).not.toContain("data-mono");
  });

  describe("with an error", () => {
    const html = render({
      id: "h0",
      defaultValue: "Corvid_Halloran",
      errorLabel: "Already linked",
      error: "Corvid_Halloran belongs to Mara Lindqvist.",
    });

    it("marks the field and the input as invalid", () => {
      expect(html).toMatch(/^<div [^>]*data-invalid="true"/);
      expect(inputAttribute(html, "aria-invalid")).toBe("true");
    });

    it("shows an error Form Message directly under the input", () => {
      expect(html).toMatch(
        /<input [^>]*\/><p [^>]*data-tone="error"[^>]*><b [^>]*>Already linked<\/b><span[^>]*>Corvid_Halloran belongs to Mara Lindqvist\.<\/span><\/p><\/div>$/,
      );
    });

    it("points the input at the message, so it is read out with the field", () => {
      const described = inputAttribute(html, "aria-describedby");

      expect(described).toBeTruthy();
      expect(html).toMatch(new RegExp(`<p [^>]*id="${described}"`));
    });

    it("keeps what was typed", () => {
      expect(inputAttribute(html, "value")).toBe("Corvid_Halloran");
    });
  });

  describe("with a hint", () => {
    const html = render({ id: "t0", defaultValue: "19:00", hint: "Your time, PST." });

    it("shows it as one line directly under the input", () => {
      expect(html).toMatch(/<input [^>]*\/><p [^>]*>Your time, PST\.<\/p><\/div>$/);
    });

    it("points the input at the hint, so it is read out with the field", () => {
      const described = inputAttribute(html, "aria-describedby");

      expect(described).toBeTruthy();
      expect(html).toMatch(new RegExp(`<p [^>]*id="${described}"[^>]*>Your time, PST\\.</p>`));
    });

    it("is not an error: no alert and no invalid marks", () => {
      expect(html).not.toContain('role="alert"');
      expect(html).not.toContain("data-invalid");
      expect(html).not.toContain("aria-invalid");
    });

    it("gives way to an error, which says what to do next", () => {
      const wrong = render({
        hint: "Your time, PST.",
        errorLabel: "Check the time",
        error: "Write the time as 19:00, on the 24-hour clock.",
      });

      expect(wrong).not.toContain("Your time, PST.");
      expect(wrong).toMatch(/<p [^>]*data-tone="error"[^>]*><b [^>]*>Check the time<\/b>/);
    });
  });

  it("has no message and no invalid marks without an error", () => {
    const html = render();

    expect(html).not.toContain("<p");
    expect(html).not.toContain("data-invalid");
    expect(html).not.toContain("aria-invalid");
    expect(html).not.toContain("aria-describedby");
  });

  it("keeps its own classes beside a given one", () => {
    const own = /^<div class="([^"]*)"/.exec(render())?.[1] ?? "";

    expect(own).not.toBe("");
    expect(render({ className: "max-lg:w-full" })).toContain(`class="${own} max-lg:w-full"`);
  });
});
