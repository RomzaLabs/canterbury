import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HEADER } from "@/app/content";
import { Header } from "./header";

// The login group reads the request. These tests are about the rest of the header.
vi.mock("./login-group", () => ({
  LoginGroup: () => null,
  LoginGroupFallback: () => null,
}));

const html = () => renderToStaticMarkup(<Header />);

/** What React writes for a text in an attribute. */
const inAttribute = (text: string) => text.replaceAll("&", "&amp;");

describe("the header", () => {
  it("links the logo to the home page", () => {
    const logo = `<img [^>]*alt="${inAttribute(HEADER.logoAlt)}"[^>]*>`;
    expect(html()).toMatch(new RegExp(`<a [^>]*href="/"[^>]*>${logo}</a>`));
  });

  it("links the name to the home page, inside its heading", () => {
    expect(html()).toMatch(new RegExp(`<h1[^>]*><a [^>]*href="/"[^>]*>${HEADER.name}</a></h1>`));
  });

  it("links nothing else to the home page", () => {
    expect(html().match(/<a [^>]*href="\/"/g)).toHaveLength(2);
  });
});
