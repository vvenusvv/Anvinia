// Standalone DB connection for scripts (lib/db is server-only).
import * as schema from "../lib/db/schema";

export async function scriptDb() {
  const url = process.env.DATABASE_URL;
  if (url && !url.startsWith("pglite:")) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, { prepare: false, max: 1 });
    const db = drizzle(client, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder: "drizzle" }), close: () => client.end() };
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
