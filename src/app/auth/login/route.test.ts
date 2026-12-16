import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATE_COOKIE, VERIFIER_COOKIE } from "@/auth/callback";
import { GET } from "./route";

function request(host: string, path = "/auth/login") {
  return new NextRequest(`http://${host}${path}`, { headers: { host } });
}

/** One Set-Cookie header by cookie name, split into its value and attributes. */
function cookie(response: Response, name: string) {
  const header = response.headers.getSetCookie().find((line) => line.startsWith(`${name}=`));
  if (!header) return undefined;
  const [pair, ...attributes] = header.split("; ");
  return { value: pair.slice(name.length + 1), attributes: attributes.map((a) => a.toLowerCase()) };
}

describe("GET /auth/login", () => {
  beforeEach(() => {
    vi.stubEnv("APP_URL", "http://localhost:3000");
    vi.stubEnv("DISCORD_CLIENT_ID", "1234567890");
    vi.stubEnv("DISCORD_CLIENT_SECRET", "the-client-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("on the canonical host", () => {
    it("redirects to Discord's authorize page for the identify scope", async () => {
      const response = await GET(request("localhost:3000"));
      const location = new URL(response.headers.get("location") ?? "");

      expect(response.status).toBe(307);
      expect(location.origin + location.pathname).toBe("https://discord.com/oauth2/authorize");
      expect(location.searchParams.get("scope")).toBe("identify");
      expect(location.searchParams.get("client_id")).toBe("1234567890");
      expect(location.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth/callback");
    });

    it("puts the state it sent to Discord in a cookie", async () => {
      const response = await GET(request("localhost:3000"));
      const location = new URL(response.headers.get("location") ?? "");

      expect(cookie(response, STATE_COOKIE)?.value).toBe(location.searchParams.get("state"));
      expect(location.searchParams.get("state")).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    });

    it("keeps the verifier in a cookie and sends Discord only its hash", async () => {
      const response = await GET(request("localhost:3000"));
      const location = new URL(response.headers.get("location") ?? "");
      const verifier = cookie(response, VERIFIER_COOKIE)?.value ?? "";

      expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,}$/);
      expect(location.searchParams.get("code_challenge")).toBe(
        createHash("sha256").update(verifier).digest("base64url"),
      );
      expect(location.href).not.toContain(verifier);
    });

    it.each([STATE_COOKIE, VERIFIER_COOKIE])(
      "keeps %s for ten minutes, on /auth only, out of reach of scripts",
      async (name) => {
        const attributes = cookie(await GET(request("localhost:3000")), name)?.attributes;

        expect(attributes).toContain("path=/auth");
        expect(attributes).toContain("max-age=600");
        expect(attributes).toContain("httponly");
        // Lax, not Strict: the cookie has to come back on the return from discord.com.
        expect(attributes).toContain("samesite=lax");
      },
    );

    it("marks the cookies Secure when APP_URL is https", async () => {
      vi.stubEnv("APP_URL", "https://purnkleen.com");

      const response = await GET(request("purnkleen.com"));

      expect(cookie(response, STATE_COOKIE)?.attributes).toContain("secure");
      expect(cookie(response, VERIFIER_COOKIE)?.attributes).toContain("secure");
    });

    it("leaves Secure off on http://localhost", async () => {
      const response = await GET(request("localhost:3000"));

      expect(cookie(response, STATE_COOKIE)?.attributes).not.toContain("secure");
    });

    it("starts a new attempt each time", async () => {
      const first = cookie(await GET(request("localhost:3000")), STATE_COOKIE)?.value;
      const second = cookie(await GET(request("localhost:3000")), STATE_COOKIE)?.value;

      expect(first).not.toBe(second);
    });

    it("never puts the client secret in the address", async () => {
      const response = await GET(request("localhost:3000"));

      expect(response.headers.get("location")).not.toContain("the-client-secret");
    });
  });

  describe("on another host", () => {
    beforeEach(() => {
      vi.stubEnv("APP_URL", "https://purnkleen.com");
    });

    it.each(["www.purnkleen.com", "purnkleen.fly.dev"])(
      "sends %s to the canonical host first, with no cookie",
      async (host) => {
        const response = await GET(request(host));

        expect(response.status).toBe(307);
        expect(response.headers.get("location")).toBe("https://purnkleen.com/auth/login");
        expect(response.headers.getSetCookie()).toEqual([]);
      },
    );
  });
});
