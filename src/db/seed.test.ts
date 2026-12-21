import { afterEach, describe, expect, it, vi } from "vitest";
import { currentNight, listIn } from "@/core/crew-nights";
import { findByDiscordId, listMembers, listUnlinked } from "@/core/users";
import type { Db } from "./index";
import { crewNightRsvps, crewNights, users } from "./schema";
import { seedCrewNight, seedUsers } from "./seed";
import { createTestDb } from "./test-db";

// A UTC instant and a whole second, so no test depends on the zone it runs in.
const now = new Date("2026-12-18T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("seedUsers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fills both of the admin page's lists", () => {
    const db = createTestDb();

    seedUsers(db, now);

    expect(listUnlinked(db, 25).length).toBeGreaterThan(1);
    expect(listMembers(db).length).toBeGreaterThan(1);
  });

  it("makes some members main and some affiliate", () => {
    const db = createTestDb();

    seedUsers(db, now);

    const kinds = listMembers(db).map((user) => user.membership);
    expect(kinds.filter((kind) => kind === "MAIN").length).toBeGreaterThan(1);
    expect(kinds.filter((kind) => kind === "AFFILIATE").length).toBeGreaterThan(1);
  });

  it("gives every member a handle of their own", () => {
    const db = createTestDb();

    seedUsers(db, now);

    const handles = listMembers(db).map((user) => user.rsiHandle?.toLowerCase());
    expect(handles.every(Boolean)).toBe(true);
    expect(new Set(handles).size).toBe(handles.length);
  });

  it("has one account in each list that never logged in", () => {
    const db = createTestDb();

    seedUsers(db, now);

    const neverLoggedIn = (list: ReturnType<typeof listMembers>) =>
      list.filter((user) => user.lastLoginAt === null && user.discordName === null);
    expect(neverLoggedIn(listUnlinked(db, 25))).toHaveLength(1);
    expect(neverLoggedIn(listMembers(db))).toHaveLength(1);
  });

  it("puts every login in the past", () => {
    const db = createTestDb();

    seedUsers(db, now);

    const logins = db
      .select()
      .from(users)
      .all()
      .flatMap((user) => (user.lastLoginAt ? [user.lastLoginAt.getTime()] : []));
    expect(Math.max(...logins)).toBeLessThanOrEqual(now.getTime());
  });

  it("adds nothing when it runs a second time", () => {
    const db = createTestDb();
    seedUsers(db, now);
    const before = db.select().from(users).all();

    seedUsers(db, new Date("2026-12-19T12:00:00Z"));

    expect(db.select().from(users).all()).toEqual(before);
  });

  it("leaves a real account's row as it was", () => {
    const db = createTestDb();
    db.insert(users)
      .values({ discordId: "123456789012345678", discordName: "Rommel", createdAt: now })
      .run();

    seedUsers(db, now);

    expect(
      db
        .select()
        .from(users)
        .all()
        .find((user) => user.discordName === "Rommel"),
    ).toMatchObject({ discordId: "123456789012345678", membership: "NONE" });
  });

  it("refuses to run in production, and writes nothing", () => {
    const db = createTestDb();
    vi.stubEnv("NODE_ENV", "production");

    expect(() => seedUsers(db, now)).toThrow(/production/);
    expect(db.select().from(users).all()).toEqual([]);
  });
});

describe("seedCrewNight", () => {
  const NO_ADMINS: ReadonlySet<string> = new Set();
  /** An admin who has logged in, so has a row. */
  const ROMMEL = "123456789012345678";
  /** An admin who has never logged in, so has no row. */
  const ABSENT = "234567890123456789";

  /** A database that already holds the fake accounts. */
  function withAccounts(): Db {
    const db = createTestDb();
    seedUsers(db, now);
    return db;
  }

  /** The handle of the account with this row ID. */
  const handleOf = (db: Db, userId: number) =>
    db
      .select()
      .from(users)
      .all()
      .find((user) => user.id === userId)?.rsiHandle;

  it("adds one night, 6 days ahead, and says that it did", () => {
    const db = withAccounts();

    const added = seedCrewNight(db, now, NO_ADMINS);

    expect(added).toBe(true);
    expect(db.select().from(crewNights).all()).toHaveLength(1);
    expect(currentNight(db, now)).toMatchObject({
      startsAt: new Date(now.getTime() + 6 * DAY),
      announcedAt: now,
    });
  });

  it("puts the design's four members in", () => {
    const db = withAccounts();

    seedCrewNight(db, now, NO_ADMINS);

    const night = currentNight(db, now);
    expect(listIn(db, night?.id ?? 0).map((member) => member.rsiHandle)).toEqual([
      "Ashgrove_Kell",
      "Corvid_Halloran",
      "Fennimore_J",
      "Quillon_Voss",
    ]);
  });

  it("has one member who answered that they are out", () => {
    const db = withAccounts();

    seedCrewNight(db, now, NO_ADMINS);

    const out = db
      .select()
      .from(crewNightRsvps)
      .all()
      .filter((answer) => answer.status === "OUT");
    expect(out.map((answer) => handleOf(db, answer.userId))).toEqual(["DustyManifest"]);
  });

  it("makes the first admin who has a row the host", () => {
    const db = withAccounts();
    db.insert(users).values({ discordId: ROMMEL, discordName: "Rommel", createdAt: now }).run();

    seedCrewNight(db, now, new Set([ABSENT, ROMMEL, "500000000000000002"]));

    expect(currentNight(db, now)?.hostUserId).toBe(findByDiscordId(db, ROMMEL)?.id);
  });

  it.each([
    ["there are no admins", NO_ADMINS],
    ["no admin has a row", new Set([ABSENT])],
  ])("makes Kell Ashgrove the host when %s", (_, adminIds) => {
    const db = withAccounts();

    seedCrewNight(db, now, adminIds);

    expect(handleOf(db, currentNight(db, now)?.hostUserId ?? 0)).toBe("Ashgrove_Kell");
  });

  it("adds nothing when it runs a second time, and says so", () => {
    const db = withAccounts();
    seedCrewNight(db, now, NO_ADMINS);
    const nights = db.select().from(crewNights).all();
    const answers = db.select().from(crewNightRsvps).all();

    const added = seedCrewNight(db, new Date(now.getTime() + DAY), NO_ADMINS);

    expect(added).toBe(false);
    expect(db.select().from(crewNights).all()).toEqual(nights);
    expect(db.select().from(crewNightRsvps).all()).toEqual(answers);
    expect(answers).toHaveLength(5);
  });
});
