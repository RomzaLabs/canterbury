import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sealSession, SESSION_COOKIE } from "@/auth/session";
import { announceNight } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { crewNights, users, type Membership } from "@/db/schema";
import { announce } from "./actions";

/**
 * The announce action, run as Next runs it for a posted form. Next's own
 * parts are stood in for: the cookie jar, and `redirect` and `notFound`,
 * which end an action by throwing. The session seal, the admin list, the
 * database and the rules in `@/core` are the real ones.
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
const ROMMEL = "100000000000000001";
const KELL = "300000000000000003";
const MARA = "500000000000000002";

/** Sunday 20 December 2026, 10:00 in Los Angeles. */
const NOW = new Date("2026-12-20T18:00:00Z");
/** Saturday 26 December 2026, 19:00 in Los Angeles. */
const SATURDAY = "2026-12-27T03:00:00.000Z";

const HOUR = 60 * 60 * 1000;

/**
 * Posts a form to the action. Answers where it redirected to, "not-found", or
 * what the action returned: why it refused.
 */
async function post(fields: Record<string, string>): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);

  try {
    return `refused: ${await announce(form)}`;
  } catch (error) {
    if (error instanceof Redirected) return `redirect: ${error.url}`;
    if (error instanceof NotFound) return "not-found";
    throw error;
  }
}

async function logInAs(discordId: string) {
  jar.set(SESSION_COOKIE, await sealSession(discordId, SECRET));
}

function addUser(row: { id: string; name: string; handle?: string; membership?: Membership }) {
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

const nights = () => getDb().select().from(crewNights).all();

const rowId = (discordId: string) => findByDiscordId(getDb(), discordId)?.id;

/** getDb() keeps its connection here. Dropping it gives each test its own database. */
function forgetDb() {
  delete (globalThis as { __canterburyDb?: unknown }).__canterburyDb;
}

beforeEach(() => {
  // Only the clock is held still. Timers run, as the session seal needs.
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("ADMIN_DISCORD_IDS", `${ROMMEL},${KELL}`);
  vi.stubEnv("DATABASE_PATH", ":memory:");
  forgetDb();
  runMigrations();
  jar.clear();

  // An admin is not always a member: Rommel has never been linked.
  addUser({ id: ROMMEL, name: "Rommel" });
  addUser({ id: KELL, name: "Kell Ashgrove", handle: "Ashgrove_Kell", membership: "MAIN" });
  addUser({ id: MARA, name: "Mara Lindqvist", handle: "Corvid_Halloran", membership: "MAIN" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  forgetDb();
});

describe("announce", () => {
  describe("posted by an admin", () => {
    beforeEach(() => logInAs(ROMMEL));

    it("announces the night at the posted instant and goes to the front page", async () => {
      expect(await post({ startsAt: SATURDAY })).toBe("redirect: /");

      expect(nights()).toHaveLength(1);
      expect(nights()[0].startsAt).toEqual(new Date(SATURDAY));
      expect(nights()[0].announcedAt).toEqual(NOW);
    });

    it("makes the admin who posted it the host", async () => {
      await post({ startsAt: SATURDAY });
      expect(nights()[0].hostUserId).toBe(rowId(ROMMEL));
    });

    it("makes another admin the host of their own night", async () => {
      await logInAs(KELL);

      await post({ startsAt: SATURDAY });
      expect(nights()[0].hostUserId).toBe(rowId(KELL));
    });

    it("takes no host from the form", async () => {
      await post({ startsAt: SATURDAY, hostUserId: String(rowId(MARA)) });
      expect(nights()[0].hostUserId).toBe(rowId(ROMMEL));
    });

    it("refuses a second night while one is current, and goes back to the page", async () => {
      await post({ startsAt: SATURDAY });

      expect(await post({ startsAt: "2027-01-03T03:00:00.000Z" })).toBe(
        "redirect: /admin/crew-night",
      );
      expect(nights()).toHaveLength(1);
    });

    it("refuses while a night that has started is still current", async () => {
      const started = new Date(NOW.getTime() - 3 * HOUR);
      announceNight(
        getDb(),
        { startsAt: started, hostUserId: rowId(KELL) ?? 0 },
        new Date(NOW.getTime() - 24 * HOUR),
      );

      expect(await post({ startsAt: SATURDAY })).toBe("redirect: /admin/crew-night");
      expect(nights()).toHaveLength(1);
    });

    it("refuses a start that has passed", async () => {
      // Today can be picked, so a time earlier today reaches the action.
      expect(await post({ startsAt: "2026-12-20T17:00:00.000Z" })).toBe("refused: past");
      expect(nights()).toEqual([]);
    });

    it.each([
      ["an empty start", { startsAt: "" }],
      ["no start at all", {}],
      ["a start that is not an instant", { startsAt: "Saturday at seven" }],
    ])("refuses %s as a time it cannot read", async (_, fields) => {
      expect(await post(fields)).toBe("refused: time");
      expect(nights()).toEqual([]);
    });
  });

  describe("posted by anyone else", () => {
    it("answers not-found without a session", async () => {
      expect(await post({ startsAt: SATURDAY })).toBe("not-found");
      expect(nights()).toEqual([]);
    });

    it("answers not-found to a member who is no admin", async () => {
      await logInAs(MARA);

      expect(await post({ startsAt: SATURDAY })).toBe("not-found");
      expect(nights()).toEqual([]);
    });

    it("answers not-found to a cookie nobody sealed", async () => {
      jar.set(SESSION_COOKIE, "not-a-seal");

      expect(await post({ startsAt: SATURDAY })).toBe("not-found");
      expect(nights()).toEqual([]);
    });

    it("answers not-found to an admin whose account has no row", async () => {
      // A session outlives its row only if the row is removed by hand.
      getDb().delete(users).run();
      await logInAs(ROMMEL);

      expect(await post({ startsAt: SATURDAY })).toBe("not-found");
      expect(nights()).toEqual([]);
    });

    it("does not say whether the start could be read", async () => {
      expect(await post({ startsAt: "" })).toBe("not-found");
    });
  });
});
