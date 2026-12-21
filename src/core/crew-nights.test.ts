import { describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { crewNights, users } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { currentNight, lastNight } from "./crew-nights";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Every time is a UTC instant and a whole second: the columns store seconds,
// and no test depends on the zone it runs in.
const firstSeen = new Date("2026-12-01T09:00:00Z");
/** When the night under test starts. */
const start = new Date("2026-12-27T03:00:00Z");

/** The instant `ms` after `date`; before it when `ms` is negative. */
const after = (date: Date, ms: number) => new Date(date.getTime() + ms);

/** Adds an account and returns its row ID. Each gets a Discord ID of its own. */
function addUser(db: Db): number {
  const count = db.select().from(users).all().length;
  const discordId = `5${String(count).padStart(17, "0")}`;
  return db.insert(users).values({ discordId, createdAt: firstSeen }).returning().get().id;
}

/**
 * Adds a night straight into the table, past the rules of `announceNight`,
 * and returns its row ID. Announced a week before it starts.
 */
function addNight(db: Db, startsAt: Date, hostUserId = addUser(db)): number {
  return db
    .insert(crewNights)
    .values({ startsAt, hostUserId, announcedAt: after(startsAt, -7 * DAY) })
    .returning()
    .get().id;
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
