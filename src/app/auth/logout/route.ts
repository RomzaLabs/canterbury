import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/auth/session";

/**
 * Logs out: expires the session cookie and sends the browser to the front
 * page. The header posts a plain HTML form here, so it works with JavaScript
 * off, and a page left open across a deploy still finds the same address.
 */
export async function POST() {
  // 303, not redirect()'s 307: a 307 makes the browser POST again to `/`.
  const response = new NextResponse(null, { status: 303, headers: { Location: "/" } });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
