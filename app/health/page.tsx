import { desc, gte, isNotNull, or } from "drizzle-orm";
import { Card, PageHeader, Stat, Empty } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { addDays, todayIn } from "@/lib/dates";
import { getDb, schema } from "@/lib/db";
import { formatDay } from "@/lib/format";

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
  const workouts = await db.select().from(schema.workouts).where(gte(schema.workouts.date, addDays(today, -30))).orderBy(desc(schema.workouts.date));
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
  const delta = (k: "steps" | "sleepMin" | "restingHr" | "activeKcal") => {
    const a = avg(thisWeek.map((d) => d[k])), b = avg(lastWeek.map((d) => d[k]));
    return a != null && b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs last week` : undefined;
  };
  const sleep = avg(thisWeek.map((d) => d.sleepMin));
  return (
    <>
      <PageHeader title="Health" subtitle="Weekly statistics from Apple Health (Xiaomi data syncs in via Mi Fitness → Apple Health)." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Avg steps" value={avg(thisWeek.map((d) => d.steps))?.toLocaleString(s.locale) ?? "—"} hint={delta("steps")} />
        <Stat label="Avg sleep" value={sleep != null ? `${Math.floor(sleep / 60)}h ${sleep % 60}m` : "—"} hint={delta("sleepMin")} />
        <Stat label="Resting HR" value={avg(thisWeek.map((d) => d.restingHr)) ?? "—"} hint={delta("restingHr")} />
        <Stat label="Workouts (7d)" value={workouts.filter((w) => w.date > addDays(today, -7)).length} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Last 14 days">
          {days.length ? (
            <table className="tabular w-full text-sm">
              <thead className="muted text-left text-xs"><tr><th className="py-1">Day</th><th>Steps</th><th>Sleep</th><th>RHR</th><th>kcal</th></tr></thead>
              <tbody>{days.map((d) => (
                <tr key={d.date} className="border-t border-hairline">
                  <td className="py-1.5">{formatDay(d.date, s.locale)}</td><td>{d.steps ?? "—"}</td>
                  <td>{d.sleepMin != null ? `${Math.floor(d.sleepMin / 60)}:${String(d.sleepMin % 60).padStart(2, "0")}` : "—"}</td>
                  <td>{d.restingHr ?? "—"}</td><td>{d.activeKcal ?? "—"}</td>
                </tr>))}
              </tbody>
            </table>
          ) : <Empty>No data yet. Set up the Health Shortcut (see shortcuts/README.md).</Empty>}
        </Card>
        <Card title="Exercise log (30 days)">
          <ul className="divide-hair text-sm">
            {workouts.map((w) => (
              <li key={w.id} className="flex justify-between py-2">
                <span><span className="font-medium">{w.type}</span><span className="muted block text-xs">{formatDay(w.date, s.locale)}{w.notes ? ` · ${w.notes}` : ""}</span></span>
                <span className="tabular text-right">{w.durationMin} min<span className="muted block text-xs">{w.kcal ? `${w.kcal} kcal` : ""}</span></span>
              </li>
            ))}
            {!workouts.length && <Empty>No workouts logged</Empty>}
          </ul>
        </Card>
        <Card title="Body" className="lg:col-span-2">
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
      <p className="muted mt-4 text-center text-xs">Charts and trends come in Phase 2.</p>
    </>
  );
}
