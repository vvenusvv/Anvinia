import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { HealthBody, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";

/** Weight, fat and BMI only exist on days the scale was used; zero means "no reading". */
const reading = (v: number | null, digits: number) => (v ? v.toFixed(digits) : null);

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = HealthBody.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const b = parsed.data;
  const date = b.date ?? todayIn((await getSettings()).timezone);
  const db = await getDb();
  const all = {
    steps: b.steps, activeKcal: b.activeKcal, exerciseMin: b.exerciseMin,
    weightKg: reading(b.weightKg, 2), bodyFatPct: reading(b.bodyFatPct, 1), bmi: reading(b.bmi, 1),
  };
  // Only overwrite what was sent, so a separate scale-only Shortcut doesn't blank the step count.
  const values = Object.fromEntries(Object.entries(all).filter(([, v]) => v != null));
  if (Object.keys(values).length) {
    await db.insert(schema.healthDaily).values({ date, ...values }).onConflictDoUpdate({ target: schema.healthDaily.date, set: values });
  }
  return Response.json({ ok: true, date, saved: Object.keys(values) });
}
