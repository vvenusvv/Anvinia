import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

export async function getSettings(): Promise<schema.Settings> {
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (row) return row;
  const [created] = await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(schema.settings).where(eq(schema.settings.id, 1)))[0];
}
