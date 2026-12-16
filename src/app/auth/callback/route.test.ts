import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATE_COOKIE, VERIFIER_COOKIE } from "@/auth/callback";
import { readSession, SESSION_COOKIE } from "@/auth/session";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { GET } from "./route";

const SECRET = "a-session-secret-of-32-characters!";
const MARA = "123456789012345678";
const FAILED = "http://localhost:3000/?login=failed";

/** A return from Discord. By default the browser still holds both login cookies. */
function request(query: string, cookies: Record<string, string> = LOGIN_COOKIES) {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  return new NextRequest(`http://localhost:3000/auth/callback?${query}`, { headers: { cookie } });
}

const LOGIN_COOKIES = { [STATE_COOKIE]: "the-state", [VERIFIER_COOKIE]: "the-verifier" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Discord, answering the token request and then the user request. */
function discordAnswers(...responses: Response[]) {
  const fetcher = vi.fn<typeof fetch>(async () => {
    const next = responses.shift();
    if (!next) throw new Error("an unexpected request to Discord");
    return next;
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

function setCookie(response: Response, name: string) {
  const header = response.headers.getSetCookie().find((line) => line.startsWith(`${name}=`));
  if (!header) return undefined;
  const [pair, ...attributes] = header.split("; ");
  return { value: pair.slice(name.length + 1), attributes: attributes.map((a) => a.toLowerCase()) };
}

/** getDb() keeps its connection here. Dropping it gives each test its own database, or none. */
function forgetDb() {
  delete (globalThis as { __canterburyDb?: unknown }).__canterburyDb;
}

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.stubEnv("APP_URL", "http://localhost:3000");
    vi.stubEnv("DISCORD_CLIENT_ID", "1234567890");
    vi.stubEnv("DISCORD_CLIENT_SECRET", "the-client-secret");
    vi.stubEnv("SESSION_SECRET", SECRET);
    // No database unless a test asks for one: opening it then throws.
    vi.stubEnv("DATABASE_PATH", undefined);
    forgetDb();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    forgetDb();
  });

  describe("a login that did not go through", () => {
    it.each([
      ["the visitor cancelled on Discord", "error=access_denied&state=the-state", LOGIN_COOKIES],
      ["Discord sent no code", "state=the-state", LOGIN_COOKIES],
      ["the state does not match", "code=the-code&state=another-state", LOGIN_COOKIES],
      [
        "the browser holds no state cookie",
        "code=the-code&state=the-state",
        { [VERIFIER_COOKIE]: "the-verifier" },
      ],
      [
        "the browser holds no verifier cookie",
        "code=the-code&state=the-state",
        { [STATE_COOKIE]: "the-state" },
      ],
    ])("when %s: no request to Discord, no session, nothing saved", async (_, query, cookies) => {
      const discord = discordAnswers();

      const response = await GET(request(query, cookies));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(FAILED);
      expect(setCookie(response, SESSION_COOKIE)).toBeUndefined();
      expect(discord).not.toHaveBeenCalled();
    });

    it("when Discord refuses the code: no session, nothing saved", async () => {
      discordAnswers(json({ error: "invalid_grant" }, 400));

      const response = await GET(request("code=the-code&state=the-state"));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(FAILED);
      expect(setCookie(response, SESSION_COOKIE)).toBeUndefined();
    });

    it("expires both login cookies, so the attempt cannot be replayed", async () => {
      discordAnswers();

      const response = await GET(request("error=access_denied&state=the-state"));

      for (const name of [STATE_COOKIE, VERIFIER_COOKIE]) {
        const cookie = setCookie(response, name);
        expect(cookie?.value).toBe("");
        expect(cookie?.attributes).toContain("path=/auth");
        expect(cookie?.attributes).toContain("max-age=0");
      }
    });
  });

  describe("a login that went through", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_PATH", ":memory:");
      runMigrations();
    });

    const login = async () => {
      const discord = discordAnswers(
        json({ access_token: "the-access-token", token_type: "Bearer" }),
        json({ id: MARA, username: "mara", global_name: "Mara Lindqvist" }),
      );
      const response = await GET(request("code=the-code&state=the-state"));
      return { response, discord };
    };

    it("redirects to the front page", async () => {
      const { response } = await login();

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost:3000/");
    });

    it("exchanges the code with the verifier from the cookie", async () => {
      const { discord } = await login();

      const body = new URLSearchParams(String(discord.mock.calls[0][1]?.body));
      expect(body.get("code")).toBe("the-code");
      expect(body.get("code_verifier")).toBe("the-verifier");
      expect(body.get("redirect_uri")).toBe("http://localhost:3000/auth/callback");
    });

    it("records the login as an unlinked account", async () => {
      await login();

      expect(findByDiscordId(getDb(), MARA)).toMatchObject({
        discordName: "Mara Lindqvist",
        membership: "NONE",
      });
    });

    it("sets a session cookie that seals the Discord ID and nothing readable", async () => {
      const { response } = await login();
      const cookie = setCookie(response, SESSION_COOKIE);

      expect(await readSession(cookie?.value ?? "", SECRET)).toBe(MARA);
      expect(cookie?.value).not.toContain(MARA);
    });

    it("keeps the session for 30 days, site-wide, out of reach of scripts", async () => {
      const { response } = await login();
      const attributes = setCookie(response, SESSION_COOKIE)?.attributes;

      expect(attributes).toContain("path=/");
      expect(attributes).toContain(`max-age=${30 * 24 * 60 * 60}`);
      expect(attributes).toContain("httponly");
      expect(attributes).toContain("samesite=lax");
      expect(attributes).not.toContain("secure");
    });

    it("marks the session cookie Secure when APP_URL is https", async () => {
      vi.stubEnv("APP_URL", "https://purnkleen.com");

      const { response } = await login();

      expect(setCookie(response, SESSION_COOKIE)?.attributes).toContain("secure");
      expect(response.headers.get("location")).toBe("https://purnkleen.com/");
    });

    it("expires both login cookies", async () => {
      const { response } = await login();

      expect(setCookie(response, STATE_COOKIE)?.value).toBe("");
      expect(setCookie(response, VERIFIER_COOKIE)?.value).toBe("");
    });

    it("keeps Discord's access token out of the response", async () => {
      const { response } = await login();

      expect(response.headers.getSetCookie().join("\n")).not.toContain("the-access-token");
      expect(response.headers.get("location")).not.toContain("the-access-token");
    });
  });
});
