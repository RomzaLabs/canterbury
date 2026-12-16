import { describe, expect, it } from "vitest";
import { isMember } from "./membership";

describe("isMember", () => {
  it("says no for an account that is not linked", () => {
    expect(isMember({ membership: "NONE" })).toBe(false);
  });

  it("says no when there is no user", () => {
    expect(isMember(undefined)).toBe(false);
  });

  it("says yes for an affiliate", () => {
    expect(isMember({ membership: "AFFILIATE" })).toBe(true);
  });

  it("says yes for a main member", () => {
    expect(isMember({ membership: "MAIN" })).toBe(true);
  });
});
