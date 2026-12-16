import { sealData } from "iron-session";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readSession, sealSession } from "./session";

const SECRET = "a-session-secret-of-32-characters!";
const OTHER_SECRET = "another-secret-of-32-characters!!!";
const DISCORD_ID = "133959356424257536";
const DAY_MS = 24 * 60 * 60 * 1000;

describe("the session seal", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads back the Discord ID it sealed", async () => {
    const seal = await sealSession(DISCORD_ID, SECRET);
    expect(seal).not.toContain(DISCORD_ID);
    expect(await readSession(seal, SECRET)).toBe(DISCORD_ID);
  });

  it("still reads a seal that is 29 days old", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const seal = await sealSession(DISCORD_ID, SECRET);
    vi.setSystemTime(Date.now() + 29 * DAY_MS);
    expect(await readSession(seal, SECRET)).toBe(DISCORD_ID);
  });

  it("reads a tampered value as logged out", async () => {
    const seal = await sealSession(DISCORD_ID, SECRET);
    const middle = Math.floor(seal.length / 2);
    const swapped = seal[middle] === "A" ? "B" : "A";
    const tampered = seal.slice(0, middle) + swapped + seal.slice(middle + 1);
    expect(await readSession(tampered, SECRET)).toBeUndefined();
  });

  it("reads a value that is not a seal as logged out", async () => {
    expect(await readSession("not-a-seal", SECRET)).toBeUndefined();
    expect(await readSession("", SECRET)).toBeUndefined();
  });

  it("reads a seal made with another secret as logged out", async () => {
    const seal = await sealSession(DISCORD_ID, OTHER_SECRET);
    expect(await readSession(seal, SECRET)).toBeUndefined();
  });

  it("reads a seal that is 31 days old as logged out", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const seal = await sealSession(DISCORD_ID, SECRET);
    vi.setSystemTime(Date.now() + 31 * DAY_MS);
    expect(await readSession(seal, SECRET)).toBeUndefined();
  });

  it("reads a seal that holds no Discord ID as logged out", async () => {
    const seal = await sealData({ userId: 7 }, { password: SECRET });
    expect(await readSession(seal, SECRET)).toBeUndefined();
  });
});
