import { describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { findByDiscordId, recordLogin } from "./users";

const MARA = "123456789012345678";
const JONAS = "234567890123456789";

const firstSeen = new Date("2026-12-01T09:00:00Z");
const linked = new Date("2026-12-02T09:00:00Z");
const now = new Date("2026-12-16T12:00:00Z");

describe("recordLogin", () => {
  it("creates an unlinked row at the first login", () => {
    const db = createTestDb();

    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);

    expect(findByDiscordId(db, MARA)).toMatchObject({
      discordId: MARA,
      discordName: "Mara Lindqvist",
      rsiHandle: null,
      membership: "NONE",
      createdAt: now,
      lastLoginAt: now,
      linkedAt: null,
    });
  });

  it("updates the name and the login time at a later login", () => {
    const db = createTestDb();
    recordLogin(db, { discordId: MARA, discordName: "Mara" }, firstSeen);

    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);

    expect(findByDiscordId(db, MARA)).toMatchObject({
      discordName: "Mara Lindqvist",
      lastLoginAt: now,
    });
    expect(db.select().from(users).all()).toHaveLength(1);
  });

  it("keeps the handle and the membership at a later login", () => {
    const db = createTestDb();
    db.insert(users)
      .values({
        discordId: MARA,
        discordName: "Mara",
        rsiHandle: "MaraL",
        membership: "MAIN",
        createdAt: firstSeen,
        lastLoginAt: firstSeen,
        linkedAt: linked,
      })
      .run();
    const before = findByDiscordId(db, MARA);

    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);

    expect(findByDiscordId(db, MARA)).toMatchObject({
      id: before?.id,
      rsiHandle: "MaraL",
      membership: "MAIN",
      createdAt: firstSeen,
      linkedAt: linked,
    });
  });

  it("leaves every other account's row as it was", () => {
    const db = createTestDb();
    recordLogin(db, { discordId: JONAS, discordName: "Jonas" }, firstSeen);

    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);

    expect(findByDiscordId(db, JONAS)).toMatchObject({
      discordName: "Jonas",
      lastLoginAt: firstSeen,
    });
  });
});

describe("findByDiscordId", () => {
  it("returns the row of a known Discord account", () => {
    const db = createTestDb();
    db.insert(users)
      .values([
        { discordId: MARA, discordName: "Mara Lindqvist", createdAt: firstSeen },
        { discordId: JONAS, discordName: "Jonas", createdAt: firstSeen },
      ])
      .run();

    expect(findByDiscordId(db, JONAS)).toMatchObject({
      discordId: JONAS,
      discordName: "Jonas",
      membership: "NONE",
    });
  });

  it("returns undefined for an account that has no row", () => {
    const db = createTestDb();
    db.insert(users).values({ discordId: MARA, createdAt: firstSeen }).run();

    expect(findByDiscordId(db, JONAS)).toBeUndefined();
  });
});
