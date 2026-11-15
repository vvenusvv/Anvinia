import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, Newspaper, Repeat, Wallet, HeartPulse, BookOpen, CloudSun, Bell, Settings } from "lucide-react";
import { Card, Empty, Badge } from "@/components/ui";
import { Clock } from "@/components/Clock";
import { HabitCheck } from "@/components/HabitCheck";
import { getSettings } from "@/lib/settings";
import { addDays, todayIn } from "@/lib/dates";
import { agenda, type AgendaItem } from "@/lib/modules/agenda";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { financeOverview } from "@/lib/modules/finance/queries";
import { newsFor } from "@/lib/modules/insights/news";
import { getWeather } from "@/lib/integrations/weather";
import { formatDay, formatMoney } from "@/lib/format";
import { addReminder, completeReminder } from "./actions";

export const dynamic = "force-dynamic";

const KIND: Record<AgendaItem["kind"], string> = { event: "📅", reminder: "⏰", subscription: "🔁", instalment: "💳" };

function AgendaList({ items, locale, currency, today }: { items: AgendaItem[]; locale: string; currency: string; today: string }) {
  if (!items.length) return <Empty>Nothing scheduled</Empty>;
  const byDay = new Map<string, AgendaItem[]>();
  for (const i of items) byDay.set(i.date, [...(byDay.get(i.date) ?? []), i]);
  return (
    <div className="space-y-3">
      {[...byDay].map(([day, list]) => (
        <div key={day}>
          <div className="label">{day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : formatDay(day, locale)}</div>
          <ul className="divide-hair">
            {list.map((i, k) => (
              <li key={k} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-5 text-center">{KIND[i.kind]}</span>
                <span className="tabular muted w-12 shrink-0 text-xs">{i.time ?? "—"}</span>
                <span className="min-w-0 flex-1 truncate">{i.title}</span>
                {i.amount != null && <span className="tabular text-expense text-xs font-semibold">{formatMoney(i.amount, currency, locale)}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const s = await getSettings();
  const today = todayIn(s.timezone);
  const days = range === "month" ? 30 : 7;
  const [ag, habits, fin, news] = await Promise.all([
    agenda(today, days, s.timezone),
    habitsWithStats(today),
    financeOverview(today),
    newsFor(today),
  ]);
  const money = (v: number) => formatMoney(v, s.currency, s.locale);
  const dueHabits = habits.filter((h) => h.dueToday);
  const doneCount = dueHabits.filter((h) => h.doneToday).length;
  const reminders = ag.items.filter((i) => i.kind === "reminder");

  return (
    <div className="grid gap-4 md:grid-cols-6">
      {/* Clock + weather */}
      <Card className="md:col-span-4">
        <Link href="/settings" aria-label="Settings" className="muted absolute -top-1 right-0 z-10 p-1 lg:hidden"><Settings size={18} /></Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Clock timezone={s.timezone} locale={s.locale} />
          <Suspense fallback={<div className="muted text-sm">Loading weather…</div>}>
            <WeatherBlock lat={Number(s.latitude)} lon={Number(s.longitude)} tz={s.timezone} city={s.city} />
          </Suspense>
        </div>
      </Card>

      {/* Habit check-in */}
      <Card className="md:col-span-2" title="Check-in" icon={<Repeat size={16} />} href="/habits"
        action={dueHabits.length ? <Badge tone={doneCount === dueHabits.length ? "good" : "accent"}>{doneCount}/{dueHabits.length}</Badge> : null}>
        {dueHabits.length ? (
          <div className="divide-hair">
            {dueHabits.map((h) => <HabitCheck key={h.id} id={h.id} emoji={h.emoji} name={h.name} done={h.doneToday} streak={h.current} compact />)}
          </div>
        ) : <Empty><Link href="/habits" className="underline">Add a habit</Link> to start a streak</Empty>}
      </Card>

      {/* Upcoming */}
      <Card className="md:col-span-4 md:row-span-2" title="Upcoming" icon={<CalendarDays size={16} />}
        action={
          <div className="glass glass-pill flex p-0.5 text-xs font-semibold">
            <Link href="/" className={`rounded-full px-3 py-1 ${days === 7 ? "bg-[var(--glass-strong)]" : "muted"}`}>Week</Link>
            <Link href="/?range=month" className={`rounded-full px-3 py-1 ${days === 30 ? "bg-[var(--glass-strong)]" : "muted"}`}>Month</Link>
          </div>
        }>
        {ag.calendarError && <p className="mb-2 text-xs text-[var(--warn)]">Calendar: {ag.calendarError}</p>}
        <AgendaList items={ag.items} locale={s.locale} currency={s.currency} today={today} />
      </Card>

      {/* Money snapshot */}
      <Card className="md:col-span-2" title="This month" icon={<Wallet size={16} />} href="/finance">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="muted">Income</dt><dd className="tabular text-income font-semibold">{money(fin.summary.income)}</dd></div>
          <div className="flex justify-between"><dt className="muted">Spent</dt><dd className="tabular text-expense font-semibold">{money(fin.summary.expense)}</dd></div>
          <div className="flex justify-between border-t border-hairline pt-2"><dt className="muted">Repayments due to date</dt><dd className="tabular font-semibold">{money(fin.repayment.dueToDate)}</dd></div>
          <div className="flex justify-between"><dt className="muted">Still to pay</dt><dd className="tabular">{money(fin.repayment.upcoming)}</dd></div>
        </dl>
      </Card>

      {/* Reminders */}
      <Card className="md:col-span-2" title="Reminders" icon={<Bell size={16} />}>
        <form action={addReminder} className="mb-2 flex gap-2">
          <input name="title" placeholder="Add a reminder…" className="field" required />
          <button className="btn btn-sm shrink-0" aria-label="Add">＋</button>
        </form>
        <ul className="divide-hair text-sm">
          {reminders.slice(0, 6).map((r, i) => (
            <li key={i} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 truncate">{r.title}</span>
              <span className="muted text-xs">{r.date === today ? r.time ?? "today" : formatDay(r.date, s.locale)}</span>
            </li>
          ))}
          {!reminders.length && <Empty>All clear</Empty>}
        </ul>
        <ReminderDone />
      </Card>

      {/* News */}
      <Card className="md:col-span-6" title="News highlights" icon={<Newspaper size={16} />} href="/insights">
        {news.highlight && <p className="mb-3 text-sm leading-relaxed text-ink-2">{news.highlight}</p>}
        {news.items.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {news.items.slice(0, 6).map((n) => (
              <li key={n.id}>
                <a href={n.url} target="_blank" rel="noreferrer" className="glass glass-strong block h-full p-3 transition hover:-translate-y-0.5">
                  <div className="muted text-[0.7rem] font-semibold uppercase">{n.source}</div>
                  <div className="mt-1 text-sm leading-snug font-semibold">{n.title}</div>
                  {n.summary && <div className="muted mt-1 line-clamp-2 text-xs">{n.summary}</div>}
                </a>
              </li>
            ))}
          </ul>
        ) : <Empty>Today&apos;s news hasn&apos;t been collected yet. It is fetched with the daily briefing, or from <Link className="underline" href="/insights">Insights</Link>.</Empty>}
      </Card>

      {/* Module entrances */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 md:col-span-6">
        {[
          { href: "/finance", label: "Finance", icon: Wallet, note: `${fin.subscriptions.filter((x) => x.status === "active").length} subscriptions` },
          { href: "/habits", label: "Habits", icon: Repeat, note: `${habits.length} tracked` },
          { href: "/health", label: "Health", icon: HeartPulse, note: "Weekly stats" },
          { href: "/insights", label: "Insights", icon: Newspaper, note: `${news.items.length} stories today` },
          { href: "/knowledge", label: "Knowledge", icon: BookOpen, note: "Notes & quizzes" },
        ].map(({ href, label, icon: Icon, note }) => (
          <Link key={href} href={href} className="glass p-4 transition hover:-translate-y-0.5">
            <Icon size={22} className="text-accent" />
            <div className="mt-2 font-semibold">{label}</div>
            <div className="muted text-xs">{note}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

async function WeatherBlock({ lat, lon, tz, city }: { lat: number; lon: number; tz: string; city: string }) {
  const weather = await getWeather(lat, lon, tz).catch(() => null);
  if (!weather) return <div className="muted flex items-center gap-1 text-sm"><CloudSun size={16} /> Weather unavailable</div>;
  return (
    <div className="text-right">
      <div className="text-4xl">{weather.emoji}</div>
      <div className="tabular text-2xl font-bold">{weather.tempNow}°</div>
      <div className="muted text-xs">{weather.summary} · {weather.tempMin}–{weather.tempMax}° · 🌧️ {weather.rainChance}%</div>
      <div className="muted text-xs">{city}</div>
    </div>
  );
}

async function ReminderDone() {
  // App reminders can be completed here; Apple reminders sync back from the Shortcut.
  const { getDb, schema } = await import("@/lib/db");
  const { and, eq } = await import("drizzle-orm");
  const db = await getDb();
  const open = await db.select().from(schema.reminders).where(and(eq(schema.reminders.done, false), eq(schema.reminders.source, "app"))).limit(6);
  if (!open.length) return null;
  return (
    <details className="mt-2 text-xs">
      <summary className="muted">Mark done…</summary>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {open.map((r) => (
          <form key={r.id} action={completeReminder.bind(null, r.id)}>
            <button className="btn btn-ghost btn-sm">✓ {r.title}</button>
          </form>
        ))}
      </div>
    </details>
  );
}
