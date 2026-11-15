import "server-only";
import * as schema from "./schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

const g = globalThis as unknown as { __db?: Promise<DB> };

async function create(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url && !url.startsWith("pglite:")) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, {
      prepare: false,      // required for Supabase's transaction pooler (port 6543)
      max: 3,
      // Serverless instances are frozen between requests. Supabase silently drops idle
      // connections, and reusing a dead one hangs the request. Close idle sockets
      // ourselves and time out instead of waiting forever.
      idle_timeout: 20,    // seconds
      max_lifetime: 60 * 5,
      connect_timeout: 10,
    });
    return drizzle(client, { schema }) as unknown as DB;
  }
  // Local dev / tests: embedded Postgres (PGlite), stored on disk.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = url?.slice("pglite:".length) || ".data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  // Don't cache a failed connection attempt; retry on the next call.
  g.__db ??= create().catch((e) => { g.__db = undefined; throw e; });
  return g.__db;
}

export { schema };
export type * from "./schema";
