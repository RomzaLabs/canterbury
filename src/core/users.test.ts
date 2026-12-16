import { describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { findByDiscordId } from "./users";

const MARA = "123456789012345678";
const JONAS = "234567890123456789";

const firstSeen = new Date("2026-12-01T09:00:00Z");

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
