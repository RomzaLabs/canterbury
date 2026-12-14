import { describe, expect, it } from "vitest";
import { ORG_NAME } from "./index";

describe("core", () => {
  it("names the co-op", () => {
    expect(ORG_NAME).toBe("Pur N' Kleen");
  });
});
