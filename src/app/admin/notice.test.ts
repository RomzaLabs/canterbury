import { describe, expect, it } from "vitest";
import { users, type Membership } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import { ADD_FORM, noticeUrl, readNotice, resolveNotice, type Notice } from "./notice";

const TESSA = "1187345920441128963";
const MARA = "500000000000000002";
/** An account an admin added by ID: it has no name until its first login. */
const ADDED = "733000111222333444";

/** What the page is given for an address: its query string as Next hands it over. */
const queryOf = (url: string) =>
  Object.fromEntries(new URL(url, "http://localhost:3000").searchParams);

describe("noticeUrl and readNotice", () => {
  it.each<[string, Notice]>([
    ["an account was linked", { kind: "linked", discordId: TESSA }],
    [
      "a row's handle was blank",
      { kind: "error", error: "empty", target: TESSA, id: "", handle: "" },
    ],
    [
      "a row's handle is taken",
      { kind: "error", error: "taken", target: TESSA, id: "", handle: "Corvid_Halloran" },
    ],
    [
      "the add form's handle was blank",
      { kind: "error", error: "empty", target: ADD_FORM, id: "733000111222333444", handle: "" },
    ],
    [
      "the add form's handle is taken",
      {
        kind: "error",
        error: "taken",
        target: ADD_FORM,
        id: "733000111222333444",
        handle: "Corvid_Halloran",
      },
    ],
    [
      "the add form's ID is wrong",
      { kind: "error", error: "bad-id", target: ADD_FORM, id: "12ab", handle: "Corvid_Halloran" },
    ],
    [
      "the add form's ID is wrong and both fields were blank",
      { kind: "error", error: "bad-id", target: ADD_FORM, id: "", handle: "" },
    ],
  ])("carries that %s to the admin page and back", (_, notice) => {
    const url = noticeUrl(notice);

    expect(url).toMatch(/^\/admin\?/);
    expect(readNotice(queryOf(url))).toEqual(notice);
  });

  it("carries a typed handle whatever characters it has", () => {
    const notice: Notice = {
      kind: "error",
      error: "taken",
      target: TESSA,
      id: "",
      handle: "a b&c=d#e?f/é",
    };

    expect(readNotice(queryOf(noticeUrl(notice)))).toEqual(notice);
  });

  it("names the linked account by its Discord ID and nothing else", () => {
    expect(noticeUrl({ kind: "linked", discordId: TESSA })).toBe(`/admin?linked=${TESSA}`);
  });
});

describe("readNotice", () => {
  it("is nothing for the plain admin page", () => {
    expect(readNotice({})).toBeUndefined();
  });

  it("ignores parameters it does not know", () => {
    expect(readNotice({ utm_source: "discord" })).toBeUndefined();
    expect(readNotice({ linked: TESSA, utm_source: "discord" })).toEqual({
      kind: "linked",
      discordId: TESSA,
    });
  });

  it.each([
    ["an error it does not know", { error: "nonsense", for: TESSA }],
    ["an error that belongs nowhere", { error: "empty" }],
    ["a taken handle that is not given", { error: "taken", for: TESSA }],
    ["a wrong ID on a row, which has no ID field", { error: "bad-id", for: TESSA, id: "12ab" }],
    ["a blank linked account", { linked: "" }],
    ["a parameter given twice", { linked: [TESSA, "902214467310592041"] }],
    ["an error given twice", { error: ["empty", "taken"], for: TESSA }],
  ])("is nothing for %s", (_, query) => {
    expect(readNotice(query)).toBeUndefined();
  });
});

describe("resolveNotice", () => {
  /** A database with one row per person given. */
  function dbWith(
    ...people: Array<{ id: string; name?: string; handle?: string; membership?: Membership }>
  ) {
    const db = createTestDb();
    for (const person of people) {
      db.insert(users)
        .values({
          discordId: person.id,
          discordName: person.name,
          rsiHandle: person.handle,
          membership: person.membership ?? "NONE",
          createdAt: new Date("2026-12-01T09:00:00Z"),
        })
        .run();
    }
    return db;
  }

  const TESSA_LINKED = {
    id: TESSA,
    name: "Tessa Okoro",
    handle: "Tess_Okoro",
    membership: "AFFILIATE",
  } as const;
  const MARA_LINKED = {
    id: MARA,
    name: "Mara Lindqvist",
    handle: "Corvid_Halloran",
    membership: "MAIN",
  } as const;

  it("is nothing without a notice", () => {
    expect(resolveNotice(dbWith(TESSA_LINKED), undefined)).toBeUndefined();
  });

  describe("an account was linked", () => {
    const notice: Notice = { kind: "linked", discordId: TESSA };

    it("gives the member's name, handle and membership as they are now", () => {
      expect(resolveNotice(dbWith(TESSA_LINKED), notice)).toEqual({
        kind: "linked",
        name: "Tessa Okoro",
        handle: "Tess_Okoro",
        membership: "AFFILIATE",
      });
    });

    it("gives the ID as the name of a member who never logged in", () => {
      const db = dbWith({ id: ADDED, handle: "Saltmarsh_Ito", membership: "MAIN" });

      expect(resolveNotice(db, { kind: "linked", discordId: ADDED })).toEqual({
        kind: "linked",
        name: `ID ${ADDED}`,
        handle: "Saltmarsh_Ito",
        membership: "MAIN",
      });
    });

    it("is nothing once the account is unlinked again", () => {
      const db = dbWith({ id: TESSA, name: "Tessa Okoro", handle: "Tess_Okoro" });

      expect(resolveNotice(db, notice)).toBeUndefined();
    });

    it("is nothing for an account that has no row", () => {
      expect(resolveNotice(dbWith(), notice)).toBeUndefined();
    });
  });

  describe("a handle is taken", () => {
    const notice: Notice = {
      kind: "error",
      error: "taken",
      target: TESSA,
      id: "",
      handle: "corvid_halloran",
    };

    it("adds the name of the member who holds it, whatever the letter case", () => {
      expect(
        resolveNotice(dbWith(MARA_LINKED, { id: TESSA, name: "Tessa Okoro" }), notice),
      ).toEqual({ ...notice, holder: "Mara Lindqvist" });
    });

    it("gives the ID as the name of a holder who never logged in", () => {
      const db = dbWith({ id: ADDED, handle: "Corvid_Halloran", membership: "MAIN" });

      expect(resolveNotice(db, notice)).toEqual({ ...notice, holder: `ID ${ADDED}` });
    });

    it("is nothing once no member holds the handle", () => {
      const db = dbWith({ id: MARA, name: "Mara Lindqvist", handle: "Corvid_Halloran" });

      expect(resolveNotice(db, notice)).toBeUndefined();
    });
  });

  it.each<[string, Notice]>([
    ["a blank handle", { kind: "error", error: "empty", target: TESSA, id: "", handle: "" }],
    [
      "a wrong ID",
      { kind: "error", error: "bad-id", target: ADD_FORM, id: "12ab", handle: "Tess_Okoro" },
    ],
  ])("passes %s through as it is", (_, notice) => {
    expect(resolveNotice(dbWith(), notice)).toEqual(notice);
  });
});
