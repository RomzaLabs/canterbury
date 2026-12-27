import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { sealSession, SESSION_COOKIE } from "@/auth/session";
import { announceNight, setDiscordMessageId, setRsvp } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { crewNightRsvps, crewNights, users, type Membership } from "@/db/schema";
import { announce, cancel } from "./actions";

/**
 * The announce page's actions, run as Next runs them for a posted form.
 * Next's own parts are stood in for: the cookie jar, and `redirect` and
 * `notFound`, which end an action by throwing. The session seal, the admin
 * list, the database and the rules in `@/core` are the real ones.
 *
 * Discord is stood in for too: a fake `fetch` answers the bot's requests.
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
/** Saturday 26 December 2026, 19:00 in Los Angeles: 1798340400 in Unix seconds. */
const SATURDAY = "2026-12-27T03:00:00.000Z";

const TOKEN = "the-bot-token";
const CHANNEL = "133959356424257536";
/** The ID Discord gives the announcement. */
const POSTED = "1453219876543210987";

const HOUR = 60 * 60 * 1000;

/**
 * How an action ended: where it redirected to, "not-found", or what it
 * returned, which is why it refused.
 */
async function ending(action: () => Promise<string>): Promise<string> {
  try {
    return `refused: ${await action()}`;
  } catch (error) {
    if (error instanceof Redirected) return `redirect: ${error.url}`;
    if (error instanceof NotFound) return "not-found";
    throw error;
  }
}

/** Posts a form to the announce action. */
async function post(fields: Record<string, string>): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);

  return ending(() => announce(form));
}

/** Presses "Cancel crew night". */
const press = () => ending(() => cancel());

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

const answers = () => getDb().select().from(crewNightRsvps).all();

/** What Discord answers a post with. */
const discordAnswer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** The JSON body of the bot's first request. */
const posted = (discord: Mock<typeof fetch>) => JSON.parse(String(discord.mock.calls[0][1]?.body));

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
  // No bot, whatever the shell holds: outside production nothing is posted.
  vi.stubEnv("DISCORD_BOT_TOKEN", undefined);
  vi.stubEnv("DISCORD_CHANNEL_ID", undefined);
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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

  describe("with the bot set up", () => {
    /** Discord, as the bot's `fetch` sees it. It takes the post unless a test says otherwise. */
    let discord: Mock<typeof fetch>;

    beforeEach(async () => {
      await logInAs(ROMMEL);
      vi.stubEnv("DISCORD_BOT_TOKEN", TOKEN);
      vi.stubEnv("DISCORD_CHANNEL_ID", CHANNEL);
      vi.stubEnv("APP_URL", "https://purnkleen.com");
      discord = vi.fn<typeof fetch>(async () => discordAnswer({ id: POSTED }));
      vi.stubGlobal("fetch", discord);
      // A failed post logs one line. Kept out of the test output.
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("posts the night to the org channel and goes to the front page", async () => {
      expect(await post({ startsAt: SATURDAY })).toBe("redirect: /");

      expect(discord).toHaveBeenCalledTimes(1);
      expect(String(discord.mock.calls[0][0])).toContain(`/channels/${CHANNEL}/messages`);
      expect(posted(discord).content).toBe(
        `**Crew night** // <t:1798340400:F> (<t:1798340400:R>)\nHost: <@${ROMMEL}>`,
      );
    });

    it("keeps the night, with the ID of its message in Discord", async () => {
      await post({ startsAt: SATURDAY });

      expect(nights()).toHaveLength(1);
      expect(nights()[0].startsAt).toEqual(new Date(SATURDAY));
      expect(nights()[0].discordMessageId).toBe(POSTED);
    });

    it("lets the message ping the host and nobody else", async () => {
      await logInAs(KELL);
      await post({ startsAt: SATURDAY });

      expect(posted(discord).content).toContain(`Host: <@${KELL}>`);
      expect(posted(discord).allowed_mentions).toEqual({ parse: [], users: [KELL] });
    });

    it("links the message to the site", async () => {
      await post({ startsAt: SATURDAY });

      expect(posted(discord).components[0].components.at(-1)).toMatchObject({
        label: "Open purnkleen.com",
        url: "https://purnkleen.com",
      });
    });

    it("gives the message the two RSVP buttons, each naming the night it saved", async () => {
      // A night from a week ago, so the new night's ID is not the table's first.
      const lastWeek = new Date(NOW.getTime() - 7 * 24 * HOUR);
      announceNight(
        getDb(),
        { startsAt: lastWeek, hostUserId: rowId(KELL) ?? 0 },
        new Date(lastWeek.getTime() - 24 * HOUR),
      );

      await post({ startsAt: SATURDAY });

      const saved = nights().find((night) => night.discordMessageId === POSTED);
      expect(saved).toBeDefined();
      expect(posted(discord).components[0].components).toMatchObject([
        { label: "I’m in", custom_id: `rsvp:in:${saved?.id}` },
        { label: "Can’t make it", custom_id: `rsvp:out:${saved?.id}` },
        { label: "Open purnkleen.com" },
      ]);
    });

    it("announces nothing when Discord refuses the post", async () => {
      discord.mockImplementation(async () => discordAnswer({ message: "401: Unauthorized" }, 401));

      expect(await post({ startsAt: SATURDAY })).toBe("refused: discord");
      expect(nights()).toEqual([]);
    });

    it("announces nothing when Discord cannot be reached", async () => {
      discord.mockImplementation(async () => {
        throw new TypeError("fetch failed");
      });

      expect(await post({ startsAt: SATURDAY })).toBe("refused: discord");
      expect(nights()).toEqual([]);
    });

    it("takes an answer made while the post was out with the night", async () => {
      let answered: unknown;
      discord.mockImplementation(async () => {
        // The night is on the front page by now, and Mara is quick.
        answered = setRsvp(
          getDb(),
          { nightId: nights()[0].id, discordId: MARA, status: "IN", source: "SITE" },
          NOW,
        );
        return discordAnswer({ message: "500: Internal Server Error" }, 500);
      });

      expect(await post({ startsAt: SATURDAY })).toBe("refused: discord");
      expect(answered).toMatchObject({ ok: true });
      expect(answers()).toEqual([]);
      expect(nights()).toEqual([]);
    });

    it("announces the night on the next try, once Discord takes the post", async () => {
      discord.mockImplementationOnce(async () => discordAnswer({ message: "refused" }, 503));
      await post({ startsAt: SATURDAY });

      expect(await post({ startsAt: SATURDAY })).toBe("redirect: /");
      expect(nights()).toHaveLength(1);
      expect(nights()[0].discordMessageId).toBe(POSTED);
    });

    it("counts a missing channel as a post that failed", async () => {
      vi.stubEnv("DISCORD_CHANNEL_ID", undefined);

      expect(await post({ startsAt: SATURDAY })).toBe("refused: discord");
      expect(nights()).toEqual([]);
      expect(discord).not.toHaveBeenCalled();
    });

    it.each([
      ["a start that has passed", { startsAt: "2026-12-20T17:00:00.000Z" }, "refused: past"],
      ["a start it cannot read", { startsAt: "Saturday at seven" }, "refused: time"],
    ])("posts nothing for %s", async (_, fields, outcome) => {
      expect(await post(fields)).toBe(outcome);
      expect(discord).not.toHaveBeenCalled();
    });

    it("posts nothing for a second night while one is current", async () => {
      await post({ startsAt: SATURDAY });

      expect(await post({ startsAt: "2027-01-03T03:00:00.000Z" })).toBe(
        "redirect: /admin/crew-night",
      );
      expect(discord).toHaveBeenCalledTimes(1);
    });

    it("posts nothing for someone who is no admin", async () => {
      await logInAs(MARA);

      expect(await post({ startsAt: SATURDAY })).toBe("not-found");
      expect(discord).not.toHaveBeenCalled();
    });
  });

  describe("with no bot token", () => {
    let discord: Mock<typeof fetch>;

    beforeEach(async () => {
      await logInAs(ROMMEL);
      discord = vi.fn<typeof fetch>(async () => discordAnswer({ id: POSTED }));
      vi.stubGlobal("fetch", discord);
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("keeps the night and posts nothing, outside production", async () => {
      expect(await post({ startsAt: SATURDAY })).toBe("redirect: /");

      expect(nights()).toHaveLength(1);
      expect(nights()[0].discordMessageId).toBeNull();
      expect(discord).not.toHaveBeenCalled();
    });

    it("announces nothing in production, where a night must reach Discord", async () => {
      vi.stubEnv("NODE_ENV", "production");

      expect(await post({ startsAt: SATURDAY })).toBe("refused: discord");
      expect(nights()).toEqual([]);
      expect(discord).not.toHaveBeenCalled();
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

describe("cancel", () => {
  /**
   * Saturday's night, hosted by Kell, with Mara in. With a message ID it has
   * a post in Discord.
   */
  function announced(messageId?: string) {
    const result = announceNight(
      getDb(),
      { startsAt: new Date(SATURDAY), hostUserId: rowId(KELL) ?? 0 },
      NOW,
    );
    if (!result.ok) throw new Error(`not announced: ${result.error}`);

    const nightId = result.night.id;
    if (messageId !== undefined) setDiscordMessageId(getDb(), nightId, messageId);
    setRsvp(getDb(), { nightId, discordId: MARA, status: "IN", source: "SITE" }, NOW);
  }

  /** What Discord answers a delete with: nothing at all. */
  const deleted = () => new Response(null, { status: 204 });

  describe("pressed by an admin", () => {
    it("removes the night and every answer to it, and goes back to the announce page", async () => {
      announced();
      await logInAs(KELL);

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
      expect(answers()).toEqual([]);
    });

    it("removes a night that another admin hosts", async () => {
      announced();
      await logInAs(ROMMEL);

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
    });

    it("removes a night that has started", async () => {
      await logInAs(ROMMEL);
      announceNight(
        getDb(),
        { startsAt: new Date(NOW.getTime() - 3 * HOUR), hostUserId: rowId(KELL) ?? 0 },
        new Date(NOW.getTime() - 24 * HOUR),
      );

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
    });

    it("lets the next night be announced at once", async () => {
      announced();
      await logInAs(ROMMEL);
      await press();

      expect(await post({ startsAt: "2027-01-03T03:00:00.000Z" })).toBe("redirect: /");
      expect(nights()).toHaveLength(1);
      expect(nights()[0].startsAt).toEqual(new Date("2027-01-03T03:00:00.000Z"));
      expect(answers()).toEqual([]);
    });

    it("goes back to the page, and removes nothing, when no night is current", async () => {
      await logInAs(ROMMEL);
      // Last week's night is over.
      const lastWeek = new Date(NOW.getTime() - 7 * 24 * HOUR);
      announceNight(
        getDb(),
        { startsAt: lastWeek, hostUserId: rowId(KELL) ?? 0 },
        new Date(lastWeek.getTime() - 24 * HOUR),
      );

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toHaveLength(1);
    });
  });

  describe("with the bot set up", () => {
    /** Discord, as the bot's `fetch` sees it. It deletes the post unless a test says otherwise. */
    let discord: Mock<typeof fetch>;

    beforeEach(async () => {
      await logInAs(ROMMEL);
      vi.stubEnv("DISCORD_BOT_TOKEN", TOKEN);
      vi.stubEnv("DISCORD_CHANNEL_ID", CHANNEL);
      discord = vi.fn<typeof fetch>(async () => deleted());
      vi.stubGlobal("fetch", discord);
      // A failed delete logs one line. Kept out of the test output.
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("has the bot delete the night's post, and post nothing", async () => {
      announced(POSTED);

      expect(await press()).toBe("redirect: /admin/crew-night");

      expect(discord).toHaveBeenCalledTimes(1);
      const [url, init] = discord.mock.calls[0];
      expect(String(url)).toContain(`/channels/${CHANNEL}/messages/${POSTED}`);
      expect(init?.method).toBe("DELETE");
    });

    it("removes the night and its answers once the post is deleted", async () => {
      announced(POSTED);
      await press();

      expect(nights()).toEqual([]);
      expect(answers()).toEqual([]);
    });

    it("removes nothing when Discord refuses the delete", async () => {
      announced(POSTED);
      discord.mockImplementation(async () => discordAnswer({ message: "Missing Access" }, 403));

      expect(await press()).toBe("refused: discord");
      expect(nights()).toHaveLength(1);
      expect(nights()[0].discordMessageId).toBe(POSTED);
      expect(answers()).toHaveLength(1);
    });

    it("removes nothing when Discord cannot be reached", async () => {
      announced(POSTED);
      discord.mockImplementation(async () => {
        throw new TypeError("fetch failed");
      });

      expect(await press()).toBe("refused: discord");
      expect(nights()).toHaveLength(1);
      expect(answers()).toHaveLength(1);
    });

    it("removes the night on the next press, once Discord deletes the post", async () => {
      announced(POSTED);
      discord.mockImplementationOnce(async () => discordAnswer({ message: "refused" }, 503));
      await press();

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
    });

    it("removes the night when its post is already gone from Discord", async () => {
      announced(POSTED);
      discord.mockImplementation(async () =>
        discordAnswer({ message: "Unknown Message", code: 10008 }, 404),
      );

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
      expect(answers()).toEqual([]);
    });

    it("removes a night that has no post, and asks Discord for nothing", async () => {
      announced();

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
      expect(discord).not.toHaveBeenCalled();
    });

    it("counts a missing channel as a delete that failed", async () => {
      announced(POSTED);
      vi.stubEnv("DISCORD_CHANNEL_ID", undefined);

      expect(await press()).toBe("refused: discord");
      expect(nights()).toHaveLength(1);
      expect(discord).not.toHaveBeenCalled();
    });

    it("asks Discord for nothing when no night is current", async () => {
      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(discord).not.toHaveBeenCalled();
    });

    it("asks Discord for nothing for someone who is no admin", async () => {
      announced(POSTED);
      await logInAs(MARA);

      expect(await press()).toBe("not-found");
      expect(discord).not.toHaveBeenCalled();
    });
  });

  describe("with no bot token", () => {
    let discord: Mock<typeof fetch>;

    beforeEach(async () => {
      await logInAs(ROMMEL);
      discord = vi.fn<typeof fetch>(async () => deleted());
      vi.stubGlobal("fetch", discord);
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("removes a night that has a post and leaves the post, outside production", async () => {
      announced(POSTED);

      expect(await press()).toBe("redirect: /admin/crew-night");
      expect(nights()).toEqual([]);
      expect(answers()).toEqual([]);
      expect(discord).not.toHaveBeenCalled();
    });

    it("removes nothing in production, where the post must go too", async () => {
      announced(POSTED);
      vi.stubEnv("NODE_ENV", "production");

      expect(await press()).toBe("refused: discord");
      expect(nights()).toHaveLength(1);
      expect(answers()).toHaveLength(1);
      expect(discord).not.toHaveBeenCalled();
    });
  });

  describe("pressed by anyone else", () => {
    beforeEach(() => announced());

    it("answers not-found without a session", async () => {
      expect(await press()).toBe("not-found");
      expect(nights()).toHaveLength(1);
      expect(answers()).toHaveLength(1);
    });

    it("answers not-found to a member who is no admin", async () => {
      await logInAs(MARA);

      expect(await press()).toBe("not-found");
      expect(nights()).toHaveLength(1);
      expect(answers()).toHaveLength(1);
    });

    it("answers not-found to a cookie nobody sealed", async () => {
      jar.set(SESSION_COOKIE, "not-a-seal");

      expect(await press()).toBe("not-found");
      expect(nights()).toHaveLength(1);
    });
  });
});
