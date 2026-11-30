import "server-only";
import { and, asc, count, eq, gte, lte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { todayIn } from "@/lib/dates";
import { firstDueDates, review } from "./review";

export type Card = typeof schema.flashcards.$inferSelect;
type NewCard = { front: string; back: string; sourceId?: number | null; checkId?: number | null; notePath?: string | null };

const { flashcards } = schema;

async function ownerToday(): Promise<string> {
  return todayIn((await getSettings()).timezone);
}

/** Adds new cards, spreading their first due dates so no day gets more than NEW_PER_DAY new ones. */
export async function insertCards(rows: NewCard[]): Promise<void> {
  if (!rows.length) return;
  const db = await getDb();
  const today = await ownerToday();
  const existing = await db
    .select({ dueOn: flashcards.dueOn, n: count() })
    .from(flashcards)
    .where(and(eq(flashcards.step, 0), gte(flashcards.dueOn, today)))
    .groupBy(flashcards.dueOn);
  const byDay = new Map(existing.map((r) => [r.dueOn, Number(r.n)]));
  const dates = firstDueDates(rows.length, byDay, today);
  await db.insert(flashcards).values(rows.map((r, i) => ({
    front: r.front, back: r.back, sourceId: r.sourceId ?? null, checkId: r.checkId ?? null, notePath: r.notePath ?? null, dueOn: dates[i],
  })));
}

export async function dueCards(today: string): Promise<Card[]> {
  const db = await getDb();
  return db.select().from(flashcards)
    .where(and(eq(flashcards.paused, false), lte(flashcards.dueOn, today)))
    .orderBy(asc(flashcards.dueOn), asc(flashcards.id));
}

export async function countDue(today: string): Promise<number> {
  const db = await getDb();
  const [r] = await db.select({ n: count() }).from(flashcards)
    .where(and(eq(flashcards.paused, false), lte(flashcards.dueOn, today)));
  return Number(r?.n ?? 0);
}

/** Records a review using the owner's today; a second review on the same day is ignored. */
export async function reviewCard(id: number, knew: boolean): Promise<void> {
  const db = await getDb();
  const [card] = await db.select().from(flashcards).where(eq(flashcards.id, id));
  if (!card) return;
  const next = review(card, knew, await ownerToday());
  if (!next) return;
  await db.update(flashcards).set(next).where(eq(flashcards.id, id));
}

export async function updateCard(id: number, fields: { front?: string; back?: string }): Promise<void> {
  const db = await getDb();
  const set: { front?: string; back?: string } = {};
  if (fields.front !== undefined) set.front = fields.front;
  if (fields.back !== undefined) set.back = fields.back;
  if (!Object.keys(set).length) return;
  await db.update(flashcards).set(set).where(eq(flashcards.id, id));
}

export async function deleteCard(id: number): Promise<void> {
  const db = await getDb();
  await db.delete(flashcards).where(eq(flashcards.id, id));
}

export async function setPaused(id: number, paused: boolean): Promise<void> {
  const db = await getDb();
  await db.update(flashcards).set({ paused }).where(eq(flashcards.id, id));
}
