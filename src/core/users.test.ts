import { describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { users, type Membership } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { findByDiscordId, listMembers, listUnlinked, recordLogin } from "./users";

const MARA = "123456789012345678";
const JONAS = "234567890123456789";

const firstSeen = new Date("2026-12-01T09:00:00Z");
const linked = new Date("2026-12-02T09:00:00Z");
const now = new Date("2026-12-16T12:00:00Z");

/** Minutes after `firstSeen`, for login times that differ. */
const minutes = (n: number) => new Date(firstSeen.getTime() + n * 60_000);

/** Adds a row as an admin or a login would leave it. Each gets a Discord ID of its own. */
function addUser(
  db: Db,
  row: { name: string; handle?: string; membership?: Membership; lastLoginAt?: Date },
): void {
  const count = db.select().from(users).all().length;
  db.insert(users)
    .values({
      discordId: `5${String(count).padStart(17, "0")}`,
      discordName: row.name,
      rsiHandle: row.handle,
      membership: row.membership ?? "NONE",
      createdAt: firstSeen,
      lastLoginAt: row.lastLoginAt,
    })
    .run();
}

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

describe("listUnlinked", () => {
  it("holds the accounts no admin has linked, and no member", () => {
    const db = createTestDb();
    addUser(db, { name: "Tessa", lastLoginAt: minutes(1) });
    addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });
    addUser(db, { name: "Owen", handle: "DustyManifest", membership: "AFFILIATE" });
    addUser(db, { name: "Deshawn", lastLoginAt: minutes(2) });

    const names = listUnlinked(db, 25).map((user) => user.discordName);

    expect(names.sort()).toEqual(["Deshawn", "Tessa"]);
  });

  it("includes an unlinked account that kept its handle", () => {
    const db = createTestDb();
    addUser(db, { name: "Mara", handle: "Corvid_Halloran", lastLoginAt: minutes(1) });

    expect(listUnlinked(db, 25)).toHaveLength(1);
  });

  it("puts the newest login first", () => {
    const db = createTestDb();
    addUser(db, { name: "Second", lastLoginAt: minutes(20) });
    addUser(db, { name: "Third", lastLoginAt: minutes(10) });
    addUser(db, { name: "First", lastLoginAt: minutes(30) });

    expect(listUnlinked(db, 25).map((user) => user.discordName)).toEqual([
      "First",
      "Second",
      "Third",
    ]);
  });

  it("puts an account that never logged in last", () => {
    const db = createTestDb();
    addUser(db, { name: "Added by ID" });
    addUser(db, { name: "Logged in long ago", lastLoginAt: minutes(1) });
    addUser(db, { name: "Logged in lately", lastLoginAt: minutes(90) });

    expect(listUnlinked(db, 25).map((user) => user.discordName)).toEqual([
      "Logged in lately",
      "Logged in long ago",
      "Added by ID",
    ]);
  });

  it("stops at the limit, keeping the newest logins", () => {
    const db = createTestDb();
    for (let n = 1; n <= 30; n++) addUser(db, { name: `Login ${n}`, lastLoginAt: minutes(n) });

    const listed = listUnlinked(db, 25);

    expect(listed).toHaveLength(25);
    expect(listed[0].discordName).toBe("Login 30");
    expect(listed[24].discordName).toBe("Login 6");
  });

  it("is empty when nobody is waiting", () => {
    const db = createTestDb();
    addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });

    expect(listUnlinked(db, 25)).toEqual([]);
  });
});

describe("listMembers", () => {
  it("holds every main member and affiliate, and nobody unlinked", () => {
    const db = createTestDb();
    addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });
    addUser(db, { name: "Tessa", lastLoginAt: minutes(1) });
    addUser(db, { name: "Owen", handle: "DustyManifest", membership: "AFFILIATE" });
    addUser(db, { name: "Mara", handle: "Corvid_Halloran" });

    expect(listMembers(db).map((user) => [user.discordName, user.membership])).toEqual([
      ["Kell", "MAIN"],
      ["Owen", "AFFILIATE"],
    ]);
  });

  it("sorts by RSI handle", () => {
    const db = createTestDb();
    addUser(db, { name: "Hiro", handle: "Saltmarsh_Ito", membership: "AFFILIATE" });
    addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });
    addUser(db, { name: "Jun", handle: "Fennimore_J", membership: "MAIN" });

    expect(listMembers(db).map((user) => user.rsiHandle)).toEqual([
      "Ashgrove_Kell",
      "Fennimore_J",
      "Saltmarsh_Ito",
    ]);
  });

  it("ignores letter case when it sorts", () => {
    const db = createTestDb();
    addUser(db, { name: "Hiro", handle: "saltmarsh_ito", membership: "AFFILIATE" });
    addUser(db, { name: "Annika", handle: "Quillon_Voss", membership: "MAIN" });
    addUser(db, { name: "Kell", handle: "ashgrove_kell", membership: "MAIN" });
    addUser(db, { name: "Owen", handle: "DustyManifest", membership: "AFFILIATE" });

    expect(listMembers(db).map((user) => user.rsiHandle)).toEqual([
      "ashgrove_kell",
      "DustyManifest",
      "Quillon_Voss",
      "saltmarsh_ito",
    ]);
  });

  it("lists more than the unlinked list's 25", () => {
    const db = createTestDb();
    for (let n = 1; n <= 30; n++) {
      addUser(db, { name: `Member ${n}`, handle: `Handle_${n}`, membership: "MAIN" });
    }

    expect(listMembers(db)).toHaveLength(30);
  });

  it("is empty when nobody is linked", () => {
    const db = createTestDb();
    addUser(db, { name: "Tessa", lastLoginAt: minutes(1) });

    expect(listMembers(db)).toEqual([]);
  });
});
