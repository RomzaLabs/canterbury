import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOGIN } from "@/app/content";
import { LoginBannerView } from "./login-banner";

const MEMBER = { name: "Mara Lindqvist", member: true, admin: false };
const GUEST = { name: "Jonas Okafor", member: false, admin: false };

const render = (props: Parameters<typeof LoginBannerView>[0]) =>
  renderToStaticMarkup(<LoginBannerView {...props} />);

describe("the login banner", () => {
  it("tells a logged-in person who is not a member how membership works", () => {
    const html = render({ viewer: GUEST, login: undefined });
    expect(html).toContain(LOGIN.notMemberBanner);
    expect(html).toMatch(/^<div [^>]*role="status"/);
  });

  it("shows nothing to a member", () => {
    expect(render({ viewer: MEMBER, login: undefined })).toBe("");
  });

  it("shows nothing to a logged-out visitor", () => {
    expect(render({ viewer: undefined, login: undefined })).toBe("");
  });

  it("tells a logged-out visitor that the login did not go through", () => {
    const html = render({ viewer: undefined, login: "failed" });
    expect(html).toContain(LOGIN.failedBanner);
    expect(html).toMatch(/^<div [^>]*role="status"/);
  });

  it("does not claim a failed login to someone who is logged in", () => {
    expect(render({ viewer: MEMBER, login: "failed" })).toBe("");

    const html = render({ viewer: GUEST, login: "failed" });
    expect(html).toContain(LOGIN.notMemberBanner);
    expect(html).not.toContain(LOGIN.failedBanner);
  });

  it("ignores any other value of the login parameter", () => {
    expect(render({ viewer: undefined, login: "ok" })).toBe("");
    expect(render({ viewer: undefined, login: "" })).toBe("");
    expect(render({ viewer: undefined, login: ["failed", "failed"] })).toBe("");
  });
});
