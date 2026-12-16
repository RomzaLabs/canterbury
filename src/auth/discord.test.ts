import { describe, expect, it, vi } from "vitest";
import { authorizeUrl, fetchDiscordUser, newLoginAttempt } from "./discord";

const APP = {
  clientId: "1234567890",
  clientSecret: "the-client-secret",
  redirectUri: "http://localhost:3000/auth/callback",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** A fetch that answers each call with the next response, and records the calls. */
function fetchAnswering(...responses: Response[]) {
  return vi.fn<typeof fetch>(async () => {
    const next = responses.shift();
    if (!next) throw new Error("an unexpected request");
    return next;
  });
}

// A new one each time: a Response can be read only once.
const token = () => json({ access_token: "the-access-token", token_type: "Bearer" });

describe("newLoginAttempt", () => {
  it("makes a state and a verifier that are long, URL-safe and new each time", () => {
    const first = newLoginAttempt();
    const second = newLoginAttempt();

    for (const value of [first.state, first.verifier, second.state, second.verifier]) {
      // 32 random bytes in base64url. RFC 7636 asks for 43 characters or more.
      expect(value).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    }
    expect(new Set([first.state, first.verifier, second.state, second.verifier]).size).toBe(4);
  });
});

describe("authorizeUrl", () => {
  // The verifier and its challenge from RFC 7636, appendix B.
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const url = authorizeUrl({ ...APP, state: "the-state", verifier });

  it("points at Discord's authorize page", () => {
    expect(url.origin + url.pathname).toBe("https://discord.com/oauth2/authorize");
  });

  it("asks for the identify scope and nothing wider", () => {
    expect(url.searchParams.get("scope")).toBe("identify");
  });

  it("carries the client, the return address and the state", () => {
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("client_id")).toBe(APP.clientId);
    expect(url.searchParams.get("redirect_uri")).toBe(APP.redirectUri);
    expect(url.searchParams.get("state")).toBe("the-state");
  });

  it("sends the S256 challenge of the verifier, never the verifier", () => {
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
    expect(url.href).not.toContain(verifier);
  });

  it("never carries the client secret", () => {
    expect(url.href).not.toContain(APP.clientSecret);
  });
});

describe("fetchDiscordUser", () => {
  const exchange = { ...APP, code: "the-code", verifier: "the-verifier" };

  it("exchanges the code, then reads who logged in", async () => {
    const fetcher = fetchAnswering(
      token(),
      json({ id: "123456789012345678", username: "mara", global_name: "Mara Lindqvist" }),
    );

    expect(await fetchDiscordUser(exchange, fetcher)).toEqual({
      discordId: "123456789012345678",
      discordName: "Mara Lindqvist",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("sends the code, the return address and the verifier to Discord's token endpoint", async () => {
    const fetcher = fetchAnswering(token(), json({ id: "1", username: "mara" }));
    await fetchDiscordUser(exchange, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://discord.com/api/oauth2/token");
    expect(init?.method).toBe("POST");
    const body = new URLSearchParams(String(init?.body));
    expect(Object.fromEntries(body)).toEqual({
      grant_type: "authorization_code",
      code: "the-code",
      redirect_uri: APP.redirectUri,
      code_verifier: "the-verifier",
    });
  });

  it("sends the client secret as Basic credentials, not in the body or the address", async () => {
    const fetcher = fetchAnswering(token(), json({ id: "1", username: "mara" }));
    await fetchDiscordUser(exchange, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    const headers = new Headers(init?.headers);
    const credentials = Buffer.from(`${APP.clientId}:${APP.clientSecret}`).toString("base64");
    expect(headers.get("Authorization")).toBe(`Basic ${credentials}`);
    expect(String(init?.body)).not.toContain(APP.clientSecret);
    expect(String(url)).not.toContain(APP.clientSecret);
  });

  it("reads the user with the access token", async () => {
    const fetcher = fetchAnswering(token(), json({ id: "1", username: "mara" }));
    await fetchDiscordUser(exchange, fetcher);

    const [url, init] = fetcher.mock.calls[1];
    expect(String(url)).toBe("https://discord.com/api/users/@me");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer the-access-token");
  });

  it("uses the username when the account has no display name", async () => {
    const fetcher = fetchAnswering(
      token(),
      json({ id: "123456789012345678", username: "mara", global_name: null }),
    );

    expect((await fetchDiscordUser(exchange, fetcher))?.discordName).toBe("mara");
  });

  it("finds nobody when Discord refuses the code, and asks for nothing more", async () => {
    const fetcher = fetchAnswering(json({ error: "invalid_grant" }, 400));

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("finds nobody when the token answer holds no access token", async () => {
    const fetcher = fetchAnswering(json({ token_type: "Bearer" }));

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("finds nobody when Discord refuses the access token", async () => {
    const fetcher = fetchAnswering(token(), json({ message: "401: Unauthorized" }, 401));

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
  });

  it.each([
    ["no ID", { username: "mara" }],
    ["an ID that is not a snowflake", { id: "../admin", username: "mara" }],
    ["a numeric ID, which would lose digits", { id: 123456789012345680, username: "mara" }],
    ["no name at all", { id: "123456789012345678" }],
  ])("finds nobody when the user answer has %s", async (_, user) => {
    const fetcher = fetchAnswering(token(), json(user));

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
  });

  it("finds nobody when an answer is not JSON", async () => {
    const fetcher = fetchAnswering(new Response("<html>502 Bad Gateway</html>"));

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
  });

  it("finds nobody when Discord cannot be reached", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await fetchDiscordUser(exchange, fetcher)).toBeUndefined();
  });
});
