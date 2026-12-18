import { linkMember } from "@/app/admin/actions";
import { idLabel, LINK, UNLINKED } from "@/app/admin/content";
import { Button, Choice, Field, Frame } from "@/components/pnk";
import type { User } from "@/db/schema";

type UnlinkedUser = Pick<User, "discordId" | "discordName" | "rsiHandle" | "lastLoginAt">;

/** A moment as "2026-12-14 21:07 UTC": to the minute, and the same for every admin. */
function utcMinute(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const LINE = "font-mono text-[13px] leading-[1.4] text-(--eu-muted)";

/** Main or Affiliate, as the membership choice posts them. */
export const MEMBERSHIP_OPTIONS = [
  { value: "MAIN", label: LINK.main },
  { value: "AFFILIATE", label: LINK.affiliate },
];

/** Why one row's link was not accepted, and the handle that was typed into it. */
export interface LinkError {
  /** Whose row it is. */
  discordId: string;
  handle: string;
  /** The word or two that names the error, as in "Already linked". */
  label: string;
  message: string;
}

/**
 * The Discord accounts waiting for an admin to link them, in the order given.
 * Each row is a form of its own: the RSI handle, Main or Affiliate, and Link.
 * It posts to a Server Action and needs no JavaScript.
 *
 * From lg up a row is one line: who it is, the handle, the choice, the
 * button. Below that it stacks, and each control takes the full width.
 *
 * A row an admin added by ID has no name and no login yet. Its ID stands in
 * for the name, so the ID line is left out and the ID shows once.
 *
 * A row that was a member before starts with the handle it kept. A row whose
 * link was not accepted starts with what was typed, and says what is wrong
 * under the field.
 */
export function UnlinkedFrame({
  users,
  error,
}: {
  users: readonly UnlinkedUser[];
  error?: LinkError;
}) {
  return (
    <Frame title={UNLINKED.title(users.length)}>
      {users.length === 0 ? (
        <p className="font-mono text-[13px] leading-[1.4] text-(--eu-ink)">{UNLINKED.empty}</p>
      ) : (
        <ul>
          {users.map((user) => {
            const failed = error?.discordId === user.discordId ? error : undefined;
            return (
              <li
                key={user.discordId}
                className="border-t border-(--eu-border-soft) py-3 first:border-t-0 first:pt-0 last:pb-0"
              >
                <form
                  action={linkMember}
                  className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto_auto] lg:items-start lg:gap-3.5"
                >
                  <input type="hidden" name="discordId" value={user.discordId} />
                  <div className="flex min-w-0 flex-col gap-[5px]">
                    <span className="font-telop text-[15px] leading-[1.2] font-bold tracking-[0.08em] text-(--eu-ink) uppercase">
                      {user.discordName ?? idLabel(user.discordId)}
                    </span>
                    {user.discordName === null ? null : (
                      <span className={LINE}>{idLabel(user.discordId)}</span>
                    )}
                    <span className={LINE}>
                      {user.lastLoginAt === null
                        ? UNLINKED.neverLoggedIn
                        : UNLINKED.lastLogin(utcMinute(user.lastLoginAt))}
                    </span>
                  </div>
                  <Field
                    label={LINK.handle}
                    name="handle"
                    id={`handle-${user.discordId}`}
                    defaultValue={failed?.handle ?? user.rsiHandle ?? undefined}
                    placeholder={LINK.handlePlaceholder}
                    error={failed?.message}
                    errorLabel={failed?.label}
                  />
                  <Choice
                    label={LINK.membership}
                    name="membership"
                    options={MEMBERSHIP_OPTIONS}
                    defaultValue="AFFILIATE"
                    block
                  />
                  {/* From lg up the button drops by the height of a label, to line up with the controls. */}
                  <div className="lg:pt-5">
                    <Button type="submit" className="max-lg:w-full">
                      {LINK.submit}
                    </Button>
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </Frame>
  );
}
