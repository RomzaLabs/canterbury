/**
 * Three hosts serve the site, and a cookie belongs to one. A login that
 * starts on `www.purnkleen.com` would set its state cookie there and return
 * from Discord to `purnkleen.com` without it. So /auth/login first moves the
 * visitor to the host in `APP_URL`.
 */

/**
 * Where to send a request that arrived on another host: the same path and
 * query on `appUrl`. Undefined when it is already on the right one.
 *
 * `host` is the request's `Host` header. `request.url` will not do: in the
 * standalone server it can show the address the server listens on.
 */
export function canonicalRedirect(
  host: string | null,
  pathAndQuery: string,
  appUrl: URL,
): URL | undefined {
  // No header means nothing to compare, and redirecting could never settle.
  if (host === null) return undefined;
  if (host.toLowerCase() === appUrl.host) return undefined;

  // Joined as text, so a path that starts with `//` stays a path.
  return new URL(appUrl.origin + pathAndQuery);
}
