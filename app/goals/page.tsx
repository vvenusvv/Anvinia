import { Plus } from "lucide-react";
import { Card, PageHeader, Empty, Badge } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { GoalCheck, GoalStepper } from "@/components/GoalControls";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { groupGoals } from "@/lib/modules/goals/logic";
import { addGoal, deleteGoal, updateGoal } from "@/app/actions";

export const dynamic = "force-dynamic";

type Goal = typeof schema.goals.$inferSelect;

function YearSelect({ currentYear, value }: { currentYear: number; value: number | null }) {
  const years = Array.from({ length: 7 }, (_, i) => currentYear - 1 + i);
  if (value != null && !years.includes(value)) years.push(value);
  return (
    <select name="year" defaultValue={value == null ? "" : String(value)} className="field">
      {years.sort((a, b) => a - b).map((y) => <option key={y} value={y}>{y}</option>)}
      <option value="">Long-term</option>
    </select>
  );
}

function GoalRow({ goal, currentYear, dateFmt }: { goal: Goal; currentYear: number; dateFmt: Intl.DateTimeFormat }) {
  const count = goal.target != null;
  const doneLabel = goal.done && goal.doneAt ? dateFmt.format(new Date(`${goal.doneAt}T12:00:00Z`)) : null;
  return (
    <li>
      <div className="flex min-h-11 items-center gap-2">
        {count ? <GoalStepper id={goal.id} title={goal.title} progress={goal.progress} target={goal.target!} />
          : <GoalCheck id={goal.id} title={goal.title} done={goal.done} />}
        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${goal.done ? "text-ink-3 line-through" : ""}`}>{goal.title}</p>
          {count && (
            <div className="mt-1 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-hairline" role="progressbar" aria-label={goal.title}
                aria-valuemin={0} aria-valuenow={goal.progress} aria-valuemax={goal.target!}>
                <div className="h-full bg-ink" style={{ width: `${Math.min(100, (goal.progress / goal.target!) * 100)}%` }} />
              </div>
              <span className="tabular text-xs text-ink-2">{goal.progress}/{goal.target}</span>
            </div>
          )}
        </div>
        {doneLabel && <span className="tabular text-xs text-ink-2">{doneLabel}</span>}
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center pl-2 text-xs font-semibold text-ink-2">Edit</summary>
        <form action={updateGoal} className="mb-3 flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={goal.id} />
          <label className="min-w-40 flex-1"><span className="label">Goal</span><input name="title" defaultValue={goal.title} className="field" required /></label>
          <label className="min-w-28 flex-1 sm:flex-none"><span className="label">Year</span><YearSelect currentYear={currentYear} value={goal.year} /></label>
          <label className="w-28"><span className="label">Target</span><input name="target" type="number" min={1} defaultValue={goal.target ?? ""} className="field" /></label>
          <button className="btn">Save</button>
        </form>
        <div className="mb-3">
          <ConfirmButton action={deleteGoal.bind(null, goal.id)} message={`Delete "${goal.title}"?`} className="btn btn-ghost">Delete</ConfirmButton>
        </div>
      </details>
    </li>
  );
}

export default async function GoalsPage() {
  const s = await getSettings();
  const currentYear = Number(todayIn(s.timezone).slice(0, 4));
  const db = await getDb();
  const all = await db.select().from(schema.goals).orderBy(schema.goals.position, schema.goals.id);
  const groups = groupGoals(all, currentYear);
  const dateFmt = new Intl.DateTimeFormat(s.locale, { timeZone: "UTC", day: "numeric", month: "short" });

  return (
    <>
      <PageHeader title="Achievements" />
      <div className="space-y-6">
        <Card title="New goal">
          <form action={addGoal} className="flex flex-wrap items-end gap-2">
            <label className="min-w-40 flex-1"><span className="label">Goal</span><input name="title" className="field" required /></label>
            <label className="min-w-28 flex-1 sm:flex-none"><span className="label">Year</span><YearSelect currentYear={currentYear} value={currentYear} /></label>
            <label className="w-28"><span className="label">Target (optional)</span><input name="target" type="number" min={1} className="field" /></label>
            <button className="btn"><Plus size={16} aria-hidden /> New goal</button>
          </form>
        </Card>
        {groups.map((g) => (
          <Card key={g.label} title={g.label} action={<Badge tone={g.goals.length && g.goals.every((x) => x.done) ? "good" : "neutral"}>{g.goals.filter((x) => x.done).length} / {g.goals.length} done</Badge>}>
            {g.goals.length
              ? <ul className="divide-hair">{g.goals.map((x) => <GoalRow key={x.id} goal={x} currentYear={currentYear} dateFmt={dateFmt} />)}</ul>
              : <Empty>No goals yet</Empty>}
          </Card>
        ))}
      </div>
    </>
  );
}
