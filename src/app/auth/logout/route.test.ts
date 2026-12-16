import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE } from "@/auth/session";
import { POST } from "./route";

describe("POST /auth/logout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("answers 303 to the front page, so the browser follows with a GET", async () => {
    const response = await POST();

    // A 307 would make the browser repeat the POST against `/`.
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/");
  });

  it("expires the session cookie", async () => {
    const response = await POST();

    const cookies = response.headers.getSetCookie();
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatch(new RegExp(`^${SESSION_COOKIE}=;`));
    expect(cookies[0]).toMatch(/Path=\//);
    expect(cookies[0]).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/);
  });

  it("needs none of the auth variables", async () => {
    for (const name of [
      "APP_URL",
      "SESSION_SECRET",
      "DISCORD_CLIENT_ID",
      "DISCORD_CLIENT_SECRET",
    ]) {
      vi.stubEnv(name, undefined);
    }

    expect((await POST()).status).toBe(303);
  });
});
