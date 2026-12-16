import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  appUrl,
  AuthConfigError,
  discordClientId,
  discordClientSecret,
  secureCookies,
  sessionSecret,
} from "./config";

const GETTERS = [
  ["APP_URL", appUrl],
  ["DISCORD_CLIENT_ID", discordClientId],
  ["DISCORD_CLIENT_SECRET", discordClientSecret],
  ["SESSION_SECRET", sessionSecret],
] as const;

describe("the auth configuration", () => {
  beforeEach(() => {
    for (const [name] of GETTERS) vi.stubEnv(name, undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(GETTERS)("throws an error that names %s when it is not set", (name, getter) => {
    expect(getter).toThrow(AuthConfigError);
    expect(getter).toThrow(name);
  });

  it.each(GETTERS)("counts an empty %s as not set", (name, getter) => {
    // .env.example ships the variables with nothing after the equals sign.
    vi.stubEnv(name, "");
    expect(getter).toThrow(AuthConfigError);
  });

  it("reads each variable when it is asked for, not when the module loads", () => {
    vi.stubEnv("DISCORD_CLIENT_ID", "1234");
    vi.stubEnv("DISCORD_CLIENT_SECRET", "shh");
    vi.stubEnv("SESSION_SECRET", "a-session-secret-of-32-characters!");
    expect(discordClientId()).toBe("1234");
    expect(discordClientSecret()).toBe("shh");
    expect(sessionSecret()).toBe("a-session-secret-of-32-characters!");
  });

  it("gives APP_URL as an origin, whether or not it ends in a slash", () => {
    vi.stubEnv("APP_URL", "https://purnkleen.com");
    expect(appUrl().origin).toBe("https://purnkleen.com");
    vi.stubEnv("APP_URL", "http://localhost:3000/");
    expect(appUrl().origin).toBe("http://localhost:3000");
  });

  it("names APP_URL when it is not a URL", () => {
    vi.stubEnv("APP_URL", "purnkleen.com");
    expect(appUrl).toThrow(AuthConfigError);
    expect(appUrl).toThrow("APP_URL");
  });

  it("marks cookies Secure only when APP_URL is https", () => {
    vi.stubEnv("APP_URL", "https://purnkleen.com");
    expect(secureCookies()).toBe(true);
    vi.stubEnv("APP_URL", "http://localhost:3000");
    expect(secureCookies()).toBe(false);
  });
});
