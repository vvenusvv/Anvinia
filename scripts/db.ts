// Standalone DB connection for scripts (lib/db is server-only).
import * as schema from "../lib/db/schema";

export async function scriptDb() {
  const url = process.env.DATABASE_URL;
  if (url && !url.startsWith("pglite:")) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 1, ssl: url.includes("supabase") ? { rejectUnauthorized: false } : undefined });
    const db = drizzle(pool, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder: "drizzle" }), close: () => pool.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = url?.slice(7) || ".data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  return { db, migrate: () => migrate(db, { migrationsFolder: "drizzle" }), close: () => client.close() };
}
export { schema };
