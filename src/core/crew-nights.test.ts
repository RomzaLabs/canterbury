import { describe, expect, it } from "vitest";
import type { Db } from "@/db";
import {
  crewNightRsvps,
  crewNights,
  users,
  type Membership,
  type RsvpStatus,
  type User,
} from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import {
  announceNight,
  currentNight,
  hostName,
  lastNight,
  listIn,
  removeNight,
  setDiscordMessageId,
  setRsvp,
} from "./crew-nights";
import { unlinkUser } from "./users";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Every time is a UTC instant and a whole second: the columns store seconds,
// and no test depends on the zone it runs in.
const firstSeen = new Date("2026-12-01T09:00:00Z");
/** When the night under test starts. */
const start = new Date("2026-12-27T03:00:00Z");

/** The instant `ms` after `date`; before it when `ms` is negative. */
const after = (date: Date, ms: number) => new Date(date.getTime() + ms);

/**
 * Adds an account and returns its row: a member when it is given a handle,
 * unlinked otherwise. Each gets a Discord ID of its own, and a Discord name
 * when it is given one.
 */
function addUser(
  db: Db,
  member: { handle?: string; membership?: Membership; name?: string } = {},
): User {
  const count = db.select().from(users).all().length;
  const discordId = `5${String(count).padStart(17, "0")}`;
  const membership = member.membership ?? (member.handle === undefined ? "NONE" : "MAIN");
  return db
    .insert(users)
    .values({
      discordId,
      discordName: member.name,
      rsiHandle: member.handle,
      membership,
      createdAt: firstSeen,
    })
    .returning()
    .get();
}

/**
 * Adds a night straight into the table, past the rules of `announceNight`,
 * and returns its row ID. Announced a week before it starts.
 */
function addNight(db: Db, startsAt: Date, hostUserId = addUser(db).id): number {
  return db
    .insert(crewNights)
    .values({ startsAt, hostUserId, announcedAt: after(startsAt, -7 * DAY) })
    .returning()
    .get().id;
}

/** Adds an answer straight into the table, past the rules of `setRsvp`. */
function addAnswer(db: Db, nightId: number, user: User, status: RsvpStatus): void {
  db.insert(crewNightRsvps)
    .values({ nightId, userId: user.id, status, source: "SITE", updatedAt: firstSeen })
    .run();
}

describe("currentNight", () => {
  it("is undefined when no night has been announced", () => {
    const db = createTestDb();

    expect(currentNight(db, start)).toBeUndefined();
  });

  it("returns a night that has not started", () => {
    const db = createTestDb();
    const id = addNight(db, start);

    expect(currentNight(db, after(start, -6 * DAY))).toMatchObject({ id, startsAt: start });
  });

  it("returns a night one second before its 4 hours are up", () => {
    const db = createTestDb();
    const id = addNight(db, start);

    expect(currentNight(db, after(start, 4 * HOUR - 1000))?.id).toBe(id);
  });

  it("is undefined 4 hours after the night's start", () => {
    const db = createTestDb();
    addNight(db, start);

    expect(currentNight(db, after(start, 4 * HOUR))).toBeUndefined();
  });

  it("returns the later of two nights", () => {
    const db = createTestDb();
    // Later first, so the newest row is not the answer by accident.
    const later = addNight(db, start);
    addNight(db, after(start, -7 * DAY));

    expect(currentNight(db, after(start, -DAY))?.id).toBe(later);
  });
});

describe("lastNight", () => {
  it("is undefined when no night has been announced", () => {
    const db = createTestDb();

    expect(lastNight(db)).toBeUndefined();
  });

  it("returns the latest night, however long ago it was", () => {
    const db = createTestDb();
    const latest = addNight(db, start);
    addNight(db, after(start, -7 * DAY));
    const now = after(start, 60 * DAY);

    expect(currentNight(db, now)).toBeUndefined();
    expect(lastNight(db)).toMatchObject({ id: latest, startsAt: start });
  });
});

describe("announceNight", () => {
  it("adds a night with its start, its host and when it was announced", () => {
    const db = createTestDb();
    const hostUserId = addUser(db).id;
    const now = after(start, -6 * DAY);

    const result = announceNight(db, { startsAt: start, hostUserId }, now);

    const night = { startsAt: start, hostUserId, announcedAt: now, discordMessageId: null };
    expect(result).toMatchObject({ ok: true, night });
    expect(db.select().from(crewNights).all()).toMatchObject([night]);
  });

  it("returns current while a night is still ahead, and adds nothing", () => {
    const db = createTestDb();
    const hostUserId = addUser(db).id;
    addNight(db, start, hostUserId);

    const result = announceNight(
      db,
      { startsAt: after(start, 7 * DAY), hostUserId },
      after(start, -DAY),
    );

    expect(result).toEqual({ ok: false, error: "current" });
    expect(db.select().from(crewNights).all()).toHaveLength(1);
  });

  it("returns current while a night is underway", () => {
    const db = createTestDb();
    const hostUserId = addUser(db).id;
    addNight(db, start, hostUserId);

    const result = announceNight(
      db,
      { startsAt: after(start, 7 * DAY), hostUserId },
      after(start, 4 * HOUR - 1000),
    );

    expect(result).toEqual({ ok: false, error: "current" });
    expect(db.select().from(crewNights).all()).toHaveLength(1);
  });

  it("adds a second night once the first is over, and keeps the first", () => {
    const db = createTestDb();
    const hostUserId = addUser(db).id;
    addNight(db, start, hostUserId);
    const next = after(start, 7 * DAY);

    const result = announceNight(db, { startsAt: next, hostUserId }, after(start, 4 * HOUR));

    expect(result).toMatchObject({ ok: true, night: { startsAt: next } });
    expect(db.select().from(crewNights).all()).toHaveLength(2);
  });

  it.each([
    ["one second ago", -1000],
    ["this very second", 0],
  ])("returns past for a start %s, and adds nothing", (_, ms) => {
    const db = createTestDb();
    const hostUserId = addUser(db).id;
    const now = after(start, -6 * DAY);

    const result = announceNight(db, { startsAt: after(now, ms), hostUserId }, now);

    expect(result).toEqual({ ok: false, error: "past" });
    expect(db.select().from(crewNights).all()).toEqual([]);
  });
});

describe("removeNight", () => {
  it("takes the night out", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);

    removeNight(db, nightId);

    expect(db.select().from(crewNights).all()).toEqual([]);
    expect(currentNight(db, after(start, -DAY))).toBeUndefined();
  });

  it("takes the night's answers with it", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    addAnswer(db, nightId, addUser(db, { handle: "Ashgrove_Kell" }), "IN");
    addAnswer(db, nightId, addUser(db, { handle: "DustyManifest" }), "OUT");

    removeNight(db, nightId);

    expect(db.select().from(crewNightRsvps).all()).toEqual([]);
    expect(db.select().from(crewNights).all()).toEqual([]);
  });

  it("leaves another night and its answers as they were", () => {
    const db = createTestDb();
    const earlier = addNight(db, after(start, -7 * DAY));
    const nightId = addNight(db, start);
    const kell = addUser(db, { handle: "Ashgrove_Kell" });
    addAnswer(db, earlier, kell, "IN");
    addAnswer(db, nightId, kell, "IN");

    removeNight(db, nightId);

    expect(db.select().from(crewNights).all()).toMatchObject([{ id: earlier }]);
    expect(db.select().from(crewNightRsvps).all()).toMatchObject([
      { nightId: earlier, userId: kell.id },
    ]);
  });
});

describe("setDiscordMessageId", () => {
  /** A Discord snowflake: text, because it does not fit a JS number. */
  const MESSAGE = "1453219876543210987";

  it("stores the ID of the night's announcement in Discord", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);

    setDiscordMessageId(db, nightId, MESSAGE);

    expect(db.select().from(crewNights).all()).toMatchObject([
      { id: nightId, startsAt: start, discordMessageId: MESSAGE },
    ]);
  });

  it("leaves another night without one", () => {
    const db = createTestDb();
    const earlier = addNight(db, after(start, -7 * DAY));
    const nightId = addNight(db, start);

    setDiscordMessageId(db, nightId, MESSAGE);

    const night = (id: number) =>
      db
        .select()
        .from(crewNights)
        .all()
        .find((row) => row.id === id);
    expect(night(earlier)?.discordMessageId).toBeNull();
    expect(night(nightId)?.discordMessageId).toBe(MESSAGE);
  });
});

describe("setRsvp", () => {
  it("writes a member's answer with its source and time", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const kell = addUser(db, { handle: "Ashgrove_Kell" });
    const now = after(start, -DAY);

    const result = setRsvp(
      db,
      { nightId, discordId: kell.discordId, status: "IN", source: "SITE" },
      now,
    );

    // The night comes back with the answer: a reply in Discord names its start.
    expect(result).toMatchObject({ ok: true, night: { id: nightId, startsAt: start } });
    expect(db.select().from(crewNightRsvps).all()).toEqual([
      { nightId, userId: kell.id, status: "IN", source: "SITE", updatedAt: now },
    ]);
  });

  it("takes an affiliate's answer", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const owen = addUser(db, { handle: "DustyManifest", membership: "AFFILIATE" });

    const result = setRsvp(
      db,
      { nightId, discordId: owen.discordId, status: "OUT", source: "DISCORD" },
      after(start, -DAY),
    );

    expect(result).toMatchObject({ ok: true, night: { id: nightId, startsAt: start } });
    expect(db.select().from(crewNightRsvps).all()).toMatchObject([
      { userId: owen.id, status: "OUT", source: "DISCORD" },
    ]);
  });

  it("overwrites a member's earlier answer, leaving one row", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const { id: userId, discordId } = addUser(db, { handle: "Ashgrove_Kell" });
    const later = after(start, -DAY);
    setRsvp(db, { nightId, discordId, status: "IN", source: "SITE" }, after(start, -2 * DAY));

    const result = setRsvp(db, { nightId, discordId, status: "OUT", source: "DISCORD" }, later);

    expect(result).toMatchObject({ ok: true, night: { id: nightId, startsAt: start } });
    expect(db.select().from(crewNightRsvps).all()).toEqual([
      { nightId, userId, status: "OUT", source: "DISCORD", updatedAt: later },
    ]);
  });

  it("leaves another member's answer as it was", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const kell = addUser(db, { handle: "Ashgrove_Kell" });
    const jun = addUser(db, { handle: "Fennimore_J" });
    const first = after(start, -2 * DAY);
    setRsvp(db, { nightId, discordId: kell.discordId, status: "IN", source: "SITE" }, first);

    setRsvp(
      db,
      { nightId, discordId: jun.discordId, status: "OUT", source: "DISCORD" },
      after(start, -DAY),
    );

    const answers = db.select().from(crewNightRsvps).all();
    expect(answers).toHaveLength(2);
    expect(answers.find((answer) => answer.userId === kell.id)).toMatchObject({
      status: "IN",
      source: "SITE",
      updatedAt: first,
    });
  });

  it("returns not-member for an account no admin has linked, and writes nothing", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const tessa = addUser(db);

    const result = setRsvp(
      db,
      { nightId, discordId: tessa.discordId, status: "IN", source: "SITE" },
      after(start, -DAY),
    );

    expect(result).toEqual({ ok: false, error: "not-member" });
    expect(db.select().from(crewNightRsvps).all()).toEqual([]);
  });

  it("returns not-member for a Discord ID that has no row, and writes nothing", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);

    const result = setRsvp(
      db,
      { nightId, discordId: "123456789012345678", status: "IN", source: "DISCORD" },
      after(start, -DAY),
    );

    expect(result).toEqual({ ok: false, error: "not-member" });
    expect(db.select().from(crewNightRsvps).all()).toEqual([]);
  });

  it("returns over 4 hours after the night's start, and writes nothing", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const { discordId } = addUser(db, { handle: "Ashgrove_Kell" });

    const result = setRsvp(
      db,
      { nightId, discordId, status: "IN", source: "DISCORD" },
      after(start, 4 * HOUR),
    );

    expect(result).toEqual({ ok: false, error: "over" });
    expect(db.select().from(crewNightRsvps).all()).toEqual([]);
  });

  it("returns over for an earlier night while a later one is current", () => {
    const db = createTestDb();
    const earlier = addNight(db, after(start, -7 * DAY));
    addNight(db, start);
    const { discordId } = addUser(db, { handle: "Ashgrove_Kell" });

    const result = setRsvp(
      db,
      { nightId: earlier, discordId, status: "IN", source: "DISCORD" },
      after(start, -DAY),
    );

    expect(result).toEqual({ ok: false, error: "over" });
    expect(db.select().from(crewNightRsvps).all()).toEqual([]);
  });
});

describe("listIn", () => {
  it("holds the members who are in, each with their row ID, handle and Discord ID", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const kell = addUser(db, { handle: "Ashgrove_Kell" });
    addAnswer(db, nightId, kell, "IN");

    expect(listIn(db, nightId)).toEqual([
      { id: kell.id, rsiHandle: "Ashgrove_Kell", discordId: kell.discordId },
    ]);
  });

  it("leaves out a member who answered that they are out", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    addAnswer(db, nightId, addUser(db, { handle: "Ashgrove_Kell" }), "IN");
    addAnswer(db, nightId, addUser(db, { handle: "DustyManifest" }), "OUT");

    expect(listIn(db, nightId).map((member) => member.rsiHandle)).toEqual(["Ashgrove_Kell"]);
  });

  it("sorts by RSI handle, whatever its letter case", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    for (const handle of ["quillon_voss", "Fennimore_J", "ashgrove_kell", "Corvid_Halloran"]) {
      addAnswer(db, nightId, addUser(db, { handle }), "IN");
    }

    expect(listIn(db, nightId).map((member) => member.rsiHandle)).toEqual([
      "ashgrove_kell",
      "Corvid_Halloran",
      "Fennimore_J",
      "quillon_voss",
    ]);
  });

  it("drops a member who was unlinked after answering, and keeps their answer", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    const kell = addUser(db, { handle: "Ashgrove_Kell" });
    const jun = addUser(db, { handle: "Fennimore_J" });
    addAnswer(db, nightId, kell, "IN");
    addAnswer(db, nightId, jun, "IN");

    unlinkUser(db, kell.discordId);

    expect(listIn(db, nightId).map((member) => member.rsiHandle)).toEqual(["Fennimore_J"]);
    expect(db.select().from(crewNightRsvps).all()).toHaveLength(2);
  });

  it("leaves out the answers to another night", () => {
    const db = createTestDb();
    const earlier = addNight(db, after(start, -7 * DAY));
    const nightId = addNight(db, start);
    addAnswer(db, earlier, addUser(db, { handle: "Ashgrove_Kell" }), "IN");
    addAnswer(db, nightId, addUser(db, { handle: "Fennimore_J" }), "IN");

    expect(listIn(db, nightId).map((member) => member.rsiHandle)).toEqual(["Fennimore_J"]);
  });

  it("is empty when nobody is in", () => {
    const db = createTestDb();
    const nightId = addNight(db, start);
    addAnswer(db, nightId, addUser(db, { handle: "DustyManifest" }), "OUT");

    expect(listIn(db, nightId)).toEqual([]);
  });
});

describe("hostName", () => {
  /** The night under test, hosted by `host`. */
  const nightOf = (db: Db, host: User) => ({
    hostUserId: host.id,
    id: addNight(db, start, host.id),
  });

  it("is the RSI handle of a host who is a member", () => {
    const db = createTestDb();
    const host = addUser(db, { handle: "Ashgrove_Kell", name: "Kell Ashgrove" });

    expect(hostName(db, nightOf(db, host))).toBe("Ashgrove_Kell");
  });

  it("is an affiliate's RSI handle too", () => {
    const db = createTestDb();
    const host = addUser(db, { handle: "DustyManifest", membership: "AFFILIATE", name: "Owen" });

    expect(hostName(db, nightOf(db, host))).toBe("DustyManifest");
  });

  it("is the Discord name of a host no admin has linked", () => {
    const db = createTestDb();
    const host = addUser(db, { name: "Tessa Okoro" });

    expect(hostName(db, nightOf(db, host))).toBe("Tessa Okoro");
  });

  it("is the Discord name of a host who was unlinked, though the row keeps the handle", () => {
    const db = createTestDb();
    const host = addUser(db, { handle: "Ashgrove_Kell", name: "Kell Ashgrove" });
    const night = nightOf(db, host);

    unlinkUser(db, host.discordId);

    expect(hostName(db, night)).toBe("Kell Ashgrove");
  });
});
