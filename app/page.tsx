import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { ChevronRight, Settings } from "lucide-react";
import { Card, Empty, Badge } from "@/components/ui";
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

function StatusRow({ href, module, measure, value, note }: { href: string; module?: string; measure: string; value: ReactNode; note?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="grid min-h-11 grid-cols-[5.5rem_1fr_auto_auto] items-center gap-x-3 px-2 py-1.5 text-sm -outline-offset-2 hover:bg-[var(--signal)] hover:text-[var(--signal-ink)] sm:grid-cols-[7rem_13rem_9rem_1fr_auto]">
        <span className="font-bold">{module}</span>
        <span>{measure}</span>
        <span className="tabular text-right text-base font-bold">{value}</span>
        <ChevronRight size={16} aria-hidden className="sm:order-last" />
        {note && <span className="col-span-2 col-start-2 text-xs text-ink-2 sm:col-span-1 sm:col-start-auto sm:pl-4 sm:text-sm [a:hover_&]:text-[var(--signal-ink)]">{note}</span>}
      </Link>
    </li>
  );
}

function Timetable({ items, locale, currency, today }: { items: AgendaItem[]; locale: string; currency: string; today: string }) {
  if (!items.length) return <Empty>Nothing scheduled</Empty>;
  const byDay = new Map<string, AgendaItem[]>();
  for (const i of items) byDay.set(i.date, [...(byDay.get(i.date) ?? []), i]);
  return (
    <div className="space-y-4">
      {[...byDay].map(([day, list]) => (
        <section key={day}>
          <h3 className="dayband" data-today={day === today}>
            {day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : formatDay(day, locale)}
          </h3>
          <ul className="divide-hair">
            {list.map((i, k) => (
              <li key={k} className="grid min-h-11 grid-cols-[3rem_1fr_auto] items-center gap-x-3 px-2 py-1.5 text-sm sm:grid-cols-[3rem_6.5rem_1fr_auto]">
                <span className="tabular font-semibold">{i.time ?? <span className="sr-only">No set time</span>}</span>
                <span className="hidden truncate text-ink-2 sm:block">{i.detail ?? KIND[i.kind]}</span>
                <span className="min-w-0">
                  <span className="row-title block truncate font-medium">{i.title}</span>
                  {i.overdueSince && <span className="block text-xs font-semibold text-[var(--bad)]">Overdue · was due {formatDay(i.overdueSince, locale)}</span>}
                  <span className="block text-xs text-ink-2 sm:hidden">{i.detail ?? KIND[i.kind]}</span>
                </span>
                <span className="flex items-center gap-3">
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

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const days = range === "month" ? 30 : 7;
  const db = await getDb();
  const [ag, habits, fin, news, [health], [briefing], openProjects] = await Promise.all([
    agenda(today, days, s.timezone),
    habitsWithStats(today),
    financeOverview(today),
    newsFor(today),
    db.select().from(schema.healthDaily).orderBy(desc(schema.healthDaily.date)).limit(1),
    db.select().from(schema.briefings).where(eq(schema.briefings.date, today)),
    db.select({ id: schema.projects.id, name: schema.projects.name }).from(schema.projects).where(eq(schema.projects.done, false)).orderBy(asc(schema.projects.name)),
  ]);
  const money = (v: number) => formatMoney(v, s.currency, s.locale);
  const dueHabits = habits.filter((h) => h.dueToday);
  const doneCount = dueHabits.filter((h) => h.doneToday).length;
  const remindersToday = ag.items.filter((i) => i.kind === "reminder" && i.date === today).length;
  const allDone = doneCount === dueHabits.length && remindersToday === 0;
  const time = (d: Date) => new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const briefingStatus = briefing?.sentAt
    ? { value: "Sent", note: `at ${time(briefing.sentAt)} to Discord` }
    : briefing
      ? { value: "Not sent", note: `Saved, but Discord failed: ${briefing.deliveryError ?? "unknown error"}` }
      : localHHMM(s.timezone) < s.briefingTime
        ? { value: "Due", note: `at ${s.briefingTime}` }
        : { value: "Waiting", note: `Due at ${s.briefingTime}; sends on the next run (every 15 minutes)` };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h1 className="min-w-0 flex-1 text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
          {formatDay(today, s.locale, { weekday: "long", day: "numeric", month: "long" })}
        </h1>
        <Link href="/settings" aria-label="Settings" className="-mr-2.5 grid size-11 place-items-center lg:hidden"><Settings size={20} /></Link>
        <div className="flex basis-full flex-wrap items-baseline gap-x-4 text-sm lg:basis-auto">
          <Clock timezone={s.timezone} locale={s.locale} />
          <Suspense fallback={<span className="muted">Loading weather…</span>}>
            <WeatherLine lat={Number(s.latitude)} lon={Number(s.longitude)} tz={s.timezone} city={s.city} />
          </Suspense>
        </div>
      </header>

      {allDone && (
        <p role="status" className="border-l-4 border-[var(--good)] pl-3 text-base font-semibold">
          Nothing left today. {dueHabits.length ? "All habits done and n" : "N"}o tasks due.
        </p>
      )}

      <Card title="Status">
        <ul className="divide-hair -mt-3">
          <StatusRow href="/finance" module="Finance" measure="Spent this month" value={money(fin.summary.expense)} note={`${money(fin.summary.income)} income`} />
          <StatusRow href="/finance" measure="Repayments to come" value={money(fin.repayment.upcoming)} note={`${money(fin.repayment.dueToDate)} already due this month`} />
          <StatusRow href="/habits" module="Habits" measure="Done today" value={dueHabits.length ? `${doneCount} of ${dueHabits.length}` : "–"}
            note={dueHabits.length ? (doneCount === dueHabits.length ? "All done" : `${dueHabits.length - doneCount} left`) : "None due today"} />
          <StatusRow href="/health" module="Health" measure="Latest steps"
            value={health?.steps != null ? health.steps.toLocaleString(s.locale) : "–"}
            note={health ? `${health.weightKg != null ? `${Number(health.weightKg).toFixed(1)} kg · ` : ""}${health.date === today ? "today" : formatDay(health.date, s.locale)}` : "No data received yet"} />
          <StatusRow href="/insights" module="Insights" measure="Stories today" value={news.items.length}
            note={news.items.length ? news.items[0].title : "Collected with the daily briefing"} />
          <StatusRow href="/settings" module="Briefing" measure="Today's briefing" value={briefingStatus.value} note={briefingStatus.note} />
        </ul>
      </Card>

      <div className="grid gap-8 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Timetable"
          action={
            <nav className="seg" aria-label="Range">
              <Link href="/" aria-current={days === 7 ? "true" : undefined}>Week</Link>
              <Link href="/?range=month" aria-current={days === 30 ? "true" : undefined}>Month</Link>
            </nav>
          }>
          {ag.calendarError && (
            <p role="alert" className="mb-3 text-sm text-[var(--bad)]">
              The calendar could not be loaded ({ag.calendarError}). Check the connection in <Link className="underline" href="/settings">Settings</Link>.
            </p>
          )}
          <Timetable items={ag.items} locale={s.locale} currency={s.currency} today={today} />
          <form action={addReminder} className="mt-5 flex flex-wrap items-end gap-2 border-t border-hairline pt-4">
            <label className="min-w-40 flex-1"><span className="label">New task</span><input name="title" className="field" required /></label>
            <label className="flex-1 sm:flex-none"><span className="label">Due (optional)</span><input name="due" type="datetime-local" className="field" /></label>
            <label className="flex-1 sm:flex-none"><span className="label">Project</span>
              <select name="project" className="field">
                <option value="">No project</option>
                {openProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <span className="mt-1 block text-xs text-ink-2">Undated project tasks show on Projects</span>
            </label>
            <button className="btn">Add task</button>
          </form>
        </Card>

        <Card title="Habits today" href="/habits"
          action={dueHabits.length ? <Badge tone={doneCount === dueHabits.length ? "good" : "accent"}>{doneCount} of {dueHabits.length}</Badge> : null}>
          {dueHabits.length ? (
            <div className="divide-hair">
              {dueHabits.map((h) => <HabitCheck key={h.id} id={h.id} emoji={h.emoji} name={h.name} done={h.doneToday} streak={h.current} compact />)}
            </div>
          ) : <Empty><Link href="/habits" className="underline">Add a habit</Link> to start a streak</Empty>}
        </Card>
      </div>

      {(news.highlight || news.items.length > 0) && (
        <Card title="News" href="/insights">
          {news.highlight && <p className="mb-3 max-w-[70ch] text-sm leading-relaxed text-ink-2">{news.highlight}</p>}
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {news.items.slice(0, 6).map((n) => (
              <li key={n.id} className="border-t border-hairline">
                <a href={n.url} target="_blank" rel="noreferrer" className="group block py-3">
                  <div className="text-sm leading-snug font-semibold group-hover:underline">{n.title}</div>
                  {n.summary && <div className="mt-1 line-clamp-2 text-xs text-ink-2">{n.summary}</div>}
                  <div className="mt-1 text-xs text-ink-2">{n.source}</div>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

async function WeatherLine({ lat, lon, tz, city }: { lat: number; lon: number; tz: string; city: string }) {
  const weather = await getWeather(lat, lon, tz).catch(() => null);
  if (!weather) return <span className="muted">Weather unavailable</span>;
  return (
    <span className="text-ink-2">
      <span className="tabular text-lg font-bold text-ink">{weather.tempNow}°</span>{" "}
      {weather.summary} · {weather.tempMin}–{weather.tempMax}° · rain {weather.rainChance}% · {city}
    </span>
  );
}
