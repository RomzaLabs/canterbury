import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { getDb } from "./index";

/** Applies every migration in ./drizzle that the database has not seen yet. */
export function runMigrations(): void {
  migrate(getDb(), { migrationsFolder: path.join(process.cwd(), "drizzle") });
}
