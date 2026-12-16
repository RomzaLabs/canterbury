import { LOGIN } from "@/app/content";
import { getViewer } from "@/auth/current";
import type { Viewer } from "@/auth/viewer";

/** What a page receives for one query parameter. */
type QueryValue = string | string[] | undefined;

function messageFor(viewer: Viewer | undefined, login: QueryValue): string | undefined {
  // Who is logged in comes first: "nothing was saved, try again" is wrong for
  // someone with a session, whatever the address says.
  if (viewer !== undefined) return viewer.member ? undefined : LOGIN.notMemberBanner;
  // /auth/callback sends a login that was cancelled or failed to /?login=failed.
  return login === "failed" ? LOGIN.failedBanner : undefined;
}

/**
 * One row under the header, on the front page only, for the two things a
 * visitor has to be told: that logging in did not make them a member, or that
 * the login did not go through. Nothing at all otherwise.
 */
export function LoginBannerView({
  viewer,
  login,
}: {
  viewer: Viewer | undefined;
  login: QueryValue;
}) {
  const message = messageFor(viewer, login);
  if (message === undefined) return null;

  return (
    <div
      role="status"
      className="border-b-[1.5px] border-(--eu-border-soft) px-3.5 py-2.5 font-mono text-[13px] leading-[1.3] text-(--eu-ink) lg:px-8"
    >
      {message}
    </div>
  );
}

/**
 * The banner for this request. It reads the session and the query string, so
 * it must sit inside `<Suspense>`. Its fallback is nothing: most visitors get
 * no banner, and an empty row would only push the page down and back.
 */
export async function LoginBanner({
  searchParams,
}: {
  searchParams: Promise<Record<string, QueryValue>>;
}) {
  const [viewer, { login }] = await Promise.all([getViewer(), searchParams]);
  return <LoginBannerView viewer={viewer} login={login} />;
}
