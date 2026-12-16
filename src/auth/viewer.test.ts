import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { recordLogin } from "@/core/users";
import type { Db } from "@/db";
import { users } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { sealSession } from "./session";
import { findViewer } from "./viewer";

const SECRET = "a-session-secret-of-32-characters!";
const MARA = "123456789012345678";
const now = new Date("2026-12-16T12:00:00Z");

const secret = () => SECRET;

/** A database with Mara in it, logged in once and not linked. */
function dbWithMara(): Db {
  const db = createTestDb();
  recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);
  return db;
}

describe("findViewer", () => {
  it("finds nobody without a session cookie, and reads neither the secret nor the database", async () => {
    const neverSecret = () => {
      throw new Error("read the secret");
    };
    const neverDb = () => {
      throw new Error("opened the database");
    };

    expect(await findViewer(undefined, neverSecret, neverDb)).toBeUndefined();
    expect(await findViewer("", neverSecret, neverDb)).toBeUndefined();
  });

  it("finds a logged-in account that is not linked", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db)).toEqual({
      name: "Mara Lindqvist",
      member: false,
    });
  });

  it("finds a member", async () => {
    const db = dbWithMara();
    db.update(users)
      .set({ rsiHandle: "MaraL", membership: "AFFILIATE", linkedAt: now })
      .where(eq(users.discordId, MARA))
      .run();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db)).toEqual({
      name: "Mara Lindqvist",
      member: true,
    });
  });

  it("reads the row each time, so linking shows at the next call", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);
    expect((await findViewer(seal, secret, () => db))?.member).toBe(false);

    db.update(users)
      .set({ rsiHandle: "MaraL", membership: "MAIN", linkedAt: now })
      .where(eq(users.discordId, MARA))
      .run();

    expect((await findViewer(seal, secret, () => db))?.member).toBe(true);
  });

  it("counts a session whose row is missing as logged out", async () => {
    const db = createTestDb();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db)).toBeUndefined();
  });

  it("counts a bad seal as logged out without opening the database", async () => {
    const neverDb = () => {
      throw new Error("opened the database");
    };

    expect(await findViewer("not-a-seal", secret, neverDb)).toBeUndefined();
  });
});
