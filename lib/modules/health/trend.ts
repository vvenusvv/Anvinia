// Pure trend maths for the Health charts (no DB, so it's easy to test).
import { addDays, dayOfWeek, type ISODate } from "@/lib/dates";

export type Point = { x: number; y: number };

/** Least-squares straight line; null with fewer than 3 points (too few to call a direction). */
export function fitLine(points: Point[]): { slope: number; intercept: number } | null {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  const sxx = points.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const slope = sxx ? points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx : 0;
  return { slope, intercept: my - slope * mx };
}

export const mondayOf = (d: ISODate): ISODate => addDays(d, -((dayOfWeek(d) + 6) % 7));

/** First day the charts load: the Monday of the oldest counted week, so that week isn't cut short. */
export const chartStart = (today: ISODate): ISODate => addDays(mondayOf(today), -364);

/** Exercise minutes per complete Monday week over the last 52; weeks totalling 0 are left out (Watch not worn ≈ no data). */
export function weeklyTotals(days: { date: ISODate; exerciseMin: number | null }[], today: ISODate) {
  const current = mondayOf(today);
  const first = chartStart(today);
  const totals = new Map<ISODate, number>();
  for (const d of days) {
    const week = mondayOf(d.date);
    if (week < first || week >= current) continue;
    totals.set(week, (totals.get(week) ?? 0) + (d.exerciseMin ?? 0));
  }
  return [...totals].filter(([, t]) => t > 0).sort(([a], [b]) => a.localeCompare(b)).map(([week, total]) => ({ week, total }));
}

/** e.g. "▼ 2.1 kg over 12 months", "▲ 18 min/week over 9 weeks", "steady over 3 months". */
export function direction(change: number, unit: "kg" | "min/week", spanDays: number): string {
  const span = spanDays < 70 ? `${Math.round(spanDays / 7)} weeks` : `${Math.round(spanDays / 30.44)} months`;
  const amount = Math.abs(change).toFixed(unit === "kg" ? 1 : 0);
  if (Number(amount) === 0) return `steady over ${span}`;
  return `${change > 0 ? "▲" : "▼"} ${amount} ${unit} over ${span}`;
}
