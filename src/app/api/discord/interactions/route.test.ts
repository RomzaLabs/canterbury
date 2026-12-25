import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listIn } from "@/core/crew-nights";
import { getDb } from "@/db";
import { runMigrations } from "@/db/migrate";
import { crewNightRsvps, crewNights, users, type Membership } from "@/db/schema";
import { POST } from "./route";

/**
 * The endpoint Discord calls, run as Next runs it for a posted request.
 * Discord cannot reach a test, so the test plays Discord: it makes a key pair
 * of its own, gives the app the public half and signs each request with the
 * private half. The signature check, the database and the rules in `@/core`
 * are the real ones.
 */

const discord = generateKeyPairSync("ed25519");
const stranger = generateKeyPairSync("ed25519");

/** A public key as the developer portal shows it: its 32 bytes, in hex. */
const hex = (key: KeyObject) =>
  key.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");

const ENDPOINT = "https://purnkleen.com/api/discord/interactions";
const TIMESTAMP = "1797789600";

const HOUR = 60 * 60 * 1000;

/** Sunday 20 December 2026, 10:00 in Los Angeles. */
const NOW = new Date("2026-12-20T18:00:00Z");
/** Saturday 26 December 2026, 19:00 in Los Angeles: 1798340400 in Unix seconds. */
const SATURDAY = new Date("2026-12-27T03:00:00Z");

const ROMMEL = "100000000000000001";
const KELL = "500000000000000001";
const TESSA = "600000000000000001";

/** The current night's row ID. */
let nightId: number;

/**
 * A request as Discord sends it: the body, and the signature of the timestamp
 * followed by the body. A body that is not a string is sent as JSON.
 */
function signed(body: unknown, key: KeyObject = discord.privateKey): Request {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Signature-Ed25519": sign(null, Buffer.from(TIMESTAMP + text), key).toString("hex"),
      "X-Signature-Timestamp": TIMESTAMP,
    },
    body: text,
  });
}

/** The same request with one header changed, or taken out when the value is undefined. */
function withHeader(request: Request, name: string, value: string | undefined): Request {
  const headers = new Headers(request.headers);
  if (value === undefined) headers.delete(name);
  else headers.set(name, value);
  return new Request(request, { headers });
}

const PING = { type: 1 };

/** A press of a button on the announcement, as Discord sends it from a server channel. */
const press = (customId: string, discordId: string) => ({
  type: 3,
  id: "1453220000000000001",
  application_id: "1453210000000000001",
  token: "a-token-for-follow-ups",
  version: 1,
  guild_id: "133959356424257536",
  channel_id: "133959356424257537",
  member: { user: { id: discordId, username: "someone" }, roles: [] },
  data: { component_type: 2, custom_id: customId },
  message: { id: "1453219876543210987" },
});

function addUser(row: { id: string; handle?: string; membership?: Membership }) {
  getDb()
    .insert(users)
    .values({
      discordId: row.id,
      rsiHandle: row.handle,
      membership: row.membership ?? "NONE",
      createdAt: new Date("2026-12-01T09:00:00Z"),
    })
    .run();
}

/** Every answer in the table, for any night. */
const answers = () => getDb().select().from(crewNightRsvps).all();

/** The handles the site lists for the current night. */
const listed = () => listIn(getDb(), nightId).map((member) => member.rsiHandle);

/** getDb() keeps its connection here. Dropping it gives each test its own database. */
function forgetDb() {
  delete (globalThis as { __canterburyDb?: unknown }).__canterburyDb;
}

beforeEach(() => {
  // Only the clock is held still.
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("DISCORD_PUBLIC_KEY", hex(discord.publicKey));
  vi.stubEnv("ADMIN_DISCORD_IDS", `${ROMMEL},${KELL}`);
  vi.stubEnv("DATABASE_PATH", ":memory:");
  forgetDb();
  runMigrations();

  // Rommel hosts, and no admin has linked him.
  addUser({ id: ROMMEL });
  addUser({ id: KELL, handle: "Ashgrove_Kell", membership: "MAIN" });
  addUser({ id: TESSA });
  nightId = getDb()
    .insert(crewNights)
    .values({
      startsAt: SATURDAY,
      hostUserId: getDb().select().from(users).all()[0].id,
      announcedAt: new Date(NOW.getTime() - HOUR),
    })
    .returning()
    .get().id;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  forgetDb();
});

describe("POST /api/discord/interactions", () => {
  describe("a request that Discord did not sign", () => {
    it.each([
      [
        "no signature headers",
        () => new Request(ENDPOINT, { method: "POST", body: JSON.stringify(PING) }),
      ],
      ["no signature", (request: Request) => withHeader(request, "X-Signature-Ed25519", undefined)],
      [
        "no timestamp",
        (request: Request) => withHeader(request, "X-Signature-Timestamp", undefined),
      ],
      [
        "another timestamp",
        (request: Request) => withHeader(request, "X-Signature-Timestamp", "1797789601"),
      ],
      [
        "a signature that is not hex",
        (request: Request) => withHeader(request, "X-Signature-Ed25519", "letmein"),
      ],
    ])("gets 401 with %s", async (_, change) => {
      const response = await POST(change(signed(PING)));

      expect(response.status).toBe(401);
    });

    it("gets 401 when someone else signed it", async () => {
      expect((await POST(signed(PING, stranger.privateKey))).status).toBe(401);
    });

    it("gets 401 when the body is not the one that was signed", async () => {
      const real = signed(press(`rsvp:out:${nightId}`, KELL));
      const changed = new Request(ENDPOINT, {
        method: "POST",
        headers: real.headers,
        body: JSON.stringify(press(`rsvp:in:${nightId}`, KELL)),
      });

      expect((await POST(changed)).status).toBe(401);
      expect(answers()).toEqual([]);
    });

    it("writes nothing for a press, however real it looks", async () => {
      const response = await POST(signed(press(`rsvp:in:${nightId}`, KELL), stranger.privateKey));

      expect(response.status).toBe(401);
      expect(answers()).toEqual([]);
    });

    it("says nothing in the answer", async () => {
      const response = await POST(signed(PING, stranger.privateKey));

      expect(await response.text()).toBe("");
    });

    it("is turned away before the database is opened", async () => {
      forgetDb();
      vi.stubEnv("DATABASE_PATH", undefined);

      expect((await POST(signed(PING, stranger.privateKey))).status).toBe(401);
    });
  });

  describe("with no public key set", () => {
    it.each([
      ["not set", undefined],
      ["empty, as .env.example ships it", ""],
    ])("gets 401 for a request Discord signed, when the variable is %s", async (_, value) => {
      vi.stubEnv("DISCORD_PUBLIC_KEY", value);

      expect((await POST(signed(PING))).status).toBe(401);
      expect((await POST(signed(press(`rsvp:in:${nightId}`, KELL)))).status).toBe(401);
      expect(answers()).toEqual([]);
    });
  });

  describe("Discord's PING", () => {
    it("gets a PONG, as JSON", async () => {
      const response = await POST(signed(PING));

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toMatch(/^application\/json/);
      expect(await response.json()).toEqual({ type: 1 });
    });
  });

  describe("a press Discord signed", () => {
    it("puts the member on the site's list, and tells them alone", async () => {
      const response = await POST(signed(press(`rsvp:in:${nightId}`, KELL)));

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        type: 4,
        data: { content: "You’re in for crew night, <t:1798340400:F>.", flags: 64 },
      });
      expect(listed()).toEqual(["Ashgrove_Kell"]);
    });

    it("records it as an answer from Discord, at the time it arrived", async () => {
      await POST(signed(press(`rsvp:in:${nightId}`, KELL)));

      expect(answers()).toMatchObject([
        { nightId, status: "IN", source: "DISCORD", updatedAt: NOW },
      ]);
    });

    it("takes the member off the list on a second press", async () => {
      await POST(signed(press(`rsvp:in:${nightId}`, KELL)));

      const response = await POST(signed(press(`rsvp:out:${nightId}`, KELL)));

      expect((await response.json()).data.content).toBe(
        "Got it. You’re out for crew night on <t:1798340400:D>.",
      );
      expect(listed()).toEqual([]);
    });

    it("sends an account that is not linked to the first admin, and writes nothing", async () => {
      const response = await POST(signed(press(`rsvp:in:${nightId}`, TESSA)));

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        type: 4,
        data: {
          content: `You’re not linked as an official member of the org. Please reach out to <@${ROMMEL}>.`,
          flags: 64,
        },
      });
      expect(answers()).toEqual([]);
    });

    it("names Rommel in plain text when no admin is set", async () => {
      vi.stubEnv("ADMIN_DISCORD_IDS", undefined);

      const response = await POST(signed(press(`rsvp:in:${nightId}`, TESSA)));

      expect((await response.json()).data.content).toBe(
        "You’re not linked as an official member of the org. Please reach out to @rommel.",
      );
    });

    it("says a night that started more than 4 hours ago already happened", async () => {
      vi.setSystemTime(new Date(SATURDAY.getTime() + 4 * HOUR + 1000));

      const response = await POST(signed(press(`rsvp:in:${nightId}`, KELL)));

      expect(response.status).toBe(200);
      expect((await response.json()).data).toEqual({
        content: "This event already happened.",
        flags: 64,
      });
      expect(answers()).toEqual([]);
    });
  });

  describe("any other request Discord signed", () => {
    it.each([
      ["a body that is not JSON", "type=1"],
      ["an empty body", ""],
      ["a slash command", { ...press("rsvp:in:1", KELL), type: 2 }],
      ["a press of a button with another ID", press("ping:1", KELL)],
    ])("gets 400: %s", async (_, body) => {
      const response = await POST(signed(body));

      expect(response.status).toBe(400);
      expect(answers()).toEqual([]);
    });
  });
});
