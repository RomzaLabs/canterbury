/**
 * Runs once when the server process starts. In production that is where
 * migrations are applied, so a deploy never serves a schema it was not built
 * for. In development run `pnpm db:migrate` yourself.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { runMigrations } = await import("./db/migrate");
    runMigrations();
  }
}
