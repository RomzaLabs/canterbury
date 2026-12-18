import { idLabel, UNLINKED } from "@/app/admin/content";
import { Frame } from "@/components/pnk";
import type { User } from "@/db/schema";

type UnlinkedUser = Pick<User, "discordId" | "discordName" | "lastLoginAt">;

/** A moment as "2026-12-14 21:07 UTC": to the minute, and the same for every admin. */
function utcMinute(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

const LINE = "font-mono text-[13px] leading-[1.4] text-(--eu-muted)";

/**
 * The Discord accounts waiting for an admin to link them, in the order given.
 *
 * A row an admin added by ID has no name and no login yet. Its ID stands in
 * for the name, so the ID line is left out and the ID shows once.
 */
export function UnlinkedFrame({ users }: { users: readonly UnlinkedUser[] }) {
  return (
    <Frame title={UNLINKED.title(users.length)}>
      {users.length === 0 ? (
        <p className="font-mono text-[13px] leading-[1.4] text-(--eu-ink)">{UNLINKED.empty}</p>
      ) : (
        <ul>
          {users.map((user) => (
            <li
              key={user.discordId}
              className="flex min-w-0 flex-col gap-[5px] border-t border-(--eu-border-soft) py-3 first:border-t-0 first:pt-0 last:pb-0"
            >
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
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}
