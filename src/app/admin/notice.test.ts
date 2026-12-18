import { describe, expect, it } from "vitest";
import { ADD_FORM, noticeUrl, readNotice, type Notice } from "./notice";

const TESSA = "1187345920441128963";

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
