import { desc, gte, isNotNull, or } from "drizzle-orm";
import { Card, PageHeader, Stat, Empty } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { addDays, daysBetween, todayIn } from "@/lib/dates";
import { getDb, schema } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { TrendChart } from "@/components/TrendChart";
import { chartStart, weeklyTotals } from "@/lib/modules/health/trend";

export const dynamic = "force-dynamic";

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};

export default async function HealthPage() {
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const db = await getDb();
  const days = await db.select().from(schema.healthDaily).where(gte(schema.healthDaily.date, addDays(today, -13))).orderBy(desc(schema.healthDaily.date));
  const year = await db.select().from(schema.healthDaily).where(gte(schema.healthDaily.date, chartStart(today))).orderBy(schema.healthDaily.date);
  const weighIns = year.filter((d) => d.weightKg != null);
  const weeks = weeklyTotals(year, today);
  const month = (d?: string) => (d ? formatDay(d, s.locale, { month: "short" }) : "");
  const body = await db.select().from(schema.healthDaily)
    .where(or(isNotNull(schema.healthDaily.weightKg), isNotNull(schema.healthDaily.bodyFatPct), isNotNull(schema.healthDaily.bmi)))
    .orderBy(desc(schema.healthDaily.date)).limit(10);
  const latest = (k: "weightKg" | "bodyFatPct" | "bmi") => body.find((d) => d[k] != null)?.[k] ?? null;
  /** Change from the previous reading of the same measure. */
  const change = (k: "weightKg" | "bodyFatPct" | "bmi", unit: string) => {
    const [a, b] = body.filter((d) => d[k] != null);
    if (!a || !b) return undefined;
    const d = Number(a[k]) - Number(b[k]);
    return `${d > 0 ? "▲" : d < 0 ? "▼" : "="} ${Math.abs(d).toFixed(1)}${unit} since ${formatDay(b.date, s.locale, { day: "numeric", month: "short" })}`;
  };
  const thisWeek = days.filter((d) => d.date > addDays(today, -7));
  const lastWeek = days.filter((d) => d.date <= addDays(today, -7));
  const delta = (k: "steps" | "exerciseMin") => {
    const a = avg(thisWeek.map((d) => d[k])), b = avg(lastWeek.map((d) => d[k]));
    return a != null && b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs last week` : undefined;
  };
  return (
    <>
      <PageHeader title="Health" />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Avg steps" value={avg(thisWeek.map((d) => d.steps))?.toLocaleString(s.locale) ?? "—"} hint={delta("steps")} />
        <Stat label="Avg exercise" value={avg(thisWeek.map((d) => d.exerciseMin)) != null ? `${avg(thisWeek.map((d) => d.exerciseMin))} min` : "—"} hint={delta("exerciseMin")} />
      </div>
      <div className="grid grid-cols-1 gap-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <TrendChart title="Weight · 12 months" unit="kg" kind="dots"
            value={weighIns.length ? `${Number(weighIns[weighIns.length - 1].weightKg).toFixed(1)} kg` : undefined}
            points={weighIns.map((d) => ({ x: daysBetween(weighIns[0].date, d.date), y: Number(d.weightKg) }))}
            xLabels={[month(weighIns[0]?.date), month(weighIns[weighIns.length - 1]?.date)]} />
          <TrendChart title="Exercise · weekly minutes · 12 months" unit="min/week" kind="bars"
            points={weeks.map((w) => ({ x: daysBetween(weeks[0].week, w.week), y: w.total }))}
            xLabels={[month(weeks[0]?.week), month(weeks[weeks.length - 1]?.week)]} />
        </div>
        <Card title="Last 14 days">
          {days.length ? (
            <table className="tabular w-full text-sm">
              <thead className="muted text-left text-xs"><tr><th className="py-1">Day</th><th>Steps</th><th>Exercise</th><th>Active kcal</th></tr></thead>
              <tbody>{days.map((d) => (
                <tr key={d.date} className="border-t border-hairline">
                  <td className="py-1.5">{formatDay(d.date, s.locale)}</td><td>{d.steps ?? "—"}</td><td>{d.exerciseMin != null ? `${d.exerciseMin} min` : "—"}</td>
                  <td>{d.activeKcal ?? "—"}</td>
                </tr>))}
              </tbody>
            </table>
          ) : <Empty>No data yet. Set up the Health Shortcut (see shortcuts/README.md).</Empty>}
        </Card>
        <Card title="Body">
          <div className="mb-3 grid grid-cols-3 gap-3">
            <Stat label="Weight" value={latest("weightKg") != null ? `${Number(latest("weightKg")).toFixed(1)} kg` : "—"} hint={change("weightKg", " kg")} />
            <Stat label="Body fat" value={latest("bodyFatPct") != null ? `${latest("bodyFatPct")}%` : "—"} hint={change("bodyFatPct", "%")} />
            <Stat label="BMI" value={latest("bmi") ?? "—"} hint={change("bmi", "")} />
          </div>
          {body.length ? (
            <table className="tabular w-full text-sm">
              <thead className="muted text-left text-xs"><tr><th className="py-1">Day</th><th>Weight</th><th>Body fat</th><th>BMI</th></tr></thead>
              <tbody>{body.map((d) => (
                <tr key={d.date} className="border-t border-hairline">
                  <td className="py-1.5">{formatDay(d.date, s.locale)}</td>
                  <td>{d.weightKg != null ? `${Number(d.weightKg).toFixed(1)} kg` : "—"}</td>
                  <td>{d.bodyFatPct != null ? `${d.bodyFatPct}%` : "—"}</td>
                  <td>{d.bmi ?? "—"}</td>
                </tr>))}
              </tbody>
            </table>
          ) : <Empty>No scale readings yet. Add weight, body fat and BMI to the Health Shortcut.</Empty>}
        </Card>
      </div>
    </>
  );
}
