import { notFound } from "next/navigation";
import { ADMIN } from "@/app/admin/content";
import { getViewer } from "@/auth/current";
import { Button } from "@/components/pnk";
import { listMembers, listUnlinked } from "@/core/users";
import { getDb } from "@/db";
import { MembersFrame } from "./members-frame";
import { UnlinkedFrame } from "./unlinked-frame";

/** How many unlinked accounts the page shows: the most recent logins. */
const UNLINKED_LIMIT = 25;

type Unlinked = Parameters<typeof UnlinkedFrame>[0]["users"];
type Members = Parameters<typeof MembersFrame>[0]["members"];

/**
 * The admin page: its title, the way to the RSI roster, and the two lists.
 * Read-only: nothing here changes data.
 *
 * The site name in the header is the page's one `<h1>`, so the title is an
 * `<h2>`, as the frames' titles are.
 *
 * One column, as wide as the front page. From 1920px up, where one column
 * would be too tall for an ultrawide screen, the two frames sit side by side.
 */
export function AdminScreenView({ unlinked, members }: { unlinked: Unlinked; members: Members }) {
  return (
    <main className="flex flex-1 justify-center p-3.5 lg:p-8">
      <div className="flex w-full max-w-[1136px] flex-col gap-3.5 min-[1920px]:max-w-[1840px]">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-[5px]">
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className="font-display text-[32px] leading-none tracking-[0.06em] text-(--eu-ink) uppercase">
              {ADMIN.title}
            </h2>
            <p className="mt-2 max-w-[70ch] font-serif text-[15px] leading-[1.65] text-(--eu-ink)">
              {ADMIN.intro}
            </p>
          </div>
          <Button variant="link" href={ADMIN.rosterUrl}>
            {ADMIN.roster}
          </Button>
        </div>
        <div className="grid grid-cols-1 items-start gap-3.5 min-[1920px]:grid-cols-2">
          <div className="min-w-0">
            <UnlinkedFrame users={unlinked} />
          </div>
          <div className="min-w-0">
            <MembersFrame members={members} />
          </div>
        </div>
      </div>
    </main>
  );
}

/**
 * The admin screen for the person behind this request, or the not-found page
 * for anyone who is not an admin. It reads the session and the database, so it
 * must sit inside `<Suspense>`.
 *
 * The proxy has already turned everyone else away with a real 404. This checks
 * again, so the lists never depend on the proxy alone.
 */
export async function AdminScreen() {
  const viewer = await getViewer();
  if (!viewer?.admin) notFound();

  const db = getDb();
  return <AdminScreenView unlinked={listUnlinked(db, UNLINKED_LIMIT)} members={listMembers(db)} />;
}
