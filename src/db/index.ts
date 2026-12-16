import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

// Kept on globalThis so dev hot reloads reuse the one connection.
const globalForDb = globalThis as typeof globalThis & { __canterburyDb?: Db };

/**
 * Opens the database file at `path` with the settings every connection needs.
 * The app goes through `getDb()`; tests pass `:memory:`.
 */
export function openDb(path: string): Db {
  const sqlite = new Database(path);
  // WAL is what Litestream replicates. The timeout lets a write wait out a
  // Litestream checkpoint instead of failing with SQLITE_BUSY.
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.pragma("foreign_keys = ON");

  return drizzle(sqlite, { schema });
}

/**
 * The database connection, opened on first use so that importing this module
 * (as `next build` does) needs neither the env var nor the file.
 */
export function getDb(): Db {
  return (globalForDb.__canterburyDb ??= openDb(databasePath()));
}

function databasePath(): string {
  const path = process.env.DATABASE_PATH;
  if (!path) {
    throw new Error("DATABASE_PATH is not set. Copy .env.example to .env.");
  }
  return path;
}

export { schema };
