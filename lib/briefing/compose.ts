import "server-only";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { getWeather, type Weather } from "@/lib/integrations/weather";
import { getUnread, gmailConfigured, type UnreadMail } from "@/lib/integrations/gmail";
import { agenda, type AgendaItem } from "@/lib/modules/agenda";
import { financeOverview } from "@/lib/modules/finance/queries";
import { newsFor } from "@/lib/modules/insights/news";
import { habitsWithStats } from "@/lib/modules/habits/queries";
import { countDue } from "@/lib/modules/knowledge/cards";
import type { Briefing } from "./types";

async function safe<T>(fn: () => Promise<T>, errors: string[], label: string): Promise<T | null> {
  try { return await fn(); } catch (e) { errors.push(`${label}: ${(e as Error).message}`); return null; }
}

export async function composeBriefing(now = new Date()): Promise<Briefing> {
  const s = await getSettings();
  const today = todayIn(s.timezone, now);
  const errors: string[] = [];

  const [weather, ag, finance, news, mail, habits, cardsDue] = await Promise.all([
    safe<Weather>(() => getWeather(Number(s.latitude), Number(s.longitude), s.timezone), errors, "Weather"),
    safe(() => agenda(today, 0, s.timezone), errors, "Agenda"),
    safe(() => financeOverview(today), errors, "Finance"),
    safe(() => newsFor(today), errors, "News"),
    gmailConfigured() ? safe<UnreadMail>(() => getUnread(5), errors, "Gmail") : Promise.resolve(null),
    safe(() => habitsWithStats(today), errors, "Habits"),
    safe(() => countDue(today), errors, "Knowledge"),
  ]);
  if (ag?.calendarError) errors.push(`Calendar: ${ag.calendarError}`);

  const items: AgendaItem[] = ag?.items ?? [];
  return {
    date: today,
    generatedAt: now.toISOString(),
    timezone: s.timezone,
    locale: s.locale,
    currency: s.currency,
    city: s.city,
    weather,
    events: items.filter((i) => i.kind === "event"),
    reminders: items.filter((i) => i.kind === "reminder"),
    bills: items.filter((i) => i.kind === "subscription" || i.kind === "instalment" || (i.kind === "card" && !i.card?.paid)),
    repayment: finance ? { total: finance.repayment.total, dueToDate: finance.repayment.dueToDate, upcoming: finance.repayment.upcoming } : null,
    news: news ? { highlight: news.highlight, items: news.items.slice(0, 6).map((n) => ({ title: n.title, url: n.url, source: n.source, summary: n.summary })) } : null,
    mail,
    habits: habits?.filter((h) => h.dueToday).map((h) => ({ name: h.name, emoji: h.emoji, streak: h.current, done: h.doneToday })) ?? [],
    cardsDue: cardsDue ?? 0,
    errors,
  };
}
