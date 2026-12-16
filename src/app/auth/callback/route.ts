import { io } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { checkCallback, LOGIN_COOKIE_PATH, STATE_COOKIE, VERIFIER_COOKIE } from "@/auth/callback";
import {
  appUrl,
  discordClientId,
  discordClientSecret,
  secureCookies,
  sessionSecret,
} from "@/auth/config";
import { fetchDiscordUser } from "@/auth/discord";
import { sealSession, SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/auth/session";
import { recordLogin } from "@/core/users";
import { getDb } from "@/db";

/**
 * Where Discord returns the visitor after /auth/login.
 *
 * A login that went through is recorded, gets a session cookie and lands on
 * the front page. Anything else lands on /?login=failed with nothing saved
 * and no session: the visitor cancelled, Discord reported an error, the state
 * did not match, or the exchange failed.
 */
export async function GET(request: NextRequest) {
  // `next build` tries to prerender a GET handler. This stops it there, so a
  // build needs none of the auth variables and no visitor shares an answer.
  await io();

  const app = appUrl();
  const failed = () => leave(new URL("/?login=failed", app));

  const check = checkCallback(
    request.nextUrl.searchParams,
    request.cookies.get(STATE_COOKIE)?.value,
  );
  const verifier = request.cookies.get(VERIFIER_COOKIE)?.value;
  if (!check.ok || !verifier) return failed();

  const user = await fetchDiscordUser({
    clientId: discordClientId(),
    clientSecret: discordClientSecret(),
    redirectUri: new URL("/auth/callback", app).href,
    code: check.code,
    verifier,
  });
  if (user === undefined) return failed();

  // Sealed before anything is saved: a login that cannot get a session leaves no row.
  const session = await sealSession(user.discordId, sessionSecret());
  recordLogin(getDb(), user, new Date());

  const response = leave(new URL("/", app));
  response.cookies.set(SESSION_COOKIE, session, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

/**
 * A redirect that also expires the two login cookies. They are for one
 * attempt, whether it worked or not.
 */
function leave(to: URL): NextResponse {
  const response = NextResponse.redirect(to);
  for (const name of [STATE_COOKIE, VERIFIER_COOKIE]) {
    response.cookies.set(name, "", { path: LOGIN_COOKIE_PATH, maxAge: 0 });
  }
  return response;
}
