import { notFound } from "next/navigation";
import { ADMIN, MESSAGES } from "@/app/admin/content";
import { ANNOUNCE, ANNOUNCE_URL } from "@/app/admin/crew-night/content";
import { ADD_FORM, readNotice, resolveNotice, type ResolvedNotice } from "@/app/admin/notice";
import { getViewer } from "@/auth/current";
import { Button, FormMessage } from "@/components/pnk";
import { listMembers, listUnlinked } from "@/core/users";
import { getDb } from "@/db";
import { AddById, type AddError } from "./add-by-id";
import { MembersFrame } from "./members-frame";
import { UnlinkedFrame, type LinkError } from "./unlinked-frame";

/** How many unlinked accounts the page shows: the most recent logins. */
const UNLINKED_LIMIT = 25;

type Unlinked = Parameters<typeof UnlinkedFrame>[0]["users"];
type Members = Parameters<typeof MembersFrame>[0]["members"];

/** The label and the sentence for a form that was not accepted. */
function errorCopy(notice: Extract<ResolvedNotice, { kind: "error" }>) {
  switch (notice.error) {
    case "taken":
      return {
        label: MESSAGES.taken.label,
        message: MESSAGES.taken.text(notice.handle, notice.holder),
      };
    case "empty":
      return { label: MESSAGES.empty.label, message: MESSAGES.empty.text };
    case "bad-id":
      return { label: MESSAGES.badId.label, message: MESSAGES.badId.text };
  }
}

/** The error for one unlinked row's form, when the notice is one. */
function linkError(notice: ResolvedNotice | undefined): LinkError | undefined {
  if (notice?.kind !== "error" || notice.target === ADD_FORM) return undefined;
  return { discordId: notice.target, handle: notice.handle, ...errorCopy(notice) };
}

/** The error for the add form, when the notice is one. */
function addError(notice: ResolvedNotice | undefined): AddError | undefined {
  if (notice?.kind !== "error" || notice.target !== ADD_FORM) return undefined;
  return {
    field: notice.error === "bad-id" ? "id" : "handle",
    id: notice.id,
    handle: notice.handle,
    ...errorCopy(notice),
  };
}

/**
 * The admin page: its title, the ways to the RSI roster and to the announce
 * form, the two lists with their actions, and the form that adds someone by
 * Discord ID.
 *
 * `notice` is what the last posted form left to say. A link that went through
 * is confirmed above the lists. A form that was not accepted says why under
 * the field it is about.
 *
 * The site name in the header is the page's one `<h1>`, so the title is an
 * `<h2>`, as the frames' titles are.
 *
 * One column, as wide as the front page. From 1920px up, where one column
 * would be too tall for an ultrawide screen, there are two: the unlinked list
 * with the add form under it, and the members beside them.
 */
export function AdminScreenView({
  unlinked,
  members,
  notice,
}: {
  unlinked: Unlinked;
  members: Members;
  notice?: ResolvedNotice;
}) {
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
          <div className="flex flex-wrap items-center gap-x-5">
            <Button variant="link" href={ADMIN.rosterUrl}>
              {ADMIN.roster}
            </Button>
            <Button variant="link" href={ANNOUNCE_URL}>
              {ANNOUNCE.link}
            </Button>
          </div>
        </div>
        {notice?.kind === "linked" ? (
          <FormMessage tone="ok" label={MESSAGES.linked.label}>
            {MESSAGES.linked.text(notice.name, notice.handle, notice.membership)}
          </FormMessage>
        ) : null}
        {/*
         * In the markup the members come before the add form, which is the
         * order of the one column. From 1920px up the members take the second
         * column, and the first row is only as tall as the unlinked list, so
         * the add form sits right under it.
         */}
        <div className="grid grid-cols-1 items-start gap-3.5 min-[1920px]:grid-cols-2 min-[1920px]:grid-rows-[auto_1fr]">
          <div className="min-w-0 min-[1920px]:col-start-1 min-[1920px]:row-start-1">
            <UnlinkedFrame users={unlinked} error={linkError(notice)} />
          </div>
          <div className="min-w-0 min-[1920px]:col-start-2 min-[1920px]:row-span-2 min-[1920px]:row-start-1">
            <MembersFrame members={members} />
          </div>
          <div className="min-w-0 min-[1920px]:col-start-1 min-[1920px]:row-start-2">
            <AddById error={addError(notice)} />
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
 *
 * `searchParams` is the page's query string, where the last admin action left
 * its notice. It is read after the admin check, and its names are looked up in
 * the database, so the message is true at the time the page is drawn.
 */
export async function AdminScreen({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getViewer();
  if (!viewer?.admin) notFound();

  const db = getDb();
  return (
    <AdminScreenView
      unlinked={listUnlinked(db, UNLINKED_LIMIT)}
      members={listMembers(db)}
      notice={resolveNotice(db, readNotice(await searchParams))}
    />
  );
}
