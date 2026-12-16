import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { getDb, type Db } from "./index";

/**
 * Applies every migration in ./drizzle that the database has not seen yet.
 * The app's own database unless another is given.
 */
export function runMigrations(db: Db = getDb()): void {
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}
