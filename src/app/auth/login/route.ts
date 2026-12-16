import { io } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import {
  LOGIN_COOKIE_PATH,
  LOGIN_COOKIE_SECONDS,
  STATE_COOKIE,
  VERIFIER_COOKIE,
} from "@/auth/callback";
import { canonicalRedirect } from "@/auth/canonical";
import { appUrl, discordClientId, secureCookies } from "@/auth/config";
import { authorizeUrl, newLoginAttempt } from "@/auth/discord";

/**
 * Starts a Discord login. The header's button is a plain link to this route:
 * no popup, no JavaScript, and nothing prefetches it.
 *
 * It first moves the visitor to the host in `APP_URL`, because the cookies it
 * sets must come back to /auth/callback on that same host. Then it sets the
 * state and the PKCE verifier as cookies and sends the visitor to Discord.
 */
export async function GET(request: NextRequest) {
  // `next build` tries to prerender a GET handler. This stops it there, so a
  // build needs none of the auth variables and no visitor shares an answer.
  await io();

  const app = appUrl();

  const elsewhere = canonicalRedirect(
    request.headers.get("host"),
    request.nextUrl.pathname + request.nextUrl.search,
    app,
  );
  if (elsewhere) return NextResponse.redirect(elsewhere);

  const attempt = newLoginAttempt();
  const response = NextResponse.redirect(
    authorizeUrl({
      clientId: discordClientId(),
      redirectUri: new URL("/auth/callback", app).href,
      ...attempt,
    }),
  );

  const cookie = {
    httpOnly: true,
    // Lax, so the cookies come back when Discord returns the visitor here.
    sameSite: "lax",
    secure: secureCookies(),
    path: LOGIN_COOKIE_PATH,
    maxAge: LOGIN_COOKIE_SECONDS,
  } as const;
  response.cookies.set(STATE_COOKIE, attempt.state, cookie);
  response.cookies.set(VERIFIER_COOKIE, attempt.verifier, cookie);
  return response;
}
