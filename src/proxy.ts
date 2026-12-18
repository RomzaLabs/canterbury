import { NextResponse, type NextRequest } from "next/server";
import { isAdminSession } from "@/auth/admin-gate";
import { adminIds, sessionSecret } from "@/auth/config";
import { SESSION_COOKIE } from "@/auth/session";

/**
 * An address no page can have: Next never routes to a folder whose name starts
 * with an underscore. Rewriting a request here answers it with the not-found
 * page and status 404, as any unknown address is.
 */
const NO_PAGE = "/_no-page";

/**
 * Hides `/admin` from everyone but an admin, logged in or not.
 *
 * The page checks again and calls `notFound()`, but by then the prerendered
 * shell is on its way with status 200, which tells a visitor that the address
 * exists. This runs before anything is sent, so the status is a real 404. It
 * reads the session cookie and `ADMIN_DISCORD_IDS`, never the database.
 */
export async function proxy(request: NextRequest) {
  const seal = request.cookies.get(SESSION_COOKIE)?.value;
  if (await isAdminSession(seal, sessionSecret, adminIds)) return NextResponse.next();

  return NextResponse.rewrite(new URL(NO_PAGE, request.url));
}

export const config = { matcher: "/admin/:path*" };
