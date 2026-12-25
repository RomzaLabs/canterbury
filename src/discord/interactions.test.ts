import { beforeEach, describe, expect, it } from "vitest";
import { listIn } from "@/core/crew-nights";
import { findByDiscordId } from "@/core/users";
import type { Db } from "@/db";
import { crewNightRsvps, crewNights, users, type Membership } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { answerInteraction } from "./interactions";

const HOUR = 60 * 60 * 1000;

/** Sunday 20 December 2026, 10:00 in Los Angeles. */
const NOW = new Date("2026-12-20T18:00:00Z");
/** Saturday 26 December 2026, 19:00 in Los Angeles: 1798340400 in Unix seconds. */
const SATURDAY = new Date("2026-12-27T03:00:00Z");

const ROMMEL = "100000000000000001";
const KELL = "500000000000000001";
const OWEN = "500000000000000002";
const TESSA = "600000000000000001";
/** An account that has never logged in, so it has no row. */
const STRANGER = "700000000000000001";

const NOT_LINKED =
  "You’re not linked as an official member of the org. Please reach out to @rommel.";
const OVER = "This event already happened.";

let db: Db;
/** The current night's row ID. */
let nightId: number;

function addUser(row: { id: string; handle?: string; membership?: Membership }) {
  db.insert(users)
    .values({
      discordId: row.id,
      rsiHandle: row.handle,
      membership: row.membership ?? "NONE",
      createdAt: new Date("2026-12-01T09:00:00Z"),
    })
    .run();
}

function addNight(startsAt: Date): number {
  const host = db.select().from(users).all()[0];
  return db
    .insert(crewNights)
    .values({
      startsAt,
      hostUserId: host.id,
      announcedAt: new Date(startsAt.getTime() - 144 * HOUR),
    })
    .returning()
    .get().id;
}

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

/** A reply only the presser sees: type 4 is a message, and flag 64 makes it private. */
const privately = (content: string) => ({ type: 4, data: { content, flags: 64 } });

/** Every answer in the table, for any night. */
const answers = () => db.select().from(crewNightRsvps).all();

/** The handles the site lists for the current night. */
const listed = () => listIn(db, nightId).map((member) => member.rsiHandle);

beforeEach(() => {
  db = createTestDb();
  // Rommel hosts, and no admin has linked him.
  addUser({ id: ROMMEL });
  addUser({ id: KELL, handle: "Ashgrove_Kell", membership: "MAIN" });
  addUser({ id: OWEN, handle: "DustyManifest", membership: "AFFILIATE" });
  addUser({ id: TESSA });
  nightId = addNight(SATURDAY);
});

describe("answerInteraction", () => {
  describe("Discord's PING", () => {
    it("gets a PONG", () => {
      expect(answerInteraction(db, { type: 1 }, NOW)).toEqual({ type: 1 });
    });

    it("writes nothing", () => {
      answerInteraction(db, { type: 1 }, NOW);

      expect(answers()).toEqual([]);
    });
  });

  describe("a member's press", () => {
    it("puts them in, and tells them alone when the night starts", () => {
      const reply = answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);

      expect(reply).toEqual(privately("You’re in for crew night, <t:1798340400:F>."));
      expect(listed()).toEqual(["Ashgrove_Kell"]);
    });

    it("records the answer as one from Discord, at the time of the press", () => {
      answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);

      expect(answers()).toMatchObject([
        { nightId, status: "IN", source: "DISCORD", updatedAt: NOW },
      ]);
    });

    it("takes them out with “Can’t make it”, and tells them the day", () => {
      const reply = answerInteraction(db, press(`rsvp:out:${nightId}`, KELL), NOW);

      expect(reply).toEqual(privately("Got it. You’re out for crew night on <t:1798340400:D>."));
      expect(answers()).toMatchObject([{ status: "OUT", source: "DISCORD" }]);
      expect(listed()).toEqual([]);
    });

    it("changes the answer on a second press: the latest one wins", () => {
      const later = new Date(NOW.getTime() + HOUR);
      answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);

      const reply = answerInteraction(db, press(`rsvp:out:${nightId}`, KELL), later);

      expect(reply).toEqual(privately("Got it. You’re out for crew night on <t:1798340400:D>."));
      expect(answers()).toMatchObject([{ status: "OUT", updatedAt: later }]);
      expect(listed()).toEqual([]);
    });

    it("changes it back on a third", () => {
      answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);
      answerInteraction(db, press(`rsvp:out:${nightId}`, KELL), NOW);
      answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);

      expect(answers()).toHaveLength(1);
      expect(listed()).toEqual(["Ashgrove_Kell"]);
    });

    it("overwrites an answer they gave on the site", () => {
      db.insert(crewNightRsvps)
        .values({
          nightId,
          userId: findByDiscordId(db, KELL)?.id ?? 0,
          status: "IN",
          source: "SITE",
          updatedAt: new Date(NOW.getTime() - HOUR),
        })
        .run();

      answerInteraction(db, press(`rsvp:out:${nightId}`, KELL), NOW);

      expect(answers()).toMatchObject([{ status: "OUT", source: "DISCORD", updatedAt: NOW }]);
    });

    it("takes an affiliate's answer too", () => {
      answerInteraction(db, press(`rsvp:in:${nightId}`, OWEN), NOW);

      expect(listed()).toEqual(["DustyManifest"]);
    });

    it("keeps each member's answer apart", () => {
      answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), NOW);
      answerInteraction(db, press(`rsvp:in:${nightId}`, OWEN), NOW);
      answerInteraction(db, press(`rsvp:out:${nightId}`, KELL), NOW);

      expect(listed()).toEqual(["DustyManifest"]);
    });

    it("is taken while the night is under way, up to 4 hours after its start", () => {
      const underWay = new Date(SATURDAY.getTime() + 4 * HOUR - 1000);

      const reply = answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), underWay);

      expect(reply).toEqual(privately("You’re in for crew night, <t:1798340400:F>."));
      expect(answers()).toHaveLength(1);
    });
  });

  describe("a press by someone who is not linked", () => {
    it.each([
      ["an account no admin has linked", TESSA],
      ["an account that has never logged in", STRANGER],
    ])("tells %s who to ask, and writes nothing", (_, discordId) => {
      const reply = answerInteraction(db, press(`rsvp:in:${nightId}`, discordId), NOW);

      expect(reply).toEqual(privately(NOT_LINKED));
      expect(answers()).toEqual([]);
    });

    it("says the same for “Can’t make it”", () => {
      expect(answerInteraction(db, press(`rsvp:out:${nightId}`, TESSA), NOW)).toEqual(
        privately(NOT_LINKED),
      );
      expect(answers()).toEqual([]);
    });

    it("mentions the admin to ask, when it is given one", () => {
      const reply = answerInteraction(db, press(`rsvp:in:${nightId}`, TESSA), NOW, ROMMEL);

      expect(reply).toEqual(
        privately(
          `You’re not linked as an official member of the org. Please reach out to <@${ROMMEL}>.`,
        ),
      );
    });

    it("adds no row for the account", () => {
      answerInteraction(db, press(`rsvp:in:${nightId}`, STRANGER), NOW);

      expect(db.select().from(users).all()).toHaveLength(4);
    });
  });

  describe("a press on an old announcement", () => {
    it("says the night already happened once it started 4 hours ago, and writes nothing", () => {
      const over = new Date(SATURDAY.getTime() + 4 * HOUR);

      const reply = answerInteraction(db, press(`rsvp:in:${nightId}`, KELL), over);

      expect(reply).toEqual(privately(OVER));
      expect(answers()).toEqual([]);
    });

    it("says so for last week's night while this week's is current", () => {
      const lastWeek = addNight(new Date(SATURDAY.getTime() - 7 * 24 * HOUR));

      const reply = answerInteraction(db, press(`rsvp:out:${lastWeek}`, KELL), NOW);

      expect(reply).toEqual(privately(OVER));
      expect(answers()).toEqual([]);
    });

    it("says so for a night that has no row", () => {
      const reply = answerInteraction(db, press("rsvp:in:99999", KELL), NOW);

      expect(reply).toEqual(privately(OVER));
      expect(answers()).toEqual([]);
    });
  });

  describe("anything else", () => {
    it.each([
      ["a press of a button with another ID", press("ping:1", KELL)],
      ["a press whose ID names no night", press("rsvp:in:", KELL)],
      ["a press with no ID", { ...press("rsvp:in:1", KELL), data: { component_type: 2 } }],
      ["a press with no data", { ...press("rsvp:in:1", KELL), data: undefined }],
      ["a slash command", { ...press("rsvp:in:1", KELL), type: 2 }],
      ["an interaction of no type", { member: { user: { id: KELL } } }],
      ["a body that is no object", "PING"],
      ["an empty body", null],
    ])("gets no answer: %s", (_, interaction) => {
      expect(answerInteraction(db, interaction, NOW)).toBeUndefined();
      expect(answers()).toEqual([]);
    });

    it.each([
      ["no member, as a press in a direct message has", { member: undefined, user: { id: KELL } }],
      ["a member with no user", { member: { roles: [] } }],
      ["a user ID that is a number", { member: { user: { id: 500000000000000001 } } }],
    ])("gets no answer: a press with %s", (_, who) => {
      const interaction = { ...press(`rsvp:in:${nightId}`, KELL), ...who };

      expect(answerInteraction(db, interaction, NOW)).toBeUndefined();
      expect(answers()).toEqual([]);
    });
  });
});
