import { describe, expect, it } from "vitest";
import { users } from "./schema";
import { createTestDb } from "./test-db";

const createdAt = new Date("2026-12-16T12:00:00Z");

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
