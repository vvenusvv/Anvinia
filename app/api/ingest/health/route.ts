import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { optionalDecimal, optionalInt, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";

// Daily Shortcut: Apple Health samples (Xiaomi data arrives via Mi Fitness → Apple Health sync).
const Body = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  steps: optionalInt, sleepMin: optionalInt, restingHr: optionalInt, activeKcal: optionalInt,
  weightKg: optionalDecimal, bmi: optionalDecimal,
  bodyFatPct: optionalDecimal.transform((v) => (v != null && v > 0 && v <= 1 ? v * 100 : v)), // Shortcuts may send 0.213 for 21.3 %
  workouts: z.array(z.object({ type: z.string(), durationMin: optionalInt, kcal: optionalInt, notes: z.string().optional() })).optional(),
});

/** Weight, fat and BMI only exist on days the scale was used; zero means "no reading". */
const reading = (v: number | null, digits: number) => (v ? v.toFixed(digits) : null);

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const b = parsed.data;
  const date = b.date ?? todayIn((await getSettings()).timezone);
  const db = await getDb();
  const all = {
    steps: b.steps, sleepMin: b.sleepMin, restingHr: b.restingHr, activeKcal: b.activeKcal,
    weightKg: reading(b.weightKg, 2), bodyFatPct: reading(b.bodyFatPct, 1), bmi: reading(b.bmi, 1),
  };
  // Only overwrite what was sent, so a separate scale-only Shortcut doesn't blank the step count.
  const values = Object.fromEntries(Object.entries(all).filter(([, v]) => v != null));
  if (Object.keys(values).length) {
    await db.insert(schema.healthDaily).values({ date, ...values }).onConflictDoUpdate({ target: schema.healthDaily.date, set: values });
  }
  let added = 0;
  for (const w of b.workouts ?? []) {
    const row = { date, type: w.type, durationMin: w.durationMin ?? 0, kcal: w.kcal, notes: w.notes };
    // The Shortcut may run more than once a day: skip a workout already logged.
    const [dup] = await db.select({ id: schema.workouts.id }).from(schema.workouts)
      .where(and(eq(schema.workouts.date, date), eq(schema.workouts.type, row.type), eq(schema.workouts.durationMin, row.durationMin))).limit(1);
    if (!dup) { await db.insert(schema.workouts).values(row); added++; }
  }
  return Response.json({ ok: true, date, saved: Object.keys(values), workoutsAdded: added });
}
