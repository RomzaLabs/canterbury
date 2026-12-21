import { describe, expect, it } from "vitest";
import type { Db } from "./index";
import { crewNightRsvps, crewNights, users } from "./schema";
import { createTestDb } from "./test-db";

const createdAt = new Date("2026-12-16T12:00:00Z");
const startsAt = new Date("2026-12-27T03:00:00Z");

/** Adds an account and returns its row ID. */
function addUser(db: Db, discordId: string): number {
  return db.insert(users).values({ discordId, createdAt }).returning().get().id;
}

/** Adds a night that this account hosts and returns its row ID. */
function addNight(db: Db, hostUserId: number): number {
  return db
    .insert(crewNights)
    .values({ startsAt, hostUserId, announcedAt: createdAt })
    .returning()
    .get().id;
}

describe("users", () => {
  it("refuses two members with the same handle in different letter case", () => {
    const db = createTestDb();
    db.insert(users)
      .values({ discordId: "100", rsiHandle: "MaraL", membership: "MAIN", createdAt })
      .run();

    const second = () =>
      db
        .insert(users)
        .values({ discordId: "200", rsiHandle: "maral", membership: "AFFILIATE", createdAt })
        .run();

    expect(second).toThrow(/UNIQUE constraint failed/);
  });

  it("accepts a member and an unlinked row with the same handle", () => {
    const db = createTestDb();
    db.insert(users)
      .values({ discordId: "100", rsiHandle: "MaraL", membership: "NONE", createdAt })
      .run();

    db.insert(users)
      .values({ discordId: "200", rsiHandle: "MaraL", membership: "MAIN", createdAt })
      .run();

    expect(db.select().from(users).all()).toHaveLength(2);
  });

  it("refuses a membership outside NONE, AFFILIATE and MAIN", () => {
    const db = createTestDb();

    // The cast gets past the column's type, as the sqlite3 shell would.
    const insert = () =>
      db
        .insert(users)
        .values({ discordId: "100", membership: "BOSS" as never, createdAt })
        .run();

    expect(insert).toThrow(/CHECK constraint failed/);
  });
});

describe("crew_nights", () => {
  it("refuses a night whose host has no row", () => {
    const db = createTestDb();

    expect(() => addNight(db, 99)).toThrow(/FOREIGN KEY constraint failed/);
  });
});

describe("crew_night_rsvps", () => {
  it("refuses an answer to a night that has no row", () => {
    const db = createTestDb();
    const userId = addUser(db, "100");

    const insert = () =>
      db
        .insert(crewNightRsvps)
        .values({ nightId: 99, userId, status: "IN", source: "SITE", updatedAt: createdAt })
        .run();

    expect(insert).toThrow(/FOREIGN KEY constraint failed/);
  });

  it("refuses an answer from an account that has no row", () => {
    const db = createTestDb();
    const nightId = addNight(db, addUser(db, "100"));

    const insert = () =>
      db
        .insert(crewNightRsvps)
        .values({ nightId, userId: 99, status: "IN", source: "SITE", updatedAt: createdAt })
        .run();

    expect(insert).toThrow(/FOREIGN KEY constraint failed/);
  });

  it("refuses a status outside IN and OUT", () => {
    const db = createTestDb();
    const userId = addUser(db, "100");
    const nightId = addNight(db, userId);

    // The cast gets past the column's type, as the sqlite3 shell would.
    const insert = () =>
      db
        .insert(crewNightRsvps)
        .values({
          nightId,
          userId,
          status: "MAYBE" as never,
          source: "SITE",
          updatedAt: createdAt,
        })
        .run();

    expect(insert).toThrow(/CHECK constraint failed/);
  });

  it("refuses a source outside SITE and DISCORD", () => {
    const db = createTestDb();
    const userId = addUser(db, "100");
    const nightId = addNight(db, userId);

    const insert = () =>
      db
        .insert(crewNightRsvps)
        .values({
          nightId,
          userId,
          status: "IN",
          source: "EMAIL" as never,
          updatedAt: createdAt,
        })
        .run();

    expect(insert).toThrow(/CHECK constraint failed/);
  });

  it("refuses a second row for the same member and night", () => {
    const db = createTestDb();
    const userId = addUser(db, "100");
    const nightId = addNight(db, userId);
    const answer = { nightId, userId, source: "SITE", updatedAt: createdAt } as const;
    db.insert(crewNightRsvps)
      .values({ ...answer, status: "IN" })
      .run();

    const second = () =>
      db
        .insert(crewNightRsvps)
        .values({ ...answer, status: "OUT" })
        .run();

    expect(second).toThrow(/UNIQUE constraint failed/);
  });
});
