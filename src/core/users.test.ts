import { describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { users, type Membership } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import {
  addByDiscordId,
  findByDiscordId,
  linkUser,
  listMembers,
  listUnlinked,
  recordLogin,
  setMembership,
  unlinkUser,
} from "./users";

const MARA = "123456789012345678";
const JONAS = "234567890123456789";

const firstSeen = new Date("2026-12-01T09:00:00Z");
const linked = new Date("2026-12-02T09:00:00Z");
const now = new Date("2026-12-16T12:00:00Z");

/** Minutes after `firstSeen`, for login times that differ. */
const minutes = (n: number) => new Date(firstSeen.getTime() + n * 60_000);

/**
 * Adds a row as an admin or a login would leave it, and returns its Discord
 * ID. Each gets an ID of its own.
 */
function addUser(
  db: Db,
  row: { name: string; handle?: string; membership?: Membership; lastLoginAt?: Date },
): string {
  const count = db.select().from(users).all().length;
  const discordId = `5${String(count).padStart(17, "0")}`;
  db.insert(users)
    .values({
      discordId,
      discordName: row.name,
      rsiHandle: row.handle,
      membership: row.membership ?? "NONE",
      createdAt: firstSeen,
      lastLoginAt: row.lastLoginAt,
      linkedAt: row.membership === undefined ? undefined : linked,
    })
    .run();
  return discordId;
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

describe("linkUser", () => {
  it("sets the handle, the membership and when it was linked", () => {
    const db = createTestDb();
    const tessa = addUser(db, { name: "Tessa", lastLoginAt: minutes(1) });

    const result = linkUser(
      db,
      { discordId: tessa, handle: "Tess_Okoro", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: true, user: { discordId: tessa, rsiHandle: "Tess_Okoro" } });
    expect(findByDiscordId(db, tessa)).toMatchObject({
      discordName: "Tessa",
      rsiHandle: "Tess_Okoro",
      membership: "AFFILIATE",
      linkedAt: now,
      lastLoginAt: minutes(1),
    });
  });

  it("links as a main member when asked to", () => {
    const db = createTestDb();
    const tessa = addUser(db, { name: "Tessa" });

    linkUser(db, { discordId: tessa, handle: "Tess_Okoro", membership: "MAIN" }, now);

    expect(findByDiscordId(db, tessa)?.membership).toBe("MAIN");
  });

  it("trims the handle", () => {
    const db = createTestDb();
    const tessa = addUser(db, { name: "Tessa" });

    linkUser(db, { discordId: tessa, handle: "  Tess_Okoro\t", membership: "AFFILIATE" }, now);

    expect(findByDiscordId(db, tessa)?.rsiHandle).toBe("Tess_Okoro");
  });

  it.each(["", "   "])("returns empty for the blank handle %j and links nobody", (handle) => {
    const db = createTestDb();
    const tessa = addUser(db, { name: "Tessa" });

    const result = linkUser(db, { discordId: tessa, handle, membership: "AFFILIATE" }, now);

    expect(result).toEqual({ ok: false, error: "empty" });
    expect(findByDiscordId(db, tessa)).toMatchObject({ membership: "NONE", rsiHandle: null });
  });

  it("returns taken, with the holder, for a handle another member has", () => {
    const db = createTestDb();
    const mara = addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });
    const tessa = addUser(db, { name: "Tessa" });

    const result = linkUser(
      db,
      { discordId: tessa, handle: "Corvid_Halloran", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({
      ok: false,
      error: "taken",
      holder: { discordId: mara, discordName: "Mara" },
    });
    expect(findByDiscordId(db, tessa)).toMatchObject({ membership: "NONE", rsiHandle: null });
  });

  it("returns taken whatever the letter case", () => {
    const db = createTestDb();
    addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });
    const tessa = addUser(db, { name: "Tessa" });

    const result = linkUser(
      db,
      { discordId: tessa, handle: "corvid_HALLORAN", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: false, error: "taken" });
  });

  it("links a handle that only an unlinked account has kept", () => {
    const db = createTestDb();
    addUser(db, { name: "Mara", handle: "Corvid_Halloran" });
    const tessa = addUser(db, { name: "Tessa" });

    const result = linkUser(
      db,
      { discordId: tessa, handle: "Corvid_Halloran", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: true });
    expect(findByDiscordId(db, tessa)?.membership).toBe("AFFILIATE");
  });

  it("links the same account again, with its own handle in another letter case", () => {
    const db = createTestDb();
    const mara = addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });

    const result = linkUser(
      db,
      { discordId: mara, handle: "corvid_halloran", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: true });
    expect(findByDiscordId(db, mara)).toMatchObject({
      rsiHandle: "corvid_halloran",
      membership: "AFFILIATE",
      linkedAt: now,
    });
  });

  it("returns missing for an account that has no row, and adds none", () => {
    const db = createTestDb();

    const result = linkUser(db, { discordId: MARA, handle: "MaraL", membership: "MAIN" }, now);

    expect(result).toEqual({ ok: false, error: "missing" });
    expect(db.select().from(users).all()).toEqual([]);
  });

  it("leaves every other account as it was", () => {
    const db = createTestDb();
    const mara = addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });
    const tessa = addUser(db, { name: "Tessa" });

    linkUser(db, { discordId: tessa, handle: "Tess_Okoro", membership: "AFFILIATE" }, now);

    expect(findByDiscordId(db, mara)).toMatchObject({
      rsiHandle: "Corvid_Halloran",
      membership: "MAIN",
      linkedAt: linked,
    });
  });
});

describe("unlinkUser", () => {
  it("removes member status and keeps the row and its handle", () => {
    const db = createTestDb();
    const mara = addUser(db, {
      name: "Mara",
      handle: "Corvid_Halloran",
      membership: "MAIN",
      lastLoginAt: minutes(5),
    });

    unlinkUser(db, mara);

    expect(findByDiscordId(db, mara)).toMatchObject({
      discordName: "Mara",
      rsiHandle: "Corvid_Halloran",
      membership: "NONE",
      lastLoginAt: minutes(5),
    });
    expect(db.select().from(users).all()).toHaveLength(1);
  });

  it("frees the handle for someone else", () => {
    const db = createTestDb();
    const mara = addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });
    const tessa = addUser(db, { name: "Tessa" });

    unlinkUser(db, mara);
    const result = linkUser(
      db,
      { discordId: tessa, handle: "Corvid_Halloran", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: true });
    expect(listMembers(db).map((user) => user.discordName)).toEqual(["Tessa"]);
  });

  it("leaves every other member as they were", () => {
    const db = createTestDb();
    const mara = addUser(db, { name: "Mara", handle: "Corvid_Halloran", membership: "MAIN" });
    const kell = addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });

    unlinkUser(db, mara);

    expect(findByDiscordId(db, kell)?.membership).toBe("MAIN");
  });
});

describe("setMembership", () => {
  it("makes a main member an affiliate, and an affiliate a main member", () => {
    const db = createTestDb();
    const kell = addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });
    const owen = addUser(db, { name: "Owen", handle: "DustyManifest", membership: "AFFILIATE" });

    setMembership(db, kell, "AFFILIATE");
    setMembership(db, owen, "MAIN");

    expect(findByDiscordId(db, kell)?.membership).toBe("AFFILIATE");
    expect(findByDiscordId(db, owen)?.membership).toBe("MAIN");
  });

  it("keeps the handle and when the member was linked", () => {
    const db = createTestDb();
    const kell = addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });

    setMembership(db, kell, "AFFILIATE");

    expect(findByDiscordId(db, kell)).toMatchObject({
      rsiHandle: "Ashgrove_Kell",
      linkedAt: linked,
    });
  });

  it("leaves every other member as they were", () => {
    const db = createTestDb();
    const kell = addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });
    const jun = addUser(db, { name: "Jun", handle: "Fennimore_J", membership: "MAIN" });

    setMembership(db, kell, "AFFILIATE");

    expect(findByDiscordId(db, jun)?.membership).toBe("MAIN");
  });

  it("does not make a member of an unlinked account", () => {
    const db = createTestDb();
    const tessa = addUser(db, { name: "Tessa" });

    setMembership(db, tessa, "MAIN");

    expect(findByDiscordId(db, tessa)?.membership).toBe("NONE");
  });
});

describe("addByDiscordId", () => {
  it("creates a member who has no name yet and has never logged in", () => {
    const db = createTestDb();

    const result = addByDiscordId(
      db,
      { discordId: MARA, handle: "Corvid_Halloran", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: true, user: { discordId: MARA } });
    expect(findByDiscordId(db, MARA)).toMatchObject({
      discordName: null,
      rsiHandle: "Corvid_Halloran",
      membership: "AFFILIATE",
      createdAt: now,
      lastLoginAt: null,
      linkedAt: now,
    });
  });

  it("links the row of an account that has already logged in, and adds none", () => {
    const db = createTestDb();
    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, firstSeen);

    addByDiscordId(db, { discordId: MARA, handle: "Corvid_Halloran", membership: "MAIN" }, now);

    expect(db.select().from(users).all()).toHaveLength(1);
    expect(findByDiscordId(db, MARA)).toMatchObject({
      discordName: "Mara Lindqvist",
      rsiHandle: "Corvid_Halloran",
      membership: "MAIN",
      createdAt: firstSeen,
      lastLoginAt: firstSeen,
    });
  });

  it("trims the handle", () => {
    const db = createTestDb();

    addByDiscordId(db, { discordId: MARA, handle: " Corvid_Halloran ", membership: "MAIN" }, now);

    expect(findByDiscordId(db, MARA)?.rsiHandle).toBe("Corvid_Halloran");
  });

  it.each([
    ["17 digits", "12345678901234567"],
    ["20 digits", "12345678901234567890"],
  ])("takes an ID of %s", (_, discordId) => {
    const db = createTestDb();

    const result = addByDiscordId(db, { discordId, handle: "MaraL", membership: "MAIN" }, now);

    expect(result).toMatchObject({ ok: true });
  });

  it.each([
    ["16 digits", "1234567890123456"],
    ["21 digits", "123456789012345678901"],
    ["a letter among the digits", "12345678901234567a"],
    ["a space after the digits", "123456789012345678 "],
    ["nothing", ""],
  ])("returns bad-id for %s and adds no row", (_, discordId) => {
    const db = createTestDb();

    const result = addByDiscordId(db, { discordId, handle: "MaraL", membership: "MAIN" }, now);

    expect(result).toEqual({ ok: false, error: "bad-id" });
    expect(db.select().from(users).all()).toEqual([]);
  });

  it("returns empty for a blank handle and adds no row", () => {
    const db = createTestDb();

    const result = addByDiscordId(db, { discordId: MARA, handle: " ", membership: "MAIN" }, now);

    expect(result).toEqual({ ok: false, error: "empty" });
    expect(db.select().from(users).all()).toEqual([]);
  });

  it("returns taken, with the holder, for another member's handle and adds no row", () => {
    const db = createTestDb();
    const kell = addUser(db, { name: "Kell", handle: "Ashgrove_Kell", membership: "MAIN" });

    const result = addByDiscordId(
      db,
      { discordId: MARA, handle: "ashgrove_kell", membership: "AFFILIATE" },
      now,
    );

    expect(result).toMatchObject({ ok: false, error: "taken", holder: { discordId: kell } });
    expect(findByDiscordId(db, MARA)).toBeUndefined();
  });

  it("lets a later login fill the name and keep the membership", () => {
    const db = createTestDb();
    addByDiscordId(db, { discordId: MARA, handle: "Corvid_Halloran", membership: "MAIN" }, linked);

    recordLogin(db, { discordId: MARA, discordName: "Mara Lindqvist" }, now);

    expect(db.select().from(users).all()).toHaveLength(1);
    expect(findByDiscordId(db, MARA)).toMatchObject({
      discordName: "Mara Lindqvist",
      rsiHandle: "Corvid_Halloran",
      membership: "MAIN",
      lastLoginAt: now,
      linkedAt: linked,
    });
  });
});
