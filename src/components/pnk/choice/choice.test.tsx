import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Choice } from "./choice";

const KINDS = [
  { value: "MAIN", label: "Main" },
  { value: "AFFILIATE", label: "Affiliate" },
];

const render = (props: Partial<Parameters<typeof Choice>[0]> = {}) =>
  renderToStaticMarkup(
    <Choice
      label="Membership"
      name="membership"
      options={KINDS}
      defaultValue="AFFILIATE"
      {...props}
    />,
  );

/** Each radio input's attributes, in the order the markup has them. */
const radios = (html: string) =>
  [...html.matchAll(/<input ([^>]*)\/>/g)].map((match) => ({
    type: /\btype="([^"]*)"/.exec(match[1])?.[1],
    name: /\bname="([^"]*)"/.exec(match[1])?.[1],
    value: /\bvalue="([^"]*)"/.exec(match[1])?.[1],
    checked: /\bchecked=""/.test(match[1]),
  }));

describe("Choice", () => {
  it("is a radio group named by its label", () => {
    const html = render();
    const labelledBy = /^<div [^>]*role="radiogroup"[^>]*aria-labelledby="([^"]*)"/.exec(html)?.[1];

    expect(labelledBy).toBeTruthy();
    expect(html).toMatch(new RegExp(`<span [^>]*id="${labelledBy}"[^>]*>Membership</span>`));
  });

  it("is one native radio per option, all posting under its name", () => {
    expect(radios(render()).map(({ type, name, value }) => [type, name, value])).toEqual([
      ["radio", "membership", "MAIN"],
      ["radio", "membership", "AFFILIATE"],
    ]);
  });

  it("starts with exactly the given option chosen", () => {
    expect(radios(render()).map((radio) => radio.checked)).toEqual([false, true]);
    expect(radios(render({ defaultValue: "MAIN" })).map((radio) => radio.checked)).toEqual([
      true,
      false,
    ]);
  });

  it("shows each option's label beside its radio, inside one label element", () => {
    const html = render();

    expect(html).toMatch(/<label [^>]*><input [^>]*value="MAIN"[^>]*\/><span [^>]*>Main<\/span>/);
    expect(html).toMatch(
      /<label [^>]*><input [^>]*value="AFFILIATE"[^>]*\/><span [^>]*>Affiliate<\/span>/,
    );
  });

  it("takes a plain string as both the value and the label", () => {
    const html = render({ options: ["Yes", "No"], defaultValue: "No" });

    expect(radios(html).map(({ value, checked }) => [value, checked])).toEqual([
      ["Yes", false],
      ["No", true],
    ]);
    expect(html).toMatch(/<span [^>]*>Yes<\/span>/);
  });

  it("gives two groups on one page label ids of their own", () => {
    const html = renderToStaticMarkup(
      <>
        <Choice label="Membership" name="a" options={KINDS} defaultValue="MAIN" />
        <Choice label="Membership" name="b" options={KINDS} defaultValue="MAIN" />
      </>,
    );
    const ids = [...html.matchAll(/aria-labelledby="([^"]*)"/g)].map((match) => match[1]);

    expect(new Set(ids).size).toBe(2);
  });

  it("marks itself as a block when it is to take the full width", () => {
    expect(render({ block: true })).toContain('data-block="true"');
    expect(render()).not.toContain("data-block");
  });

  it("keeps its own classes beside a given one", () => {
    const own = /^<div class="([^"]*)"/.exec(render())?.[1] ?? "";

    expect(own).not.toBe("");
    expect(render({ className: "mt-2" })).toContain(`class="${own} mt-2"`);
  });
});
