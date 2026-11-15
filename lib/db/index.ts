import "server-only";
import * as schema from "./schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

const g = globalThis as unknown as { __db?: Promise<DB> };

async function create(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url && !url.startsWith("pglite:")) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { attachDatabasePool } = await import("@vercel/functions");
    const { createPool } = await import("./pool");
    const pool = createPool(url);
    // Keeps the function alive just long enough to close idle connections cleanly
    // before Vercel suspends it (otherwise a later request can reuse a dead socket).
    attachDatabasePool(pool);
    return drizzle(pool, { schema }) as unknown as DB;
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
