/**
 * `pnpm db:seed`: adds the fake accounts in src/db/seed.ts to the local
 * database, so the admin page has people in it. Run `pnpm db:migrate` first.
 */
import { existsSync } from "node:fs";
import { getDb } from "@/db";
import { seedUsers } from "@/db/seed";

// tsx does not read .env on its own the way Next does.
if (existsSync(".env")) process.loadEnvFile(".env");

const added = seedUsers(getDb(), new Date());
console.log(
  added === 0
    ? "The fake accounts were already there. Nothing was added."
    : `Added ${added} fake accounts to ${process.env.DATABASE_PATH}.`,
);
