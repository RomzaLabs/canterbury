import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { botSettings, contactId, publicKey } from "./config";

const TOKEN = "the-bot-token";
const CHANNEL = "133959356424257536";

describe("the bot's settings", () => {
  beforeEach(() => {
    vi.stubEnv("DISCORD_BOT_TOKEN", TOKEN);
    vi.stubEnv("DISCORD_CHANNEL_ID", CHANNEL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe.each(["development", "production"])("in %s", (mode) => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", mode);
    });

    it("are the token and the channel when both are set", () => {
      expect(botSettings()).toEqual({ token: TOKEN, channelId: CHANNEL });
    });

    it.each([
      ["not set", undefined],
      ["empty, as .env.example ships it", ""],
    ])("are unset when the token is set and the channel is %s", (_, channel) => {
      vi.stubEnv("DISCORD_CHANNEL_ID", channel);

      expect(botSettings()).toBe("unset");
    });
  });

  describe.each([
    ["not set", undefined],
    ["empty, as .env.example ships it", ""],
  ])("when the token is %s", (_, token) => {
    beforeEach(() => {
      vi.stubEnv("DISCORD_BOT_TOKEN", token);
    });

    it("are off outside production: there is no bot to post with", () => {
      vi.stubEnv("NODE_ENV", "development");

      expect(botSettings()).toBe("off");
    });

    it("are off outside production with no channel either", () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DISCORD_CHANNEL_ID", undefined);

      expect(botSettings()).toBe("off");
    });

    it("are unset in production, where a night must reach Discord", () => {
      vi.stubEnv("NODE_ENV", "production");

      expect(botSettings()).toBe("unset");
    });
  });

  it("are read when they are asked for, not when the module loads", () => {
    vi.stubEnv("DISCORD_BOT_TOKEN", "another-token");

    expect(botSettings()).toEqual({ token: "another-token", channelId: CHANNEL });
  });
});

describe("the application's public key", () => {
  const KEY = "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c";

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is the variable's value", () => {
    vi.stubEnv("DISCORD_PUBLIC_KEY", KEY);

    expect(publicKey()).toBe(KEY);
  });

  it.each([
    ["not set", undefined],
    ["empty, as .env.example ships it", ""],
  ])("is undefined when the variable is %s", (_, value) => {
    vi.stubEnv("DISCORD_PUBLIC_KEY", value);

    expect(publicKey()).toBeUndefined();
  });

  it("is read when it is asked for, not when the module loads", () => {
    vi.stubEnv("DISCORD_PUBLIC_KEY", KEY);
    publicKey();
    vi.stubEnv("DISCORD_PUBLIC_KEY", "another-key");

    expect(publicKey()).toBe("another-key");
  });
});

describe("the admin a reply sends people to", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is the one admin, when there is one", () => {
    vi.stubEnv("ADMIN_DISCORD_IDS", "100000000000000001");

    expect(contactId()).toBe("100000000000000001");
  });

  it("is the first admin in the list, when there are more", () => {
    vi.stubEnv("ADMIN_DISCORD_IDS", " 100000000000000001, 300000000000000003");

    expect(contactId()).toBe("100000000000000001");
  });

  it.each([
    ["not set", undefined],
    ["empty, as .env.example ships it", ""],
  ])("is undefined when the admin list is %s", (_, value) => {
    vi.stubEnv("ADMIN_DISCORD_IDS", value);

    expect(contactId()).toBeUndefined();
  });
});
