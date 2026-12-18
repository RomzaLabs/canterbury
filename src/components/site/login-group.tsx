import { LOGIN } from "@/app/content";
import { getViewer } from "@/auth/current";
import type { Viewer } from "@/auth/viewer";
import { EvaStatusPlate } from "@/components/evangelion/sync/status-plate";
import { Button } from "@/components/pnk";

/**
 * The login group's place in the header. From lg up it sits between the name
 * and the ship. Below that it is a full-width row under the name. It is at
 * least as tall as a Button in every state, so the header never changes
 * height.
 */
export const LOGIN_SLOT =
  "order-last flex min-h-11 min-w-0 basis-full items-center gap-3.5 lg:order-none lg:shrink-0 lg:basis-auto lg:gap-5";

/**
 * Who is logged in, and the way in or out.
 *
 * Every control is plain HTML: a link to /auth/login that nothing prefetches,
 * a form that posts to /auth/logout and, for an admin, a link to /admin. None
 * needs JavaScript.
 */
export function LoginGroupView({ viewer }: { viewer: Viewer | undefined }) {
  if (viewer === undefined) {
    return (
      <div className={LOGIN_SLOT}>
        <Button variant="primary" href="/auth/login">
          {LOGIN.logIn}
        </Button>
      </div>
    );
  }

  return (
    <div className={LOGIN_SLOT}>
      {/* A Discord name can be 32 characters: it gives way before the plate does. */}
      <span className="font-telop min-w-0 truncate text-[15px] leading-none font-bold tracking-[0.08em] text-(--eu-ink) uppercase">
        {viewer.name}
      </span>
      <EvaStatusPlate
        tone={viewer.member ? "ok" : "neutral"}
        label={viewer.member ? LOGIN.member : LOGIN.notMember}
        live={false}
        className="shrink-0 uppercase"
      />
      {/*
       * Below lg the Admin link and Log out sit together on the right, so
       * whichever comes first takes the auto margin. From lg up the link is
       * the group's first item. It is the first control in the markup either
       * way, so the keyboard reaches the two in the order shown.
       */}
      {viewer.admin ? (
        <Button variant="link" href="/admin" className="ml-auto shrink-0 lg:order-first lg:ml-0">
          {LOGIN.admin}
        </Button>
      ) : null}
      <form
        method="post"
        action="/auth/logout"
        className={viewer.admin ? "shrink-0" : "ml-auto shrink-0 lg:ml-0"}
      >
        <Button type="submit">{LOGIN.logOut}</Button>
      </form>
    </div>
  );
}

/**
 * The login group for the person behind this request. It reads the session,
 * so it must sit inside `<Suspense>`, with `LoginGroupFallback` in its place
 * until it arrives.
 */
export async function LoginGroup() {
  return <LoginGroupView viewer={await getViewer()} />;
}

/**
 * Holds the login group's place while the session is read: the same box, with
 * nothing in it. An empty box cannot flash the wrong state, and the header
 * does not move when the real one arrives.
 */
export function LoginGroupFallback() {
  return <div className={LOGIN_SLOT} />;
}
