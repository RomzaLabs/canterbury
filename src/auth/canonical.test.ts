import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "./canonical";

const PRODUCTION = new URL("https://purnkleen.com");
const LOCAL = new URL("http://localhost:3000");

describe("the canonical host check", () => {
  it("sends nobody anywhere on the canonical host", () => {
    expect(canonicalRedirect("purnkleen.com", "/auth/login", PRODUCTION)).toBeUndefined();
    expect(canonicalRedirect("localhost:3000", "/auth/login", LOCAL)).toBeUndefined();
  });

  it("ignores letter case in the host", () => {
    expect(canonicalRedirect("PurNKleen.com", "/auth/login", PRODUCTION)).toBeUndefined();
  });

  it.each(["www.purnkleen.com", "purnkleen.fly.dev"])(
    "sends %s to the same path on the canonical host",
    (host) => {
      expect(canonicalRedirect(host, "/auth/login", PRODUCTION)?.href).toBe(
        "https://purnkleen.com/auth/login",
      );
    },
  );

  it("keeps the query string", () => {
    expect(
      canonicalRedirect("www.purnkleen.com", "/auth/login?from=footer", PRODUCTION)?.href,
    ).toBe("https://purnkleen.com/auth/login?from=footer");
  });

  it("counts another port as another host", () => {
    expect(canonicalRedirect("localhost:3001", "/auth/login", LOCAL)?.href).toBe(
      "http://localhost:3000/auth/login",
    );
  });

  it("stays put when the request names no host, so it can never loop", () => {
    expect(canonicalRedirect(null, "/auth/login", PRODUCTION)).toBeUndefined();
  });

  it("cannot be steered to another site by the path", () => {
    expect(canonicalRedirect("www.purnkleen.com", "//evil.example/x", PRODUCTION)?.origin).toBe(
      "https://purnkleen.com",
    );
  });
});
