import { createPublicKey, verify } from "node:crypto";

/**
 * The check that a request came from Discord. Discord signs every interaction
 * with the application's Ed25519 key: the signature covers the timestamp
 * header followed by the body, byte for byte as it was sent. Discord's
 * reference: https://docs.discord.com/developers/interactions/overview
 */

/**
 * What stands before the 32 bytes of an Ed25519 public key in the wrapping
 * Node reads a key from (SPKI, as DER). The portal shows the 32 bytes alone.
 */
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** `Buffer.from(…, "hex")` stops without a word at a character that is not hex. */
const KEY = /^[0-9a-f]{64}$/i;
const SIGNATURE = /^[0-9a-f]{128}$/i;

/**
 * Whether `signature` is the application's signature of this timestamp and
 * body. The key and the signature are in hex, as the portal shows the one and
 * the `X-Signature-Ed25519` header carries the other.
 *
 * False for anything that cannot be read as a key or a signature. Never
 * throws: the caller answers 401 either way.
 */
export function isSigned(request: {
  publicKey: string;
  signature: string;
  timestamp: string;
  body: string;
}): boolean {
  if (!KEY.test(request.publicKey) || !SIGNATURE.test(request.signature)) return false;

  try {
    const key = createPublicKey({
      key: Buffer.concat([SPKI_PREFIX, Buffer.from(request.publicKey, "hex")]),
      format: "der",
      type: "spki",
    });
    return verify(
      null,
      Buffer.from(request.timestamp + request.body),
      key,
      Buffer.from(request.signature, "hex"),
    );
  } catch {
    return false;
  }
}
