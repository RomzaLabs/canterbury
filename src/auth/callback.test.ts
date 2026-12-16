import { describe, expect, it } from "vitest";
import { checkCallback } from "./callback";

const params = (query: string) => new URLSearchParams(query);

describe("the callback state check", () => {
  it("passes with a code and a matching state", () => {
    expect(checkCallback(params("code=abc123&state=s3cret"), "s3cret")).toEqual({
      ok: true,
      code: "abc123",
    });
  });

  it("fails when the visitor cancels on Discord", () => {
    const query = "error=access_denied&error_description=The+resource+owner+denied&state=s3cret";
    expect(checkCallback(params(query), "s3cret")).toEqual({ ok: false });
  });

  it("fails on an error even when a code came with it", () => {
    expect(checkCallback(params("error=server_error&code=abc123&state=s3cret"), "s3cret")).toEqual({
      ok: false,
    });
  });

  it("fails without a code", () => {
    expect(checkCallback(params("state=s3cret"), "s3cret")).toEqual({ ok: false });
    expect(checkCallback(params("code=&state=s3cret"), "s3cret")).toEqual({ ok: false });
  });

  it("fails when the state does not match the stored one", () => {
    expect(checkCallback(params("code=abc123&state=other"), "s3cret")).toEqual({ ok: false });
    expect(checkCallback(params("code=abc123"), "s3cret")).toEqual({ ok: false });
  });

  it("fails when no state was stored", () => {
    expect(checkCallback(params("code=abc123&state=s3cret"), undefined)).toEqual({ ok: false });
    // An empty cookie and an empty parameter must not count as a match.
    expect(checkCallback(params("code=abc123&state="), "")).toEqual({ ok: false });
  });
});
