import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sealSession, SESSION_COOKIE } from "@/auth/session";
import { listIn } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { crewNightRsvps, crewNights, users, type Membership } from "@/db/schema";
import { cantMakeIt, imIn } from "./actions";

/**
 * The two RSVP actions, run as Next runs them for a posted form. Next's own
 * parts are stood in for: the cookie jar, and `redirect`, which ends an action
 * by throwing. The session seal, the database and the rules in `@/core` are
 * the real ones.
 */

const { jar, Redirected } = vi.hoisted(() => ({
  /** The cookies the browser sends with the post. */
  jar: new Map<string, string>(),
  Redirected: class extends Error {
    constructor(readonly url: string) {
      super(`redirect to ${url}`);
    }
  },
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
}));

const SECRET = "a-session-secret-of-32-characters!";
const ROMMEL = "100000000000000001";
const MARA = "500000000000000002";
const KELL = "500000000000000001";
const TESSA = "600000000000000001";

const HOUR = 60 * 60 * 1000;

/** Sunday 20 December 2026, 10:00 in Los Angeles. */
const NOW = new Date("2026-12-20T18:00:00Z");
/** Saturday 26 December 2026, 19:00 in Los Angeles: when the current night starts. */
const SATURDAY = new Date("2026-12-27T03:00:00Z");

/** The current night's row ID, and the ID of the night a week before it. */
let nightId: number;
let lastWeekId: number;

/**
 * Posts a form to an action. Answers where the action redirected to, or
 * "returned" when it ended without a redirect.
 */
async function post(
  action: (form: FormData) => Promise<void>,
  fields: Record<string, string>,
): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);

  try {
    await action(form);
    return "returned";
  } catch (error) {
    if (error instanceof Redirected) return `redirect: ${error.url}`;
    throw error;
  }
}

/** The form the panel posts for the current night. */
const forTonight = () => ({ nightId: String(nightId) });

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

const rowId = (discordId: string) => findByDiscordId(getDb(), discordId)?.id ?? 0;

function addNight(startsAt: Date): number {
  return getDb()
    .insert(crewNights)
    .values({
      startsAt,
      hostUserId: rowId(ROMMEL),
      announcedAt: new Date(startsAt.getTime() - 144 * HOUR),
    })
    .returning()
    .get().id;
}

/** Every answer in the table, for any night. */
const answers = () => getDb().select().from(crewNightRsvps).all();

/** The handles the panel lists for the current night. */
const listed = () => listIn(getDb(), nightId).map((member) => member.rsiHandle);

/** getDb() keeps its connection here. Dropping it gives each test its own database. */
function forgetDb() {
  delete (globalThis as { __canterburyDb?: unknown }).__canterburyDb;
}

beforeEach(() => {
  // Only the clock is held still. Timers run, as the session seal needs.
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("ADMIN_DISCORD_IDS", ROMMEL);
  vi.stubEnv("DATABASE_PATH", ":memory:");
  forgetDb();
  runMigrations();
  jar.clear();

  // Rommel is an admin and the host, and no admin has linked him.
  addUser({ id: ROMMEL, name: "Rommel" });
  addUser({ id: MARA, name: "Mara Lindqvist", handle: "Corvid_Halloran", membership: "MAIN" });
  addUser({ id: KELL, name: "Kell Ashgrove", handle: "Ashgrove_Kell", membership: "AFFILIATE" });
  addUser({ id: TESSA, name: "Tessa Okoro" });

  lastWeekId = addNight(new Date(SATURDAY.getTime() - 168 * HOUR));
  nightId = addNight(SATURDAY);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  forgetDb();
});

describe("the RSVP actions", () => {
  describe("posted by a member", () => {
    beforeEach(() => logInAs(MARA));

    it("imIn records that they are in, from the site, and goes to the front page", async () => {
      expect(await post(imIn, forTonight())).toBe("redirect: /");

      expect(answers()).toEqual([
        { nightId, userId: rowId(MARA), status: "IN", source: "SITE", updatedAt: NOW },
      ]);
    });

    it("imIn puts them in the list of who is in", async () => {
      await post(imIn, forTonight());
      expect(listed()).toEqual(["Corvid_Halloran"]);
    });

    it("cantMakeIt takes them out of the list and goes to the front page", async () => {
      await post(imIn, forTonight());

      expect(await post(cantMakeIt, forTonight())).toBe("redirect: /");
      expect(listed()).toEqual([]);
    });

    it("cantMakeIt overwrites the answer, so there is one a member a night", async () => {
      await post(imIn, forTonight());
      await post(cantMakeIt, forTonight());

      expect(answers()).toEqual([
        { nightId, userId: rowId(MARA), status: "OUT", source: "SITE", updatedAt: NOW },
      ]);
    });

    it("imIn puts back a member who could not make it", async () => {
      await post(imIn, forTonight());
      await post(cantMakeIt, forTonight());
      await post(imIn, forTonight());

      expect(listed()).toEqual(["Corvid_Halloran"]);
    });

    it("answers for the member who posted, whoever the form names", async () => {
      await post(imIn, { ...forTonight(), discordId: KELL, userId: String(rowId(KELL)) });

      expect(listed()).toEqual(["Corvid_Halloran"]);
    });

    it("keeps each member's own answer", async () => {
      await post(imIn, forTonight());
      await logInAs(KELL);
      await post(imIn, forTonight());
      await logInAs(MARA);
      await post(cantMakeIt, forTonight());

      expect(listed()).toEqual(["Ashgrove_Kell"]);
    });

    it("still takes an answer while the night is underway", async () => {
      vi.setSystemTime(new Date(SATURDAY.getTime() + 3 * HOUR));

      await post(imIn, forTonight());
      expect(listed()).toEqual(["Corvid_Halloran"]);
    });

    it.each([
      ["imIn", imIn],
      ["cantMakeIt", cantMakeIt],
    ])("%s records nothing once the night is over, 4 hours after its start", async (_, action) => {
      vi.setSystemTime(new Date(SATURDAY.getTime() + 4 * HOUR));

      expect(await post(action, forTonight())).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it("records nothing for an earlier night", async () => {
      expect(await post(imIn, { nightId: String(lastWeekId) })).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it.each([
      ["no night at all", {}],
      ["an empty night", { nightId: "" }],
      ["a night that is not a number", { nightId: "saturday" }],
      ["a night that was never announced", { nightId: "999" }],
    ])("records nothing for %s", async (_, fields) => {
      expect(await post(imIn, fields)).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });
  });

  describe("posted by anyone else", () => {
    it.each([
      ["imIn", imIn],
      ["cantMakeIt", cantMakeIt],
    ])("%s records nothing without a session", async (_, action) => {
      expect(await post(action, forTonight())).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it.each([
      ["imIn", imIn],
      ["cantMakeIt", cantMakeIt],
    ])("%s records nothing for an account no admin has linked", async (_, action) => {
      await logInAs(TESSA);

      expect(await post(action, forTonight())).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it("records nothing for an admin who is not a member", async () => {
      await logInAs(ROMMEL);

      expect(await post(imIn, forTonight())).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it("records nothing for a cookie nobody sealed", async () => {
      jar.set(SESSION_COOKIE, "not-a-seal");

      expect(await post(imIn, forTonight())).toBe("redirect: /");
      expect(answers()).toEqual([]);
    });

    it("does not let an unlinked account answer as a member the form names", async () => {
      await logInAs(TESSA);

      await post(imIn, { ...forTonight(), discordId: MARA, userId: String(rowId(MARA)) });
      expect(answers()).toEqual([]);
    });
  });
});
