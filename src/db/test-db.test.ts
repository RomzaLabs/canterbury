import { describe, expect, it } from "vitest";
import { meta } from "./schema";
import { createTestDb } from "./test-db";

describe("createTestDb", () => {
  it("opens a database that the real migrations have built", () => {
    const db = createTestDb();

    expect(db.select().from(meta).all()).toEqual([]);
  });

  it("gives each caller a database of its own", () => {
    const first = createTestDb();
    first.insert(meta).values({ key: "greeting", value: "hello" }).run();

    const second = createTestDb();

    expect(second.select().from(meta).all()).toEqual([]);
  });
});
