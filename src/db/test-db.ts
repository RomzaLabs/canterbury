import { openDb, type Db } from "./index";
import { runMigrations } from "./migrate";

/**
 * A new, empty in-memory database built by the real migrations, so a test
 * runs against the schema that production has. For tests only.
 */
export function createTestDb(): Db {
  const db = openDb(":memory:");
  runMigrations(db);
  return db;
}
