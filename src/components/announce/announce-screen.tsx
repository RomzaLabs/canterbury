import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ANNOUNCE } from "@/app/admin/crew-night/content";
import { getViewer } from "@/auth/current";
import { Frame } from "@/components/pnk";
import { currentNight, lastNight } from "@/core/crew-nights";
import { getDb, type Db } from "@/db";
import { AnnounceForm } from "./announce-form";
import { CancelNight } from "./cancel-night";

/** What the announce screen needs to know about the nights so far. */
export interface AnnounceState {
  /** A night is current, so the next one cannot be announced yet. */
  current: boolean;
  /**
   * The start of the last night, as an ISO instant in UTC. The form takes its
   * time from it. Undefined when no night has ever been announced.
   */
  lastStartsAt?: string;
}

/** What the screen shows at `now`. */
export function readAnnounce(db: Db, now: Date): AnnounceState {
  return {
    current: currentNight(db, now) !== undefined,
    lastStartsAt: lastNight(db)?.startsAt.toISOString(),
  };
}

/** One line of mono text in the frame. */
const LINE = "font-mono text-[13px] leading-[1.4] text-(--eu-ink)";

/**
 * The announce page: its title, what announcing does, and one Frame with the
 * form. Under the form a line says a night cannot be changed afterwards.
 *
 * While a night is current the frame holds no form. It says so, and offers
 * to cancel that night.
 *
 * The form is drawn by the browser, which knows the admin's time zone. With
 * JavaScript off there is none, and a line in its place says why.
 *
 * The site name in the header is the page's one `<h1>`, so the title is an
 * `<h2>`, as the frame's title is.
 */
export function AnnounceScreenView({ current, lastStartsAt }: AnnounceState) {
  return (
    <main className="flex flex-1 justify-center p-3.5 lg:p-8">
      <div className="flex w-full max-w-[1136px] flex-col gap-3.5">
        <div className="min-w-0">
          <h2 className="font-display text-[32px] leading-none tracking-[0.06em] text-(--eu-ink) uppercase">
            {ANNOUNCE.title}
          </h2>
          <p className="mt-2 max-w-[70ch] font-serif text-[15px] leading-[1.65] text-(--eu-ink)">
            {ANNOUNCE.intro}
          </p>
        </div>
        <Frame title={ANNOUNCE.frameTitle} className="min-w-0">
          {current ? (
            <CancelNight />
          ) : (
            <div className="flex flex-col gap-3.5">
              <noscript>
                <p className={LINE}>{ANNOUNCE.noScript}</p>
              </noscript>
              <AnnounceForm lastStartsAt={lastStartsAt} />
              <p className="border-t border-(--eu-border-soft) pt-2.5 font-mono text-[13px] leading-[1.4] text-(--eu-muted)">
                {ANNOUNCE.note}
              </p>
            </div>
          )}
        </Frame>
      </div>
    </main>
  );
}

/**
 * The announce screen for the person behind this request, or the not-found
 * page for anyone who is not an admin. It reads the session and the database,
 * so it must sit inside `<Suspense>`.
 *
 * The proxy has already turned everyone else away with a real 404. This checks
 * again, so the page never depends on the proxy alone.
 *
 * `io()` keeps the clock and the database read out of every prerender.
 */
export async function AnnounceScreen() {
  const viewer = await getViewer();
  if (!viewer?.admin) notFound();

  await io();
  return <AnnounceScreenView {...readAnnounce(getDb(), new Date())} />;
}
