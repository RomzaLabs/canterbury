import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Key/value settings for the app itself. It exists to prove the migration
 * pipeline end to end; the domain tables arrive with the features that need
 * them.
 */
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** `NONE` is a Discord account that no admin has linked to an RSI handle. */
export const MEMBERSHIPS = ["NONE", "AFFILIATE", "MAIN"] as const;
export type Membership = (typeof MEMBERSHIPS)[number];

/**
 * One row per Discord account that has logged in or that an admin has added.
 * The RSI org page is the source of truth for who is in Pur N' Kleen; this is
 * the hand-checked copy. Rows are never deleted: unlinking sets `membership`
 * back to `NONE` and keeps the handle.
 */
export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey(),
    /** The Discord snowflake. Text, because it does not fit a JS number. */
    discordId: text("discord_id").notNull().unique(),
    /** Null until the first login, for a row an admin added by ID. */
    discordName: text("discord_name"),
    rsiHandle: text("rsi_handle"),
    membership: text("membership", { enum: MEMBERSHIPS }).notNull().default("NONE"),
    // Stored as seconds, read as Date.
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    lastLoginAt: integer("last_login_at", { mode: "timestamp" }),
    linkedAt: integer("linked_at", { mode: "timestamp" }),
  },
  (table) => [
    check("users_membership_check", sql`${table.membership} in ('NONE', 'AFFILIATE', 'MAIN')`),
    // A handle belongs to one member at a time, whatever its letter case. An
    // unlinked row keeps its handle, and the handle can go to another account.
    uniqueIndex("users_member_handle_unique")
      .on(sql`lower(${table.rsiHandle})`)
      .where(sql`${table.membership} <> 'NONE'`),
  ],
);

export type User = typeof users.$inferSelect;
