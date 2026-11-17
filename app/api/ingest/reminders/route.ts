import { z } from "zod";
import { and, eq, notInArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { looseDate, readJson } from "@/lib/ingest";

// Shortcut: "Find Reminders where Is Not Completed" → POST the full open list.
// The list is treated as a snapshot: Apple reminders missing from it are marked done.
const Body = z.object({
  reminders: z.array(z.object({ title: z.string().min(1), due: looseDate, list: z.string().optional() })),
});

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = await getDb();
  const ids: string[] = [];
  for (const r of parsed.data.reminders) {
    const externalId = createHash("sha1").update(`${r.list ?? ""}|${r.title}|${r.due ?? ""}`).digest("hex");
    ids.push(externalId);
    const dueAt = r.due ? new Date(r.due.length === 10 ? `${r.due}T09:00:00Z` : r.due) : null;
    await db.insert(schema.reminders).values({ title: r.title, dueAt, source: "apple", externalId })
      .onConflictDoUpdate({ target: schema.reminders.externalId, set: { title: r.title, dueAt, done: false } });
  }
  const stale = eq(schema.reminders.source, "apple");
  await db.update(schema.reminders).set({ done: true })
    .where(ids.length ? and(stale, notInArray(schema.reminders.externalId, ids)) : stale);
  return Response.json({ ok: true, count: ids.length });
}
