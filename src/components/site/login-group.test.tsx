import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoginGroupView } from "./login-group";

const MEMBER = { userId: 1, name: "Mara Lindqvist", member: true, admin: false };
const GUEST = { userId: 2, name: "Jonas Okafor", member: false, admin: false };
const ADMIN = { userId: 3, name: "Rommel", member: true, admin: true };

describe("the login group", () => {
  describe("logged out", () => {
    const html = renderToStaticMarkup(<LoginGroupView viewer={undefined} />);

    it("is one primary link to /auth/login", () => {
      expect(html).toMatch(/<a [^>]*href="\/auth\/login"[^>]*>Log in with Discord<\/a>/);
      expect(html).toMatch(/<a [^>]*data-variant="primary"/);
    });

    it("shows no plate and no way to log out", () => {
      expect(html).not.toContain("data-tone");
      expect(html).not.toContain("<form");
    });

    it("offers no Admin link", () => {
      expect(html).not.toContain("/admin");
    });
  });

  describe("logged in as a member", () => {
    const html = renderToStaticMarkup(<LoginGroupView viewer={MEMBER} />);

    it("shows the Discord name", () => {
      expect(html).toContain("Mara Lindqvist");
    });

    it("shows a Member plate in the ok tone", () => {
      expect(html).toMatch(/<div [^>]*data-tone="ok"[^>]*>Member<\/div>/);
    });

    it("keeps the plate out of the live regions, since it never changes on the page", () => {
      expect(html).not.toContain("role=");
      expect(html).not.toContain("aria-live");
    });

    it("logs out with a plain form that posts to /auth/logout", () => {
      expect(html).toMatch(/<form [^>]*method="post"/);
      expect(html).toMatch(/<form [^>]*action="\/auth\/logout"/);
      expect(html).toMatch(/<form [^>]*>\s*<button [^>]*type="submit"[^>]*>Log out<\/button>/);
      expect(html).toMatch(/<button [^>]*data-variant="secondary"/);
    });

    it("offers no login link", () => {
      expect(html).not.toContain("/auth/login");
    });

    it("offers no Admin link", () => {
      expect(html).not.toContain("/admin");
    });
  });

  describe("logged in, not a member", () => {
    const html = renderToStaticMarkup(<LoginGroupView viewer={GUEST} />);

    it("shows the Discord name and a Not a member plate in the neutral tone", () => {
      expect(html).toContain("Jonas Okafor");
      expect(html).toMatch(/<div [^>]*data-tone="neutral"[^>]*>Not a member<\/div>/);
    });

    it("can log out", () => {
      expect(html).toMatch(/<form [^>]*action="\/auth\/logout"/);
    });
  });

  describe("logged in as an admin", () => {
    const html = renderToStaticMarkup(<LoginGroupView viewer={ADMIN} />);

    it("offers a text link to /admin", () => {
      expect(html).toMatch(/<a [^>]*href="\/admin"[^>]*>Admin<\/a>/);
      expect(html).toMatch(/<a [^>]*data-variant="link"[^>]*>Admin<\/a>/);
    });

    it("keeps the name, the plate and the way out", () => {
      expect(html).toContain("Rommel");
      expect(html).toMatch(/<div [^>]*data-tone="ok"[^>]*>Member<\/div>/);
      expect(html).toMatch(/<form [^>]*action="\/auth\/logout"/);
    });

    it("puts the Admin link before Log out, so the keyboard reaches them in the order shown", () => {
      expect(html.indexOf('href="/admin"')).toBeLessThan(html.indexOf("<form"));
    });
  });
});
