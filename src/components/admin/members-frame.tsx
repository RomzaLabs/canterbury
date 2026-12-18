import { citizenUrl, idLabel, MEMBERS } from "@/app/admin/content";
import { Frame, Table, type TableColumn } from "@/components/pnk";
import type { User } from "@/db/schema";

type Member = Pick<User, "discordId" | "discordName" | "rsiHandle" | "membership">;

/** The handle names the row, so it comes first and leads when the rows stack. */
const COLUMNS: TableColumn[] = [
  { key: "handle", label: MEMBERS.handle, mono: true },
  { key: "name", label: MEMBERS.name },
  { key: "membership", label: MEMBERS.membership },
];

/**
 * A handle, linking to that citizen's page on RSI. It is a plain link, not the
 * kit's link Button: that one is uppercase, and a handle keeps its letter
 * case. Below lg, where the rows stack, it is 44px tall for a thumb.
 */
function HandleLink({ handle }: { handle: string }) {
  return (
    <a
      href={citizenUrl(handle)}
      className="text-(--eu-accent) underline hover:text-(--eu-ink) max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
    >
      {handle}
    </a>
  );
}

/**
 * Everyone an admin has linked, in the order given. One table: from lg up it
 * is a table, and below that each row stacks.
 */
export function MembersFrame({ members }: { members: readonly Member[] }) {
  return (
    <Frame title={MEMBERS.title(members.length)}>
      {members.length === 0 ? (
        <p className="font-mono text-[13px] leading-[1.4] text-(--eu-ink)">{MEMBERS.empty}</p>
      ) : (
        <>
          <Table
            stack
            columns={COLUMNS}
            rows={members.map((member) => ({
              // Only a member has a row here, and linking always sets the handle.
              handle: <HandleLink handle={member.rsiHandle ?? ""} />,
              // A member an admin added by ID has no name until their first login.
              name: member.discordName ?? idLabel(member.discordId),
              membership: member.membership === "MAIN" ? MEMBERS.main : MEMBERS.affiliate,
            }))}
          />
          <p className="border-t border-(--eu-border-soft) px-3 py-2.5 font-mono text-[13px] leading-[1.4] text-(--eu-muted)">
            {MEMBERS.note}
          </p>
        </>
      )}
    </Frame>
  );
}
