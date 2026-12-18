import { afterEach, describe, expect, it, vi } from "vitest";
import { listMembers, listUnlinked } from "@/core/users";
import { users } from "./schema";
import { seedUsers } from "./seed";
import { createTestDb } from "./test-db";

const now = new Date("2026-12-18T12:00:00Z");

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
