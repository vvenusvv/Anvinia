import "server-only";
import { desc, ilike } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { likePattern } from "./text";

/** Pinned first, then most recently edited. */
export async function listNotes(q?: string) {
  const db = await getDb();
  const term = q?.trim();
  return db.select().from(schema.notes)
    .where(term ? ilike(schema.notes.body, likePattern(term)) : undefined)
    .orderBy(desc(schema.notes.pinned), desc(schema.notes.updatedAt));
}
