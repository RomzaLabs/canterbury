import { describe, expect, it } from "vitest";
import { isAdmin, parseAdminIds } from "./admin";

const MARA = "123456789012345678";
const JONAS = "234567890123456789";

describe("parseAdminIds", () => {
  it("reads a comma-separated list", () => {
    expect([...parseAdminIds(`${MARA},${JONAS}`)]).toEqual([MARA, JONAS]);
  });

  it("tolerates spaces and empty entries", () => {
    expect([...parseAdminIds(` ${MARA} , ,${JONAS},`)]).toEqual([MARA, JONAS]);
  });

  it("reads an unset variable as no admins", () => {
    expect(parseAdminIds(undefined).size).toBe(0);
  });

  it("reads an empty variable as no admins", () => {
    expect(parseAdminIds("").size).toBe(0);
  });
});

describe("isAdmin", () => {
  it("says yes for an ID on the list", () => {
    expect(isAdmin(JONAS, parseAdminIds(`${MARA}, ${JONAS}`))).toBe(true);
  });

  it("says no for an ID that is not on the list", () => {
    expect(isAdmin(JONAS, parseAdminIds(MARA))).toBe(false);
  });

  it("says no for an ID that is a prefix of an admin's ID", () => {
    expect(isAdmin(MARA.slice(0, 17), parseAdminIds(MARA))).toBe(false);
  });

  it("says no to everyone when the variable is unset", () => {
    expect(isAdmin(MARA, parseAdminIds(undefined))).toBe(false);
  });

  it("says no for an empty ID when the list has empty entries", () => {
    expect(isAdmin("", parseAdminIds(`${MARA},,`))).toBe(false);
  });
});
