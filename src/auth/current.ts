import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "@/db";
import { adminIds, sessionSecret } from "./config";
import { SESSION_COOKIE } from "./session";
import { findViewer, type Viewer } from "./viewer";

/**
 * The logged-in person behind this request, or undefined.
 *
 * It reads a cookie, so a component that calls it must sit inside
 * `<Suspense>`; the build fails otherwise. `cache()` shares one read between
 * every component of a request. It is not kept between requests, so linking or
 * unlinking someone shows on their next page load.
 *
 * `io()` keeps what follows out of every prerender, the one for a prefetch
 * included. Opening the seal reads the clock and the lookup reads the
 * database, and Next rejects both in a prerender even after `cookies()`.
 */
export const getViewer = cache(async (): Promise<Viewer | undefined> => {
  const seal = (await cookies()).get(SESSION_COOKIE)?.value;
  await io();
  return findViewer(seal, sessionSecret, getDb, adminIds);
});
