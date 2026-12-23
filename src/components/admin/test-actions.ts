/**
 * Stand-ins for Server Actions, for tests that render to static markup. For
 * tests only.
 *
 * Next compiles a Server Action into a reference that React renders as the
 * form's address. Vitest does not, so a real action would render as an
 * address that says nothing. A stand-in carries the same marker a compiled
 * action does and renders its own name: `<form action="linkMember">`. A test
 * can then tell which form posts where.
 */

/** A stand-in for the action with this name. */
export function namedAction(name: string) {
  return Object.assign(async () => {}, {
    $$FORM_ACTION: () => ({ name: null, action: name, method: "POST", data: null }),
  });
}

/** What `vi.mock("@/app/admin/actions")` answers with. */
export const TEST_ACTIONS = {
  linkMember: namedAction("linkMember"),
  unlinkMember: namedAction("unlinkMember"),
  changeMembership: namedAction("changeMembership"),
  addMember: namedAction("addMember"),
};
