import { changeMembership, unlinkMember } from "@/app/admin/actions";
import { citizenUrl, idLabel, MEMBERS } from "@/app/admin/content";
import { Button, Frame, Table, type TableColumn } from "@/components/pnk";
import type { User } from "@/db/schema";

type Member = Pick<User, "discordId" | "discordName" | "rsiHandle" | "membership">;

/** The handle names the row, so it comes first and leads when the rows stack. */
const COLUMNS: TableColumn[] = [
  { key: "handle", label: MEMBERS.handle, mono: true },
  { key: "name", label: MEMBERS.name },
  { key: "membership", label: MEMBERS.membership },
  { key: "actions", label: MEMBERS.actions, align: "right" },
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
 * What an admin can do to one member: switch them between main and affiliate,
 * and unlink them. Both can be undone, so both are quiet links. Each is a form
 * of its own that posts to a Server Action and needs no JavaScript.
 *
 * From lg up they sit at the right end of the row. Below that, where the row
 * stacks, they start at the left like every other line.
 */
function MemberActions({ member }: { member: Member }) {
  const main = member.membership === "MAIN";
  return (
    <div className="flex flex-wrap gap-x-8 lg:justify-end">
      <form action={changeMembership}>
        <input type="hidden" name="discordId" value={member.discordId} />
        <input type="hidden" name="membership" value={main ? "AFFILIATE" : "MAIN"} />
        <Button variant="link" type="submit">
          {main ? MEMBERS.makeAffiliate : MEMBERS.makeMain}
        </Button>
      </form>
      <form action={unlinkMember}>
        <input type="hidden" name="discordId" value={member.discordId} />
        <Button variant="link" type="submit">
          {MEMBERS.unlink}
        </Button>
      </form>
    </div>
  );
}

/**
 * Everyone an admin has linked, in the order given, each with their actions.
 * One table: from lg up it is a table, and below that each row stacks.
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
              actions: <MemberActions member={member} />,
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
