import { Archive, Plus } from "lucide-react";
import { Card, PageHeader, Empty, Badge } from "@/components/ui";
import { HabitCheck } from "@/components/HabitCheck";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { formatDay } from "@/lib/format";
import { archiveHabit, createHabit, toggleHabit } from "@/app/actions";

export const dynamic = "force-dynamic";
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

export default async function HabitsPage() {
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const habits = await habitsWithStats(today);

  return (
    <>
      <PageHeader title="Habits" subtitle="Log, streaks and reminders. Reminders are sent to Discord at the time you set." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {habits.map((h) => (
            <Card key={h.id}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-48 flex-1">
                  {h.dueToday
                    ? <HabitCheck id={h.id} emoji={h.emoji} name={h.name} done={h.doneToday} streak={h.current} />
                    : <div className="flex items-center gap-3 py-2"><span className="check opacity-50">{h.emoji}</span><span><span className="block font-medium">{h.name}</span><span className="muted text-xs">Rest day</span></span></div>}
                </div>
                <div className="flex gap-2 text-center text-xs">
                  <div className="glass glass-strong px-3 py-1.5"><div className="tabular text-base font-bold">🔥 {h.current}</div><div className="muted">current</div></div>
                  <div className="glass glass-strong px-3 py-1.5"><div className="tabular text-base font-bold">🏆 {h.best}</div><div className="muted">best</div></div>
                  <div className="glass glass-strong px-3 py-1.5"><div className="tabular text-base font-bold">{h.rate30}%</div><div className="muted">30 days</div></div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex gap-1.5" aria-label="Last 7 days">
                  {h.last7.map((d) => (
                    <form key={d.date} action={toggleHabit.bind(null, h.id, d.date)}>
                      <button title={formatDay(d.date, s.locale)}
                        className={`grid size-8 place-items-center rounded-xl text-[0.65rem] font-semibold ${d.done ? "bg-accent text-[var(--accent-ink)]" : "bg-[var(--hairline)] muted"} ${d.date === today ? "ring-2 ring-accent/50" : ""}`}>
                        {formatDay(d.date, s.locale, { weekday: "narrow" })}
                      </button>
                    </form>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {h.reminderTime && <Badge>⏰ {h.reminderTime.slice(0, 5)}</Badge>}
                  {h.days.length < 7 && <Badge>{h.days.map((d) => DOW[d]).join("")}</Badge>}
                  <form action={archiveHabit.bind(null, h.id)}><button className="muted p-1" aria-label="Archive"><Archive size={15} /></button></form>
                </div>
              </div>
            </Card>
          ))}
          {!habits.length && <Card><Empty>No habits yet. Add your first one.</Empty></Card>}
        </div>

        <Card title="New habit" icon={<Plus size={16} />} className="h-fit">
          <form action={createHabit} className="space-y-3">
            <div className="flex gap-2">
              <input name="emoji" defaultValue="💧" className="field w-16 text-center" maxLength={4} aria-label="Emoji" />
              <input name="name" placeholder="Drink 2L water" className="field" required />
            </div>
            <div>
              <span className="label">Days</span>
              <div className="flex gap-1.5">
                {DOW.map((d, i) => (
                  <label key={i} className="relative">
                    <input type="checkbox" name="days" value={i} defaultChecked className="peer sr-only" />
                    <span className="grid size-9 cursor-pointer place-items-center rounded-xl bg-[var(--hairline)] text-sm font-semibold peer-checked:bg-accent peer-checked:text-[var(--accent-ink)]">{d}</span>
                  </label>
                ))}
              </div>
            </div>
            <div><label className="label">Reminder time (optional)</label><input type="time" name="reminderTime" className="field" /></div>
            <button className="btn w-full">Add habit</button>
          </form>
        </Card>
      </div>
    </>
  );
}
