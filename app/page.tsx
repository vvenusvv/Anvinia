import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { Settings } from "lucide-react";
import { Card, Empty, Badge } from "@/components/ui";
import { HEADLINE, dayDeck } from "@/lib/modules/frontpage";
import { Clock } from "@/components/Clock";
import { HabitCheck } from "@/components/HabitCheck";
import { ReminderCheck } from "@/components/ReminderCheck";
import { CardPaidCheck } from "@/components/CardPaidCheck";
import { getSettings } from "@/lib/settings";
import { getDb, schema } from "@/lib/db";
import { localHHMM } from "@/lib/scheduler";
import { addDays, todayIn } from "@/lib/dates";
import { agenda, type AgendaItem } from "@/lib/modules/agenda";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { financeOverview } from "@/lib/modules/finance/queries";
import { newsFor } from "@/lib/modules/insights/news";
import { getWeather } from "@/lib/integrations/weather";
import { formatDay, formatMoney } from "@/lib/format";
import { addReminder } from "./actions";

export const dynamic = "force-dynamic";

const KIND: Record<AgendaItem["kind"], string> = { event: "Event", reminder: "Task", subscription: "Subscription", instalment: "Instalment", card: "Card payment" };

function Timetable({ items, locale, currency, today }: { items: AgendaItem[]; locale: string; currency: string; today: string }) {
  if (!items.length) return <Empty>Nothing scheduled</Empty>;
  const byDay = new Map<string, AgendaItem[]>();
  for (const i of items) byDay.set(i.date, [...(byDay.get(i.date) ?? []), i]);
  return (
    <div className="space-y-3">
      {[...byDay].map(([day, list]) => (
        <section key={day}>
          <h3 className="dayband" data-today={day === today}>
            {day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : formatDay(day, locale)}
          </h3>
          <ul className="divide-hair">
            {/* The kind gets its own column on wide phones and tablets; in the narrow desktop column it drops under the title. */}
            {list.map((i, k) => (
              <li key={k} className="grid min-h-12 grid-cols-[3rem_1fr_auto] items-center gap-x-3 py-1.5 text-sm sm:grid-cols-[3rem_6.5rem_1fr_auto] lg:grid-cols-[3rem_1fr_auto]">
                <span className="tabular font-semibold">{i.time ?? <span aria-hidden>—</span>}{!i.time && <span className="sr-only">No set time</span>}</span>
                <span className="hidden truncate text-ink-2 sm:block lg:hidden">{i.detail ?? KIND[i.kind]}</span>
                <span className="min-w-0">
                  <span className="row-title block truncate font-semibold">{i.title}</span>
                  {i.overdueSince && <span className="block text-xs font-semibold text-press">Overdue · was due {formatDay(i.overdueSince, locale)}</span>}
                  <span className="block text-xs text-ink-2 sm:hidden lg:block">{i.detail ?? KIND[i.kind]}</span>
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  {i.amount != null && <span className="row-amount tabular text-expense font-semibold">{formatMoney(i.amount, currency, locale)}</span>}
                  {i.card && <CardPaidCheck {...i.card} title={i.title} />}
                  {i.reminderId != null && <ReminderCheck id={i.reminderId} title={i.title} />}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default async function FrontPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const days = range === "month" ? 30 : 7;
  const db = await getDb();
  const [ag, habits, fin, news, [health], [briefing], openProjects, projectTasks, [goal]] = await Promise.all([
    agenda(today, days, s.timezone),
    habitsWithStats(today),
    financeOverview(today),
    newsFor(today),
    db.select().from(schema.healthDaily).orderBy(desc(schema.healthDaily.date)).limit(1),
    db.select().from(schema.briefings).where(eq(schema.briefings.date, today)),
    db.select({ id: schema.projects.id, name: schema.projects.name }).from(schema.projects).where(eq(schema.projects.done, false)).orderBy(asc(schema.projects.name)),
    db.select({ projectId: schema.reminders.projectId, title: schema.reminders.title, done: schema.reminders.done })
      .from(schema.reminders).where(isNotNull(schema.reminders.projectId)).orderBy(asc(schema.reminders.position), asc(schema.reminders.id)),
    db.select().from(schema.goals)
      .where(and(eq(schema.goals.year, Number(today.slice(0, 4))), eq(schema.goals.done, false), isNotNull(schema.goals.target)))
      .orderBy(asc(schema.goals.position)).limit(1),
  ]);
  const money = (v: number) => formatMoney(v, s.currency, s.locale);
  const dueHabits = habits.filter((h) => h.dueToday);
  const doneCount = dueHabits.filter((h) => h.doneToday).length;
  const now = localHHMM(s.timezone);
  const deck = dayDeck({ items: ag.items, today, now, habitsDone: doneCount, habitsDue: dueHabits.length, money });
  const comingOut = ag.items.filter((i) => i.date > today && i.amount != null && i.kind !== "event" && i.kind !== "reminder").slice(0, 3);
  const desk = openProjects.map((p) => {
    const tasks = projectTasks.filter((t) => t.projectId === p.id);
    return { ...p, done: tasks.filter((t) => t.done).length, total: tasks.length, next: tasks.find((t) => !t.done)?.title };
  });
  const time = (d: Date) => new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const briefingStatus = briefing?.sentAt
    ? { ok: true, text: `Sent at ${time(briefing.sentAt)} to Discord and filed in Obsidian.` }
    : briefing
      ? { ok: false, text: `Saved, but Discord failed: ${briefing.deliveryError ?? "unknown error"}` }
      : now < s.briefingTime
        ? { ok: true, text: `Due at ${s.briefingTime}.` }
        : { ok: false, text: `Due at ${s.briefingTime}; sends on the next run (every 15 minutes).` };

  return (
    <div>
      <section aria-label="The day ahead" className="grid grid-cols-1 gap-8 border-b border-ink pb-8 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <p className="font-serif text-base text-press italic">
              {`The day ahead · ${formatDay(today, s.locale, { weekday: "long", day: "numeric", month: "long" })}`}
            </p>
            <Link href="/settings" aria-label="Settings" className="-mt-2.5 -mr-2.5 grid size-11 shrink-0 place-items-center lg:hidden"><Settings size={20} strokeWidth={1.8} /></Link>
          </div>
          <h1 className="mt-2 font-serif text-[1.75rem] leading-[1.12] font-bold tracking-tight text-balance sm:text-[2.25rem] lg:text-[2.5rem]">{HEADLINE}</h1>
          <p role="status" className="mt-4 max-w-[62ch] break-words text-base leading-relaxed text-ink-2 sm:text-lg">{deck}</p>
        </div>
        <aside className="min-w-0 space-y-5 border-t border-hairline pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <Suspense fallback={<span className="muted">Loading weather…</span>}>
              <Weather lat={Number(s.latitude)} lon={Number(s.longitude)} tz={s.timezone} city={s.city} />
            </Suspense>
            <Clock timezone={s.timezone} locale={s.locale} />
          </div>
          <div className="border-t border-hairline pt-3">
            <div className="text-xs font-bold">This morning&apos;s briefing</div>
            <p className={`mt-1 text-sm ${briefingStatus.ok ? "text-ink-2" : "text-press"}`}>{briefingStatus.text}</p>
            <Link href="/settings" className="inline-flex min-h-11 items-center text-sm font-semibold text-press hover:underline">Briefing settings →</Link>
          </div>
        </aside>
      </section>

      <div className="grid grid-cols-1 gap-y-10 py-8 lg:grid-cols-3">
        <Card title="Timetable" className="lg:pr-8"
          action={
            <nav className="seg" aria-label="Range">
              <Link href="/" aria-current={days === 7 ? "true" : undefined}>Week</Link>
              <Link href="/?range=month" aria-current={days === 30 ? "true" : undefined}>Month</Link>
            </nav>
          }>
          {ag.calendarError && (
            <p role="alert" className="mb-3 text-sm text-press">
              The calendar could not be loaded ({ag.calendarError}). Check the connection in <Link className="underline" href="/settings">Settings</Link>.
            </p>
          )}
          <Timetable items={ag.items} locale={s.locale} currency={s.currency} today={today} />
          <form action={addReminder} className="mt-5 flex flex-wrap items-end gap-2 border-t border-hairline pt-4">
            <label className="min-w-40 flex-1 basis-full"><span className="label">New task</span><input name="title" className="field" required /></label>
            <label className="min-w-40 flex-1"><span className="label">Due (optional)</span><input name="due" type="datetime-local" className="field" /></label>
            <label className="min-w-40 flex-1"><span className="label">Project</span>
              <select name="project" className="field">
                <option value="">No project</option>
                {openProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <button className="btn">Add task</button>
            <span className="block basis-full text-xs text-ink-2">Undated project tasks show on Projects</span>
          </form>
        </Card>

        <Card title="Ledger" href="/finance" className="lg:border-l lg:border-l-hairline lg:px-8">
          <div className="text-xs font-bold">Spent this month</div>
          <div className="tabular font-serif text-4xl leading-tight font-bold tracking-tight break-words sm:text-5xl">{money(fin.summary.expense)}</div>
          <p className="mt-1 mb-4 text-sm text-ink-2">
            Against <b className="text-income">{money(fin.summary.income)}</b> income. {money(fin.repayment.upcoming)} in repayments to come
            {fin.repayment.dueToDate > 0 && <>, {money(fin.repayment.dueToDate)} already due</>}.
          </p>
          {fin.summary.byCategory.length > 0 && (
            <ul className="space-y-2 text-sm">
              {fin.summary.byCategory.slice(0, 4).map((c) => (
                <li key={c.name} className="leader"><span>{c.name}</span><span className="tabular font-semibold">{money(c.total)}</span></li>
              ))}
            </ul>
          )}
          {comingOut.length > 0 && (
            <>
              <h3 className="mt-6 border-b border-ink pb-1 text-xs font-bold">Coming out</h3>
              <ul className="divide-hair">
                {comingOut.map((i, k) => (
                  <li key={k} className="flex min-h-10 items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{i.title} · {formatDay(i.date, s.locale)}</span>
                    <span className="tabular">{money(i.amount!)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card title="Habits & body" href="/habits" className="lg:border-l lg:border-l-hairline lg:pl-8"
          action={dueHabits.length ? <Badge tone={doneCount === dueHabits.length ? "good" : "neutral"}>{doneCount} of {dueHabits.length}</Badge> : null}>
          {dueHabits.length ? (
            <div className="divide-hair">
              {dueHabits.map((h) => <HabitCheck key={h.id} id={h.id} emoji={h.emoji} name={h.name} done={h.doneToday} streak={h.current} compact />)}
            </div>
          ) : <Empty><Link href="/habits" className="underline">Add a habit</Link> to start a streak</Empty>}
          <Link href="/health" className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-3 hover:[&_.fig]:underline">
            <span>
              <span className="block min-w-0 text-xs font-bold">Steps</span>
              <span className="fig tabular block font-serif text-2xl font-bold sm:text-3xl">{health?.steps != null ? health.steps.toLocaleString(s.locale) : "–"}</span>
              <span className="text-xs text-ink-2">{health ? (health.date === today ? "Today" : formatDay(health.date, s.locale)) : "No data received yet"}</span>
            </span>
            <span>
              <span className="block text-xs font-bold">Weight</span>
              <span className="fig tabular block font-serif text-2xl font-bold sm:text-3xl">{health?.weightKg != null ? <>{Number(health.weightKg).toFixed(1)}<span className="text-lg"> kg</span></> : "–"}</span>
            </span>
          </Link>
          {goal && goal.target != null && (
            <Link href="/goals" className="mt-5 block border-t border-hairline pt-3">
              <span className="block text-xs font-bold">Goal of the year</span>
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-lg italic">{goal.title}</span>
                <span className="tabular font-semibold">{goal.progress} / {goal.target}</span>
              </span>
              <span className="mt-1.5 block h-1 bg-paper-2"><span className="block h-full bg-ink" style={{ width: `${Math.min(100, (goal.progress / goal.target) * 100)}%` }} /></span>
            </Link>
          )}
        </Card>
      </div>

      {desk.length > 0 && (
        <section aria-label="Projects" className="flex flex-wrap items-center gap-x-8 gap-y-1 border-y border-ink py-2 text-sm">
          <Link href="/projects" className="inline-flex min-h-11 items-center font-serif text-lg text-press italic hover:underline">On the desk</Link>
          {desk.map((p) => (
            <Link key={p.id} href="/projects" className="group inline-flex min-h-11 flex-wrap items-center gap-x-2">
              <b className="group-hover:underline">{p.name}</b>
              <span className="tabular min-w-0 break-words text-ink-2">{p.done} of {p.total}{p.next && ` · next: ${p.next}`}</span>
            </Link>
          ))}
        </section>
      )}

      {(news.highlight || news.items.length > 0) && (
        <Card title="From the wires" href="/insights" className="mt-8">
          {news.highlight && <p className="mb-5 max-w-[70ch] font-serif text-xl leading-snug text-ink-2 italic">{news.highlight}</p>}
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {news.items.slice(0, 6).map((n) => (
              <li key={n.id} className="border-t border-ink">
                <a href={n.url} target="_blank" rel="noreferrer" className="group block py-3">
                  <div className="text-xs font-bold text-ink-2">{n.source}</div>
                  <div className="mt-1 font-serif text-xl leading-snug font-bold break-words group-hover:underline">{n.title}</div>
                  {n.summary && <div className="mt-1 line-clamp-3 text-sm text-ink-2">{n.summary}</div>}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <footer className="mt-10 flex flex-wrap justify-between gap-2 border-t-[3px] border-double border-ink pt-3 text-xs text-ink-3">
        <span>Next edition tomorrow at {s.briefingTime}</span>
        <span className="font-serif italic">Anvinia</span>
      </footer>
    </div>
  );
}

async function Weather({ lat, lon, tz, city }: { lat: number; lon: number; tz: string; city: string }) {
  const weather = await getWeather(lat, lon, tz).catch(() => null);
  if (!weather) return <span className="muted">Weather unavailable</span>;
  return (
    <div className="min-w-0">
      <div className="text-xs font-bold">Weather · {city}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="tabular font-serif text-5xl leading-none sm:text-6xl">{weather.tempNow}°</span>
        <span className="text-sm text-ink-2">{weather.summary}<br />{weather.tempMin}–{weather.tempMax}° · rain {weather.rainChance}%</span>
      </div>
    </div>
  );
}
