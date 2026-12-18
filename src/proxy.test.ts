import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sealSession, SESSION_COOKIE } from "@/auth/session";
import { config, proxy } from "./proxy";

const SECRET = "a-session-secret-of-32-characters!";
const MARA = "123456789012345678";
const JONAS = "234567890123456789";

function request(seal?: string) {
  const headers = seal === undefined ? undefined : { cookie: `${SESSION_COOKIE}=${seal}` };
  return new NextRequest("http://localhost:3000/admin", { headers });
}

describe("the /admin proxy", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", SECRET);
    vi.stubEnv("ADMIN_DISCORD_IDS", MARA);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lets an admin through to the page", async () => {
    const response = await proxy(request(await sealSession(MARA, SECRET)));

    expect(isRewrite(response)).toBe(false);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a visitor with no session to an address with no page", async () => {
    const response = await proxy(request());

    expect(isRewrite(response)).toBe(true);
    expect(new URL(getRewrittenUrl(response) ?? "").pathname).not.toMatch(/^\/admin/);
  });

  it("sends a logged-in account that is not an admin to the same address", async () => {
    const guest = await proxy(request(await sealSession(JONAS, SECRET)));
    const visitor = await proxy(request());

    expect(isRewrite(guest)).toBe(true);
    expect(getRewrittenUrl(guest)).toBe(getRewrittenUrl(visitor));
  });

  it("needs no session secret for a visitor with no cookie", async () => {
    vi.stubEnv("SESSION_SECRET", undefined);

    expect(isRewrite(await proxy(request()))).toBe(true);
  });

  it("runs on /admin and what is under it, and nowhere else", () => {
    const runsOn = (url: string) => unstable_doesMiddlewareMatch({ config, url });

    expect(runsOn("/admin")).toBe(true);
    expect(runsOn("/admin/anything")).toBe(true);
    expect(runsOn("/")).toBe(false);
    expect(runsOn("/administrator")).toBe(false);
    expect(runsOn("/auth/login")).toBe(false);
  });
});
