import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormMessage } from "./form-message";

describe("FormMessage", () => {
  it("leads with its label, then the sentence", () => {
    const html = renderToStaticMarkup(
      <FormMessage tone="ok" label="Linked">
        Tessa Okoro is now an affiliate as Tess_Okoro.
      </FormMessage>,
    );

    expect(html).toMatch(
      /^<p [^>]*><b [^>]*>Linked<\/b><span [^>]*>Tessa Okoro is now an affiliate as Tess_Okoro\.<\/span><\/p>$/,
    );
  });

  it("interrupts a screen reader for an error", () => {
    const html = renderToStaticMarkup(<FormMessage tone="error">Type the handle.</FormMessage>);

    expect(html).toContain('role="alert"');
    expect(html).toContain('data-tone="error"');
  });

  it("waits its turn for a confirmation", () => {
    const html = renderToStaticMarkup(<FormMessage tone="ok">Done.</FormMessage>);

    expect(html).toContain('role="status"');
    expect(html).toContain('data-tone="ok"');
  });

  it("has no label element without a label", () => {
    const html = renderToStaticMarkup(<FormMessage tone="ok">Done.</FormMessage>);

    expect(html).not.toContain("<b");
  });

  it("takes an id, so a field can point at it", () => {
    const html = renderToStaticMarkup(
      <FormMessage tone="error" id="h0-msg">
        Type the handle.
      </FormMessage>,
    );

    expect(html).toContain('id="h0-msg"');
  });

  it("keeps its own classes beside a given one", () => {
    const plain = renderToStaticMarkup(<FormMessage tone="ok">Done.</FormMessage>);
    const own = /class="([^"]*)"/.exec(plain)?.[1] ?? "";
    const html = renderToStaticMarkup(
      <FormMessage tone="ok" className="mt-2">
        Done.
      </FormMessage>,
    );

    expect(own).not.toBe("");
    expect(html).toContain(`class="${own} mt-2"`);
  });
});
