import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sealSession, SESSION_COOKIE } from "@/auth/session";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { users, type Membership } from "@/db/schema";
import * as actions from "./actions";

/**
 * The admin actions, run as Next runs them for a posted form. Next's own
 * parts are stood in for: the cookie jar, and `redirect` and `notFound`,
 * which end an action by throwing. The session seal, the admin list and the
 * database are the real ones.
 */

const { jar, Redirected, NotFound } = vi.hoisted(() => ({
  /** The cookies the browser sends with the post. */
  jar: new Map<string, string>(),
  Redirected: class extends Error {
    constructor(readonly url: string) {
      super(`redirect to ${url}`);
    }
  },
  NotFound: class extends Error {},
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirected(url);
  },
  notFound: () => {
    throw new NotFound();
  },
}));

const SECRET = "a-session-secret-of-32-characters!";
const ADMIN = "100000000000000001";
const TESSA = "1187345920441128963";
const MARA = "500000000000000002";

type Action = (form: FormData) => Promise<void>;

/** Posts a form to an action. Answers where it redirected to, or "not-found". */
async function post(action: Action, fields: Record<string, string>): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);

  try {
    await action(form);
  } catch (error) {
    if (error instanceof Redirected) return error.url;
    if (error instanceof NotFound) return "not-found";
    throw error;
  }
  throw new Error("The action neither redirected nor answered not-found.");
}

async function logInAs(discordId: string) {
  jar.set(SESSION_COOKIE, await sealSession(discordId, SECRET));
}

function addUser(row: { id: string; name?: string; handle?: string; membership?: Membership }) {
  getDb()
    .insert(users)
    .values({
      discordId: row.id,
      discordName: row.name,
      rsiHandle: row.handle,
      membership: row.membership ?? "NONE",
      createdAt: new Date("2026-12-01T09:00:00Z"),
    })
    .run();
}

const allRows = () => getDb().select().from(users).all();

/** getDb() keeps its connection here. Dropping it gives each test its own database. */
function forgetDb() {
  delete (globalThis as { __canterburyDb?: unknown }).__canterburyDb;
}

beforeEach(async () => {
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("ADMIN_DISCORD_IDS", ADMIN);
  vi.stubEnv("DATABASE_PATH", ":memory:");
  forgetDb();
  runMigrations();
  jar.clear();

  addUser({ id: TESSA, name: "Tessa Okoro" });
  addUser({ id: MARA, name: "Mara Lindqvist", handle: "Corvid_Halloran", membership: "MAIN" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  forgetDb();
});

describe("every admin action", () => {
  /** A form that would change something, whichever action it is posted to. */
  const FORM = { discordId: TESSA, handle: "Tess_Okoro", membership: "MAIN" };

  const everyAction = Object.entries(actions) as Array<[string, Action]>;

  it.each(everyAction)("%s answers not-found without a session", async (_, action) => {
    const before = allRows();

    expect(await post(action, FORM)).toBe("not-found");
    expect(allRows()).toEqual(before);
  });

  it.each(everyAction)("%s answers not-found to a member who is no admin", async (_, action) => {
    await logInAs(MARA);
    const before = allRows();

    expect(await post(action, FORM)).toBe("not-found");
    expect(allRows()).toEqual(before);
  });

  it.each(everyAction)("%s answers not-found to a cookie nobody sealed", async (_, action) => {
    jar.set(SESSION_COOKIE, "not-a-seal");
    const before = allRows();

    expect(await post(action, FORM)).toBe("not-found");
    expect(allRows()).toEqual(before);
  });
});

describe("linkMember", () => {
  beforeEach(() => logInAs(ADMIN));

  it("links the account and says so on the admin page", async () => {
    const url = await post(actions.linkMember, {
      discordId: TESSA,
      handle: "Tess_Okoro",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?linked=${TESSA}`);
    expect(findByDiscordId(getDb(), TESSA)).toMatchObject({
      rsiHandle: "Tess_Okoro",
      membership: "AFFILIATE",
    });
    expect(findByDiscordId(getDb(), TESSA)?.linkedAt).toBeInstanceOf(Date);
  });

  it("links as a main member when Main is chosen", async () => {
    await post(actions.linkMember, { discordId: TESSA, handle: "Tess_Okoro", membership: "MAIN" });

    expect(findByDiscordId(getDb(), TESSA)?.membership).toBe("MAIN");
  });

  it("sends a blank handle back to that row and links nobody", async () => {
    const url = await post(actions.linkMember, {
      discordId: TESSA,
      handle: "  ",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?error=empty&for=${TESSA}`);
    expect(findByDiscordId(getDb(), TESSA)?.membership).toBe("NONE");
  });

  it("sends a taken handle back to that row, as typed, and links nobody", async () => {
    const url = await post(actions.linkMember, {
      discordId: TESSA,
      handle: " corvid_halloran ",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?error=taken&for=${TESSA}&handle=corvid_halloran`);
    expect(findByDiscordId(getDb(), TESSA)?.membership).toBe("NONE");
  });

  it.each([
    ["an account that has no row", { discordId: "999999999999999999", membership: "MAIN" }],
    ["a membership that is neither Main nor Affiliate", { discordId: TESSA, membership: "NONE" }],
    ["no membership at all", { discordId: TESSA }],
  ])("changes nothing and says nothing for %s", async (_, fields) => {
    const before = allRows();

    const url = await post(actions.linkMember, { handle: "Tess_Okoro", ...fields });

    expect(url).toBe("/admin");
    expect(allRows()).toEqual(before);
  });
});

describe("unlinkMember", () => {
  beforeEach(() => logInAs(ADMIN));

  it("unlinks the member and goes back to the admin page with nothing to say", async () => {
    const url = await post(actions.unlinkMember, { discordId: MARA });

    expect(url).toBe("/admin");
    expect(findByDiscordId(getDb(), MARA)).toMatchObject({
      membership: "NONE",
      rsiHandle: "Corvid_Halloran",
    });
  });

  it("changes nothing for an account that has no row", async () => {
    const before = allRows();

    expect(await post(actions.unlinkMember, { discordId: "999999999999999999" })).toBe("/admin");
    expect(allRows()).toEqual(before);
  });
});

describe("changeMembership", () => {
  beforeEach(() => logInAs(ADMIN));

  it("makes a main member an affiliate, with nothing to say", async () => {
    const url = await post(actions.changeMembership, { discordId: MARA, membership: "AFFILIATE" });

    expect(url).toBe("/admin");
    expect(findByDiscordId(getDb(), MARA)).toMatchObject({
      membership: "AFFILIATE",
      rsiHandle: "Corvid_Halloran",
    });
  });

  it("makes an affiliate a main member", async () => {
    await post(actions.changeMembership, { discordId: MARA, membership: "AFFILIATE" });

    await post(actions.changeMembership, { discordId: MARA, membership: "MAIN" });

    expect(findByDiscordId(getDb(), MARA)?.membership).toBe("MAIN");
  });

  it.each([
    ["an unlinked account", { discordId: TESSA, membership: "MAIN" }],
    ["a membership that is neither Main nor Affiliate", { discordId: MARA, membership: "NONE" }],
    ["no membership at all", { discordId: MARA }],
  ])("changes nothing for %s", async (_, fields) => {
    const before = allRows();

    expect(await post(actions.changeMembership, fields)).toBe("/admin");
    expect(allRows()).toEqual(before);
  });
});

describe("addMember", () => {
  const NEW = "733000111222333444";

  beforeEach(() => logInAs(ADMIN));

  it("adds a member who has not logged in yet and says so on the admin page", async () => {
    const url = await post(actions.addMember, {
      discordId: NEW,
      handle: "Saltmarsh_Ito",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?linked=${NEW}`);
    expect(findByDiscordId(getDb(), NEW)).toMatchObject({
      discordName: null,
      rsiHandle: "Saltmarsh_Ito",
      membership: "AFFILIATE",
    });
  });

  it("links the account that already has that ID, and adds no row", async () => {
    const url = await post(actions.addMember, {
      discordId: TESSA,
      handle: "Tess_Okoro",
      membership: "MAIN",
    });

    expect(url).toBe(`/admin?linked=${TESSA}`);
    expect(allRows()).toHaveLength(2);
    expect(findByDiscordId(getDb(), TESSA)).toMatchObject({
      discordName: "Tessa Okoro",
      membership: "MAIN",
    });
  });

  it("sends a wrong ID back to the add form with both fields as typed", async () => {
    const url = await post(actions.addMember, {
      discordId: "12ab",
      handle: "Saltmarsh_Ito",
      membership: "AFFILIATE",
    });

    expect(url).toBe("/admin?error=bad-id&for=add&id=12ab&handle=Saltmarsh_Ito");
    expect(allRows()).toHaveLength(2);
  });

  it("sends a blank handle back to the add form with the ID as typed", async () => {
    const url = await post(actions.addMember, {
      discordId: NEW,
      handle: "",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?error=empty&for=add&id=${NEW}`);
    expect(allRows()).toHaveLength(2);
  });

  it("sends a taken handle back to the add form with both fields as typed", async () => {
    const url = await post(actions.addMember, {
      discordId: NEW,
      handle: "corvid_halloran",
      membership: "AFFILIATE",
    });

    expect(url).toBe(`/admin?error=taken&for=add&id=${NEW}&handle=corvid_halloran`);
    expect(allRows()).toHaveLength(2);
  });

  it("changes nothing and says nothing without a membership", async () => {
    const url = await post(actions.addMember, { discordId: NEW, handle: "Saltmarsh_Ito" });

    expect(url).toBe("/admin");
    expect(allRows()).toHaveLength(2);
  });
});
