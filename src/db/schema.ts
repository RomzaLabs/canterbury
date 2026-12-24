import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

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

/**
 * One row per crew night an admin has announced. A night is current until 4
 * hours after its start; `src/core/crew-nights.ts` holds that rule. Past
 * nights stay. The one row that is ever deleted is a night whose post to
 * Discord failed, seconds after it was announced.
 */
export const crewNights = sqliteTable("crew_nights", {
  id: integer("id").primaryKey(),
  startsAt: integer("starts_at", { mode: "timestamp" }).notNull(),
  /** The admin who announced it. */
  hostUserId: integer("host_user_id")
    .notNull()
    .references(() => users.id),
  announcedAt: integer("announced_at", { mode: "timestamp" }).notNull(),
  /** Set when the bot's post to Discord succeeds. */
  discordMessageId: text("discord_message_id"),
});

export type CrewNight = typeof crewNights.$inferSelect;

export const RSVP_STATUSES = ["IN", "OUT"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

/** Where an answer came from: the website or a button in Discord. */
export const RSVP_SOURCES = ["SITE", "DISCORD"] as const;
export type RsvpSource = (typeof RSVP_SOURCES)[number];

/**
 * One row per member per night: their latest answer. A new answer overwrites
 * the old one, and `OUT` keeps its row, so "answered no" differs from "has not
 * answered".
 */
export const crewNightRsvps = sqliteTable(
  "crew_night_rsvps",
  {
    nightId: integer("night_id")
      .notNull()
      .references(() => crewNights.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    status: text("status", { enum: RSVP_STATUSES }).notNull(),
    source: text("source", { enum: RSVP_SOURCES }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.nightId, table.userId] }),
    check("crew_night_rsvps_status_check", sql`${table.status} in ('IN', 'OUT')`),
    check("crew_night_rsvps_source_check", sql`${table.source} in ('SITE', 'DISCORD')`),
  ],
);
