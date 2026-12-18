import { describe, expect, it } from "vitest";
import { isAdminSession } from "./admin-gate";
import { sealSession } from "./session";

const SECRET = "a-session-secret-of-32-characters!";
const MARA = "123456789012345678";
const JONAS = "234567890123456789";

const secret = () => SECRET;
const admins = () => new Set([MARA]);

describe("isAdminSession", () => {
  it("passes the session of a listed admin", async () => {
    const seal = await sealSession(MARA, SECRET);

    expect(await isAdminSession(seal, secret, admins)).toBe(true);
  });

  it("stops a visitor with no session cookie, and reads neither the secret nor the admin list", async () => {
    const neverSecret = () => {
      throw new Error("read the secret");
    };
    const neverAdmins = () => {
      throw new Error("read the admin list");
    };

    expect(await isAdminSession(undefined, neverSecret, neverAdmins)).toBe(false);
    expect(await isAdminSession("", neverSecret, neverAdmins)).toBe(false);
  });

  it("stops a logged-in account the list leaves out", async () => {
    const seal = await sealSession(JONAS, SECRET);

    expect(await isAdminSession(seal, secret, admins)).toBe(false);
  });

  it("stops everyone when the list is empty", async () => {
    const seal = await sealSession(MARA, SECRET);

    expect(await isAdminSession(seal, secret, () => new Set())).toBe(false);
  });

  it("stops a value that is not a seal", async () => {
    expect(await isAdminSession("not-a-seal", secret, admins)).toBe(false);
  });

  it("stops an admin's session sealed with another secret", async () => {
    const seal = await sealSession(MARA, "another-session-secret-32-chars!!");

    expect(await isAdminSession(seal, secret, admins)).toBe(false);
  });
});
