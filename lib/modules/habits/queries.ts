import "server-only";
import { and, asc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { addDays, todayIn, type ISODate } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { completionRate, streaks } from "./logic";

export async function habitsWithStats(today: ISODate) {
  const db = await getDb();
  const { timezone } = await getSettings();
  const habits = await db.select().from(schema.habits).where(eq(schema.habits.archived, false)).orderBy(asc(schema.habits.id));
  const logs = await db.select().from(schema.habitLogs).where(gte(schema.habitLogs.date, addDays(today, -730)));
  return habits.map((h) => {
    const set = new Set(logs.filter((l) => l.habitId === h.id).map((l) => l.date));
    const createdAt = todayIn(timezone, h.createdAt); // local day, not UTC
    const last7 = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      return { date: d, done: set.has(d) };
    });
    return { ...h, ...streaks({ days: h.days, createdAt }, set, today), rate30: completionRate({ days: h.days, createdAt }, set, today), last7 };
  });
}

export async function toggleHabitLog(habitId: number, date: ISODate) {
  const db = await getDb();
  const where = and(eq(schema.habitLogs.habitId, habitId), eq(schema.habitLogs.date, date));
  const existing = await db.select().from(schema.habitLogs).where(where);
  if (existing.length) await db.delete(schema.habitLogs).where(where);
  else await db.insert(schema.habitLogs).values({ habitId, date }).onConflictDoNothing();
  return !existing.length;
}
