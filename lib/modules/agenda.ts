import "server-only";
import { and, asc, eq, lte, isNull, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { addDays, type ISODate } from "@/lib/dates";
import { getEvents, type CalEvent } from "@/lib/integrations/caldav";
import { upcomingBills } from "./finance/queries";

export type AgendaItem = {
  date: ISODate; time?: string; title: string;
  kind: "event" | "reminder" | "subscription" | "instalment" | "card"; amount?: number; detail?: string;
  reminderId?: number; // set for reminders created in the app, which can be completed here
  card?: { id: number; statement: ISODate; paid: boolean }; // card payments, which can be ticked as paid
  overdueSince?: ISODate; // original due date of an overdue reminder (shown under today)
};

function localParts(iso: string, tz: string): { date: ISODate; time?: string } {
  if (iso.length === 10) return { date: iso };
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);
  return { date, time };
}

/** Events, reminders and bills between today and today+days (inclusive), in local time. */
export async function agenda(today: ISODate, days: number, tz: string): Promise<{ items: AgendaItem[]; calendarError?: string }> {
  const to = addDays(today, days);
  const db = await getDb();
  // Wide UTC window, then trimmed by local date below.
  const fromIso = new Date(Date.parse(today) - 86_400_000).toISOString();
  const toIso = new Date(Date.parse(to) + 2 * 86_400_000).toISOString();

  let events: CalEvent[] = [];
  let calendarError: string | undefined;
  try { events = await getEvents(fromIso, toIso, tz); } catch (e) { calendarError = (e as Error).message; }

  const rems = await db.select().from(schema.reminders)
    .where(and(eq(schema.reminders.done, false), or(isNull(schema.reminders.dueAt), lte(schema.reminders.dueAt, new Date(toIso)))))
    .orderBy(asc(schema.reminders.dueAt));
  const bills = await upcomingBills(today, to);

  const items: AgendaItem[] = [
    ...events.map((e) => ({ ...localParts(e.start, tz), ...(e.allDay ? { time: undefined } : {}), title: e.title, kind: "event" as const, detail: e.location || e.calendar })),
    ...rems.map((r) => {
      // Overdue/undated reminders show on today; overdue ones keep their original date.
      const p = r.dueAt ? localParts(r.dueAt.toISOString(), tz) : { date: today };
      return { ...(p.date < today ? { date: today, time: undefined, overdueSince: p.date } : p), title: r.title, kind: "reminder" as const, reminderId: r.id };
    }),
    ...bills.map((b) => ({
      date: b.date, title: b.title, kind: b.kind, amount: b.amount,
      ...(b.kind === "card" && b.statement ? { card: { id: b.refId, statement: b.statement, paid: Boolean(b.paid) } } : {}),
    })),
  ].filter((i) => i.date >= today && i.date <= to);

  items.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
  return { items, calendarError };
}

