/**
 * `pnpm db:seed`: adds the fake accounts in src/db/seed.ts to the local
 * database, so the admin page has people in it, and one crew night that some
 * of them have answered. Run `pnpm db:migrate` first.
 */
import { existsSync } from "node:fs";
import { parseAdminIds } from "@/core/admin";
import { getDb } from "@/db";
import { seedCrewNight, seedUsers } from "@/db/seed";

// tsx does not read .env on its own the way Next does.
if (existsSync(".env")) process.loadEnvFile(".env");

const db = getDb();
const now = new Date();

const added = seedUsers(db, now);
console.log(
  added === 0
    ? "The fake accounts were already there. Nothing was added."
    : `Added ${added} fake accounts to ${process.env.DATABASE_PATH}.`,
);

const night = seedCrewNight(db, now, parseAdminIds(process.env.ADMIN_DISCORD_IDS));
console.log(
  night
    ? "Added a crew night, 6 days from now."
    : "A crew night was already there. Nothing was added.",
);
