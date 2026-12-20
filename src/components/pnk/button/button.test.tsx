import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("renders a link when given href", () => {
    const html = renderToStaticMarkup(<Button href="/auth/login">Log in</Button>);
    expect(html).toMatch(/^<a [^>]*href="\/auth\/login"[^>]*>Log in<\/a>$/);
    expect(html).not.toContain("type=");
  });

  it("renders a button that does not submit a form when given no href", () => {
    const html = renderToStaticMarkup(<Button>Log out</Button>);
    expect(html).toMatch(/^<button [^>]*type="button"[^>]*>Log out<\/button>$/);
  });

  it("submits a form when asked to", () => {
    const html = renderToStaticMarkup(<Button type="submit">Link</Button>);
    expect(html).toContain('type="submit"');
  });

  it("is secondary unless told otherwise", () => {
    expect(renderToStaticMarkup(<Button>Log out</Button>)).toContain('data-variant="secondary"');
    expect(renderToStaticMarkup(<Button href="/">Home</Button>)).toContain(
      'data-variant="secondary"',
    );
  });

  it.each(["primary", "secondary", "emergency", "link", "plain"] as const)(
    "writes the %s variant to data-variant",
    (variant) => {
      const html = renderToStaticMarkup(<Button variant={variant}>Go</Button>);
      expect(html).toContain(`data-variant="${variant}"`);
    },
  );

  it("leaves the content of a plain link looking as it did", () => {
    const html = renderToStaticMarkup(
      <Button variant="plain" href="/">
        <span>Home</span>
      </Button>,
    );
    expect(html).toMatch(/^<a [^>]*href="\/"[^>]*><span>Home<\/span><\/a>$/);
    expect(html).not.toContain("eu-btn");
    expect(html).not.toContain("underline");
  });

  it("disables a button natively", () => {
    const html = renderToStaticMarkup(<Button disabled>Link</Button>);
    expect(html).toMatch(/^<button [^>]*disabled=""/);
  });

  it("gives a disabled link nowhere to go and says so to assistive tech", () => {
    const html = renderToStaticMarkup(
      <Button href="/admin" disabled>
        Admin
      </Button>,
    );
    expect(html).toMatch(/^<a /);
    expect(html).not.toContain("href=");
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('role="link"');
  });

  it("passes other attributes through and keeps its own classes", () => {
    const plain = renderToStaticMarkup(<Button>Go</Button>);
    const own = /class="([^"]*)"/.exec(plain)?.[1] ?? "";
    const html = renderToStaticMarkup(
      <Button aria-label="Unlink Mara" className="w-full">
        Unlink
      </Button>,
    );
    expect(html).toContain('aria-label="Unlink Mara"');
    expect(own).not.toBe("");
    expect(html).toContain(`class="${own} w-full"`);
  });
});
