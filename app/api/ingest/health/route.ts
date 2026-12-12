import { getDb, schema } from "@/lib/db";
import { checkBearer, unauthorized } from "@/lib/auth/token";
import { HealthBody, readJson } from "@/lib/ingest";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { pickFromDevices } from "@/lib/modules/health/apple-export";

/** Weight, fat and BMI only exist on days the scale was used; zero means "no reading". */
const reading = (v: number | null, digits: number) => (v ? v.toFixed(digits) : null);

export async function POST(req: Request) {
  const json = await readJson(req);
  if (!checkBearer(req, "INGEST_TOKEN", json)) return unauthorized();
  const parsed = HealthBody.safeParse(json);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const b = parsed.data;
  const db = await getDb();
  const saveDay = async (date: string, d: Pick<typeof b, "steps" | "activeKcal" | "exerciseMin" | "weightKg" | "bodyFatPct" | "bmi">) => {
    const all = {
      steps: d.steps, activeKcal: d.activeKcal, exerciseMin: d.exerciseMin,
      weightKg: reading(d.weightKg, 2), bodyFatPct: reading(d.bodyFatPct, 1), bmi: reading(d.bmi, 1),
    };
    // Only overwrite what was sent, so a separate scale-only Shortcut doesn't blank the step count.
    const values = Object.fromEntries(Object.entries(all).filter(([, v]) => v != null));
    if (Object.keys(values).length) {
      await db.insert(schema.healthDaily).values({ date, ...values }).onConflictDoUpdate({ target: schema.healthDaily.date, set: values });
    }
    return Object.keys(values);
  };
  if (b.days) {
    for (const d of b.days) await saveDay(d.date, d);
    return Response.json({ ok: true, days: b.days.length });
  }
  const date = b.date ?? todayIn((await getSettings()).timezone);
  // Watch and iPhone figures sent side by side: keep the device with more steps, as the export importer does.
  const picked = pickFromDevices(b);
  if (!picked) return Response.json({ ok: true, date, saved: await saveDay(date, b) });
  const { source, ...day } = picked;
  return Response.json({ ok: true, date, source, saved: await saveDay(date, { ...b, ...day }) });
}
