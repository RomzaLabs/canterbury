import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isSigned } from "./signature";

/**
 * Discord cannot reach a test, so the test plays Discord: it makes a key pair
 * of its own and signs with the private half, as Discord does.
 */
const discord = generateKeyPairSync("ed25519");
const stranger = generateKeyPairSync("ed25519");

/** A public key as the developer portal shows it: its 32 bytes, in hex. */
const hex = (key: KeyObject) =>
  key.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");

/** The signature Discord sends for a request: over the timestamp, then the body. */
const signature = (timestamp: string, body: string, key = discord.privateKey) =>
  sign(null, Buffer.from(timestamp + body), key).toString("hex");

const PUBLIC_KEY = hex(discord.publicKey);
const TIMESTAMP = "1798340400";
const BODY = JSON.stringify({ type: 1 });

describe("isSigned", () => {
  it("is true for a request Discord signed", () => {
    expect(
      isSigned({
        publicKey: PUBLIC_KEY,
        signature: signature(TIMESTAMP, BODY),
        timestamp: TIMESTAMP,
        body: BODY,
      }),
    ).toBe(true);
  });

  it("is true for a signed body with letters outside ASCII", () => {
    const body = JSON.stringify({ message: { content: "I’m in // Fête" } });

    expect(
      isSigned({
        publicKey: PUBLIC_KEY,
        signature: signature(TIMESTAMP, body),
        timestamp: TIMESTAMP,
        body,
      }),
    ).toBe(true);
  });

  it("is false when the body is not the one that was signed", () => {
    expect(
      isSigned({
        publicKey: PUBLIC_KEY,
        signature: signature(TIMESTAMP, BODY),
        timestamp: TIMESTAMP,
        body: JSON.stringify({ type: 3 }),
      }),
    ).toBe(false);
  });

  it("is false when the timestamp is not the one that was signed", () => {
    expect(
      isSigned({
        publicKey: PUBLIC_KEY,
        signature: signature(TIMESTAMP, BODY),
        timestamp: "1798340401",
        body: BODY,
      }),
    ).toBe(false);
  });

  it("is false when someone else signed it", () => {
    expect(
      isSigned({
        publicKey: PUBLIC_KEY,
        signature: signature(TIMESTAMP, BODY, stranger.privateKey),
        timestamp: TIMESTAMP,
        body: BODY,
      }),
    ).toBe(false);
  });

  it.each([
    ["empty", ""],
    ["not hex", "z".repeat(128)],
    ["cut short", signature(TIMESTAMP, BODY).slice(0, 126)],
    ["followed by more", `${signature(TIMESTAMP, BODY)}00`],
  ])("is false when the signature is %s", (_, wrong) => {
    expect(
      isSigned({ publicKey: PUBLIC_KEY, signature: wrong, timestamp: TIMESTAMP, body: BODY }),
    ).toBe(false);
  });

  it.each([
    ["empty", ""],
    ["not hex", "not-a-key"],
    ["cut short", PUBLIC_KEY.slice(0, 62)],
    ["32 bytes that are no key", "ff".repeat(32)],
  ])("is false, and does not throw, when the public key is %s", (_, wrong) => {
    expect(
      isSigned({
        publicKey: wrong,
        signature: signature(TIMESTAMP, BODY),
        timestamp: TIMESTAMP,
        body: BODY,
      }),
    ).toBe(false);
  });
});
