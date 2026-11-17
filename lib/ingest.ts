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
