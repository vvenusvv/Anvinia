import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { optionalInt, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";

// Daily Shortcut: Apple Health samples (Xiaomi data arrives via Mi Fitness → Apple Health sync).
const Body = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  steps: optionalInt, sleepMin: optionalInt, restingHr: optionalInt, activeKcal: optionalInt,
  workouts: z.array(z.object({ type: z.string(), durationMin: optionalInt, kcal: optionalInt, notes: z.string().optional() })).optional(),
});

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const b = parsed.data;
  const date = b.date ?? todayIn((await getSettings()).timezone);
  const db = await getDb();
  const values = { steps: b.steps, sleepMin: b.sleepMin, restingHr: b.restingHr, activeKcal: b.activeKcal };
  await db.insert(schema.healthDaily).values({ date, ...values }).onConflictDoUpdate({ target: schema.healthDaily.date, set: values });
  for (const w of b.workouts ?? []) {
    await db.insert(schema.workouts).values({ date, type: w.type, durationMin: w.durationMin ?? 0, kcal: w.kcal, notes: w.notes });
  }
  return Response.json({ ok: true, date });
}
