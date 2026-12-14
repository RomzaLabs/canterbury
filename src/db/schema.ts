import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Key/value settings for the app itself. It exists to prove the migration
 * pipeline end to end; the domain tables arrive with the features that need
 * them.
 */
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
