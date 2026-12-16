import { createHash, randomBytes } from "node:crypto";

/**
 * The two requests Discord login makes, written out by hand: the address to
 * send a visitor to, and the exchange of the code Discord sends back. There is
 * no cryptography of our own here. The state and PKCE's verifier are random
 * bytes, and the challenge is a SHA-256 of the verifier.
 *
 * Every address is fixed, so the client secret can only ever go to
 * discord.com. Discord's reference: https://discord.com/developers/docs/topics/oauth2
 */

const AUTHORIZE_URL = "https://discord.com/oauth2/authorize";
const TOKEN_URL = "https://discord.com/api/oauth2/token";
const USER_URL = "https://discord.com/api/users/@me";

/** A login that never answers must not hold the visitor's request open. */
const TIMEOUT_MS = 10_000;

/** The Discord application, and where Discord sends the visitor back to. */
export interface DiscordApp {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** The two secrets of one login attempt. Both live in cookies until the callback. */
export interface LoginAttempt {
  /** Returned by Discord untouched: shows that this browser started this login. */
  state: string;
  /** PKCE: only its hash goes to Discord at first, so a stolen code is useless. */
  verifier: string;
}

export function newLoginAttempt(): LoginAttempt {
  return {
    state: randomBytes(32).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
  };
}

/** Where to send the visitor to approve the login. The scope is `identify` only. */
export function authorizeUrl({
  clientId,
  redirectUri,
  state,
  verifier,
}: Omit<DiscordApp, "clientSecret"> & LoginAttempt): URL {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
  return url;
}

/** What a login tells us about the person. Matches `recordLogin`. */
export interface DiscordUser {
  discordId: string;
  discordName: string;
}

/**
 * Exchanges the code from the callback and reads who logged in. Undefined
 * when anything at all goes wrong, which the callback treats as a failed
 * login: nothing is saved and no session is set.
 *
 * The access token is used for one request and then dropped. Nothing is kept
 * that would need refreshing.
 */
export async function fetchDiscordUser(
  {
    clientId,
    clientSecret,
    redirectUri,
    code,
    verifier,
  }: DiscordApp & {
    code: string;
    verifier: string;
  },
  fetcher: typeof fetch = fetch,
): Promise<DiscordUser | undefined> {
  try {
    const tokenResponse = await fetcher(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!tokenResponse.ok) return failed(`the token exchange answered ${tokenResponse.status}`);

    const accessToken = field(await tokenResponse.json(), "access_token");
    if (typeof accessToken !== "string" || accessToken === "") {
      return failed("the token answer held no access token");
    }

    const userResponse = await fetcher(USER_URL, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!userResponse.ok) return failed(`the user request answered ${userResponse.status}`);

    const user: unknown = await userResponse.json();
    const id = field(user, "id");
    // The display name, or the username for an account that has none.
    const name = field(user, "global_name") ?? field(user, "username");
    // A snowflake is a string of digits. As a number it would lose its last ones.
    if (typeof id !== "string" || !/^\d{1,20}$/.test(id))
      return failed("the user had no usable ID");
    if (typeof name !== "string" || name === "") return failed("the user had no name");

    return { discordId: id, discordName: name };
  } catch (error) {
    // Unreachable, timed out, or an answer that is not JSON.
    return failed(error instanceof Error ? error.message : "an unknown error");
  }
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** One log line for whoever looks into a login that will not work. Never a secret. */
function failed(reason: string): undefined {
  console.error(`discord login: ${reason}`);
  return undefined;
}
