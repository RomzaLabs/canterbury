import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { createMessage, deleteMessage } from "./messages";

const BOT = { token: "the-bot-token", channelId: "133959356424257536" };
const HOST = "100000000000000001";

const MESSAGE = {
  content: `**Crew night** // <t:1798340400:F> (<t:1798340400:R>)\nHost: <@${HOST}>`,
  mentions: [HOST],
  buttons: [{ label: "Open purnkleen.com", url: "https://purnkleen.com" }],
};

/** The ID Discord gives the new message: a snowflake, as a string. */
const POSTED = "1453219876543210987";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** A fetch that answers with this response, and records the call. */
const fetchAnswering = (response: Response) => vi.fn<typeof fetch>(async () => response);

/** A fetch that never answers. It gives up only when its request is aborted. */
const fetchHanging = () =>
  vi.fn<typeof fetch>(
    (_, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      }),
  );

describe("createMessage", () => {
  let logged: MockInstance<typeof console.error>;

  beforeEach(() => {
    // A failed post logs one line. Kept out of the test output, and read below.
    logged = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("answers with the ID of the message Discord made", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED, channel_id: BOT.channelId }));

    expect(await createMessage(BOT, MESSAGE, fetcher)).toBe(POSTED);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(logged).not.toHaveBeenCalled();
  });

  it("posts to the channel's messages, on version 10 of Discord's API", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://discord.com/api/v10/channels/133959356424257536/messages");
    expect(init?.method).toBe("POST");
  });

  it("sends the token as a bot's, in a header and nowhere else", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bot the-bot-token");
    expect(String(url)).not.toContain(BOT.token);
    expect(String(init?.body)).not.toContain(BOT.token);
  });

  it("says it sends JSON, and names itself as Discord asks a bot to", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    // Discord's format: DiscordBot ($url, $versionNumber).
    expect(headers.get("User-Agent")).toMatch(/^DiscordBot \(https:\/\/purnkleen\.com, \S+\)$/);
  });

  it("sends the content as it was given", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(body.content).toBe(MESSAGE.content);
  });

  it("lets the message mention the listed people, and nobody else", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    // An empty `parse` turns off @everyone, roles and anyone the content names.
    expect(body.allowed_mentions).toEqual({ parse: [], users: [HOST] });
  });

  it("sends a button that opens an address as a link button", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    await createMessage(BOT, MESSAGE, fetcher);

    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(body.components).toEqual([
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Open purnkleen.com", url: "https://purnkleen.com" },
        ],
      },
    ]);
  });

  it("sends a button that can be pressed with its style and its ID, and no address", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    const buttons = [
      { label: "I’m in", style: "success", customId: "rsvp:in:7" },
      { label: "Can’t make it", style: "secondary", customId: "rsvp:out:7" },
    ] as const;
    await createMessage(BOT, { ...MESSAGE, buttons: [...buttons] }, fetcher);

    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    // Discord's numbers: 3 is the green Success style and 2 the grey Secondary.
    expect(body.components[0].components).toEqual([
      { type: 2, style: 3, label: "I’m in", custom_id: "rsvp:in:7" },
      { type: 2, style: 2, label: "Can’t make it", custom_id: "rsvp:out:7" },
    ]);
  });

  it("sends every button in one row, in the order it was given", async () => {
    const fetcher = fetchAnswering(json({ id: POSTED }));
    const buttons = [
      { label: "I’m in", style: "success", customId: "rsvp:in:7" } as const,
      ...MESSAGE.buttons,
    ];
    await createMessage(BOT, { ...MESSAGE, buttons }, fetcher);

    const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(body.components).toHaveLength(1);
    expect(body.components[0].components.map((button: { label: string }) => button.label)).toEqual([
      "I’m in",
      "Open purnkleen.com",
    ]);
  });

  describe("given a message with no buttons", () => {
    const PING = {
      content: `Crew night starts <t:1798340400:R>. <@${HOST}>`,
      mentions: [HOST],
      buttons: [],
    };

    it("sends no row of buttons", async () => {
      const fetcher = fetchAnswering(json({ id: POSTED }));
      await createMessage(BOT, PING, fetcher);

      const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
      expect(body.components).toBeUndefined();
    });

    it("still sends the content, and lets it mention the listed people alone", async () => {
      const fetcher = fetchAnswering(json({ id: POSTED }));

      expect(await createMessage(BOT, PING, fetcher)).toBe(POSTED);

      const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
      expect(body.content).toBe(PING.content);
      expect(body.allowed_mentions).toEqual({ parse: [], users: [HOST] });
    });
  });

  it.each([
    ["the token is wrong", 401],
    ["the bot may not post in the channel", 403],
    ["there is no such channel", 404],
    ["the bot is posting too fast", 429],
    ["Discord is broken", 500],
  ])("posts nothing it can name when %s", async (_, status) => {
    const fetcher = fetchAnswering(json({ message: "refused", code: 0 }, status));

    expect(await createMessage(BOT, MESSAGE, fetcher)).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no ID", { channel_id: BOT.channelId }],
    ["an ID that is not a snowflake", { id: "../messages" }],
    ["a numeric ID, which would lose digits", { id: 1453219876543211000 }],
  ])("posts nothing it can name when the answer has %s", async (_, answer) => {
    expect(await createMessage(BOT, MESSAGE, fetchAnswering(json(answer)))).toBeUndefined();
  });

  it("posts nothing it can name when the answer is not JSON", async () => {
    const fetcher = fetchAnswering(new Response("<html>502 Bad Gateway</html>"));

    expect(await createMessage(BOT, MESSAGE, fetcher)).toBeUndefined();
  });

  it("posts nothing when Discord cannot be reached", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await createMessage(BOT, MESSAGE, fetcher)).toBeUndefined();
  });

  it("gives up when Discord has not answered within 5 seconds, and not before", async () => {
    vi.useFakeTimers();
    let answer: string | undefined | "waiting" = "waiting";
    void createMessage(BOT, MESSAGE, fetchHanging()).then((id) => {
      answer = id;
    });

    await vi.advanceTimersByTimeAsync(4999);
    expect(answer).toBe("waiting");

    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toBeUndefined();
  });

  it("logs one line for a post that failed", async () => {
    await createMessage(BOT, MESSAGE, fetchAnswering(json({ message: "401: Unauthorized" }, 401)));

    expect(logged).toHaveBeenCalledTimes(1);
    expect(String(logged.mock.calls[0][0])).toContain("401");
  });

  it("never logs the token, however the post fails", async () => {
    const failures = [
      fetchAnswering(json({ message: "401: Unauthorized", code: 0 }, 401)),
      fetchAnswering(json({ id: "not-a-snowflake" })),
      fetchAnswering(new Response("<html>502 Bad Gateway</html>")),
      vi.fn<typeof fetch>(async () => {
        throw new TypeError("fetch failed");
      }),
    ];
    for (const fetcher of failures) await createMessage(BOT, MESSAGE, fetcher);

    expect(logged).toHaveBeenCalledTimes(failures.length);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(BOT.token);
  });
});

describe("deleteMessage", () => {
  /** What Discord answers when it has deleted a message: nothing at all. */
  const deleted = () => new Response(null, { status: 204 });

  let logged: MockInstance<typeof console.error>;

  beforeEach(() => {
    // A failed delete logs one line. Kept out of the test output, and read below.
    logged = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("says the message is gone once Discord has deleted it", async () => {
    const fetcher = fetchAnswering(deleted());

    expect(await deleteMessage(BOT, POSTED, fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(logged).not.toHaveBeenCalled();
  });

  it("deletes that message in the channel, on version 10 of Discord's API", async () => {
    const fetcher = fetchAnswering(deleted());
    await deleteMessage(BOT, POSTED, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe(
      "https://discord.com/api/v10/channels/133959356424257536/messages/1453219876543210987",
    );
    expect(init?.method).toBe("DELETE");
    expect(init?.body).toBeUndefined();
  });

  it("sends the token as a bot's, in a header and nowhere else", async () => {
    const fetcher = fetchAnswering(deleted());
    await deleteMessage(BOT, POSTED, fetcher);

    const [url, init] = fetcher.mock.calls[0];
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bot the-bot-token");
    expect(String(url)).not.toContain(BOT.token);
  });

  it("names itself as Discord asks a bot to", async () => {
    const fetcher = fetchAnswering(deleted());
    await deleteMessage(BOT, POSTED, fetcher);

    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.get("User-Agent")).toMatch(/^DiscordBot \(https:\/\/purnkleen\.com, \S+\)$/);
  });

  it("counts a message that is already gone as deleted", async () => {
    const fetcher = fetchAnswering(json({ message: "Unknown Message", code: 10008 }, 404));

    expect(await deleteMessage(BOT, POSTED, fetcher)).toBe(true);
    expect(logged).not.toHaveBeenCalled();
  });

  it.each([
    ["the token is wrong", 401],
    ["the bot may not delete in the channel", 403],
    ["the bot is asking too fast", 429],
    ["Discord is broken", 500],
  ])("says the message is still there when %s", async (_, status) => {
    const fetcher = fetchAnswering(json({ message: "refused", code: 0 }, status));

    expect(await deleteMessage(BOT, POSTED, fetcher)).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("says the message is still there when Discord cannot be reached", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await deleteMessage(BOT, POSTED, fetcher)).toBe(false);
  });

  it("gives up when Discord has not answered within 5 seconds, and not before", async () => {
    vi.useFakeTimers();
    let answer: boolean | "waiting" = "waiting";
    void deleteMessage(BOT, POSTED, fetchHanging()).then((gone) => {
      answer = gone;
    });

    await vi.advanceTimersByTimeAsync(4999);
    expect(answer).toBe("waiting");

    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toBe(false);
  });

  it("logs one line for a delete that failed", async () => {
    await deleteMessage(BOT, POSTED, fetchAnswering(json({ message: "Missing Access" }, 403)));

    expect(logged).toHaveBeenCalledTimes(1);
    expect(String(logged.mock.calls[0][0])).toMatch(/^discord delete: .*403/);
  });

  it("never logs the token, however the delete fails", async () => {
    const failures = [
      fetchAnswering(json({ message: "401: Unauthorized", code: 0 }, 401)),
      vi.fn<typeof fetch>(async () => {
        throw new TypeError("fetch failed");
      }),
    ];
    for (const fetcher of failures) await deleteMessage(BOT, POSTED, fetcher);

    expect(logged).toHaveBeenCalledTimes(failures.length);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(BOT.token);
  });
});
