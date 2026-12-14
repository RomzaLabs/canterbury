import { count } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, schema } from "@/db";

export async function GET() {
  // better-sqlite3 is synchronous, so nothing here would stop Next from
  // prerendering this at build time. Wait for a real request first.
  await connection();

  try {
    getDb().select({ rows: count() }).from(schema.meta).get();
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("healthz: database check failed", error);
    return Response.json({ status: "error" }, { status: 503 });
  }
}
