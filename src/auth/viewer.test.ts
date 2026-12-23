import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { findByDiscordId, recordLogin } from "@/core/users";
import type { Db } from "@/db";
import { users } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { sealSession } from "./session";
import { findViewer } from "./viewer";

const SECRET = "a-session-secret-of-32-characters!";
const MARA = "123456789012345678";
const JONAS = "234567890123456789";
const now = new Date("2026-12-16T12:00:00Z");

const secret = () => SECRET;
const noAdmins = () => new Set<string>();

/** A database with Mara in it, logged in once and not linked. */
function dbWithMara(): Db {
  const db = createTestDb();
  recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);
  return db;
}

/** The ID of Mara's `users` row. */
const maraRowId = (db: Db) => findByDiscordId(db, MARA)?.id;

describe("findViewer", () => {
  it("finds nobody without a session cookie, and reads no secret, database or admin list", async () => {
    const neverSecret = () => {
      throw new Error("read the secret");
    };
    const neverDb = () => {
      throw new Error("opened the database");
    };
    const neverAdmins = () => {
      throw new Error("read the admin list");
    };

    expect(await findViewer(undefined, neverSecret, neverDb, neverAdmins)).toBeUndefined();
    expect(await findViewer("", neverSecret, neverDb, neverAdmins)).toBeUndefined();
  });

  it("finds a logged-in account that is not linked", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db, noAdmins)).toEqual({
      userId: maraRowId(db),
      name: "Mara Lindqvist",
      member: false,
      admin: false,
    });
  });

  it("finds a member", async () => {
    const db = dbWithMara();
    db.update(users)
      .set({ rsiHandle: "MaraL", membership: "AFFILIATE", linkedAt: now })
      .where(eq(users.discordId, MARA))
      .run();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db, noAdmins)).toEqual({
      userId: maraRowId(db),
      name: "Mara Lindqvist",
      member: true,
      admin: false,
    });
  });

  it("finds an admin, who need not be a member", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);

    expect(
      await findViewer(
        seal,
        secret,
        () => db,
        () => new Set([MARA]),
      ),
    ).toEqual({
      userId: maraRowId(db),
      name: "Mara Lindqvist",
      member: false,
      admin: true,
    });
  });

  it("knows each account by its own row", async () => {
    const db = dbWithMara();
    recordLogin(db, { discordId: JONAS, discordName: "Jonas Weller" }, now);
    const seal = await sealSession(JONAS, SECRET);

    const viewer = await findViewer(seal, secret, () => db, noAdmins);

    expect(viewer?.userId).toBe(findByDiscordId(db, JONAS)?.id);
    expect(viewer?.userId).not.toBe(maraRowId(db));
  });

  it("does not make an admin of an account the list leaves out", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);

    const viewer = await findViewer(
      seal,
      secret,
      () => db,
      () => new Set([JONAS]),
    );

    expect(viewer?.admin).toBe(false);
  });

  it("reads the row each time, so linking shows at the next call", async () => {
    const db = dbWithMara();
    const seal = await sealSession(MARA, SECRET);
    expect((await findViewer(seal, secret, () => db, noAdmins))?.member).toBe(false);

    db.update(users)
      .set({ rsiHandle: "MaraL", membership: "MAIN", linkedAt: now })
      .where(eq(users.discordId, MARA))
      .run();

    expect((await findViewer(seal, secret, () => db, noAdmins))?.member).toBe(true);
  });

  it("counts a session whose row is missing as logged out", async () => {
    const db = createTestDb();
    const seal = await sealSession(MARA, SECRET);

    expect(await findViewer(seal, secret, () => db, noAdmins)).toBeUndefined();
  });

  it("counts a bad seal as logged out without opening the database", async () => {
    const neverDb = () => {
      throw new Error("opened the database");
    };

    expect(await findViewer("not-a-seal", secret, neverDb, noAdmins)).toBeUndefined();
  });
});
