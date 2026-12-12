import { z } from "zod";

// Shortcuts sends numbers as strings, sometimes with currency symbols or commas.
export const money = z.union([z.number(), z.string()]).transform((v, ctx) => {
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.\-]/g, ""));
  if (!Number.isFinite(n)) { ctx.addIssue({ code: "custom", message: "invalid amount" }); return z.NEVER; }
  return n;
});

export const optionalInt = z.union([z.number(), z.string()]).optional().nullable()
  .transform((v) => (v == null || v === "" ? null : Math.round(Number(String(v).replace(/[^0-9.\-]/g, "")))))
  .refine((v) => v == null || Number.isFinite(v), "invalid number");

/** Decimal from a number or text like "62.4 kg"; null when missing. */
export const optionalDecimal = z.union([z.number(), z.string()]).optional().nullable()
  .transform((v) => (v == null || v === "" ? null : Number(String(v).replace(/[^0-9.\-]/g, ""))))
  .refine((v) => v == null || Number.isFinite(v), "invalid number");

/** Accepts "2026-11-14", ISO date-times and Shortcuts' default date strings. */
export const looseDate = z.string().optional().transform((v, ctx) => {
  if (!v) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const t = Date.parse(v);
  if (Number.isNaN(t)) { ctx.addIssue({ code: "custom", message: "invalid date" }); return z.NEVER; }
  return new Date(t).toISOString();
});

export async function readJson(req: Request): Promise<unknown> {
  try { return await req.json(); } catch { return null; }
}

/** Daily Health Shortcut (Apple Health, with activity from the Apple Watch). */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const HealthDay = z.object({
  steps: optionalInt, activeKcal: optionalInt, exerciseMin: optionalInt,
  weightKg: optionalDecimal, bmi: optionalDecimal,
  bodyFatPct: optionalDecimal.transform((v) => (v != null && v > 0 && v <= 1 ? v * 100 : v)), // Shortcuts may send 0.213 for 21.3 %
});
/** Per-device figures from the nightly Shortcut; the route keeps the device with more steps (see pickSource). */
const deviceFields = {
  watchSteps: optionalInt, iphoneSteps: optionalInt,
  watchExerciseMin: optionalInt, iphoneExerciseMin: optionalInt,
  watchActiveKcal: optionalInt, iphoneActiveKcal: optionalInt,
  watchRestingKcal: optionalInt, iphoneRestingKcal: optionalInt,
};
export const HealthBody = HealthDay.extend({
  ...deviceFields,
  date: isoDate.optional(),
  days: z.array(HealthDay.extend({ date: isoDate })).max(400).optional(), // one-off catch-up of past days
});
