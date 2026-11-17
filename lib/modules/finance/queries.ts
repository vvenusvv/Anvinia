import "server-only";
import { and, asc, desc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { addDays, addMonths, monthEnd, monthStart, type ISODate } from "@/lib/dates";
import { billedPlan, cardPaymentsDue, cardSummary } from "./cards";
import {
  instalmentOccurrences, instalmentStatus, monthSummary, monthlyCost, monthlyRepayment, rollForward,
  subscriptionOccurrences, type DueItem,
} from "./logic";

export async function listCategories() {
  const db = await getDb();
  return db.select().from(schema.categories).orderBy(asc(schema.categories.name));
}

export async function monthTransactions(month: ISODate) {
  const db = await getDb();
  return db
    .select({
      id: schema.transactions.id, date: schema.transactions.date, amount: schema.transactions.amount,
      type: schema.transactions.type, fixed: schema.transactions.fixed, description: schema.transactions.description,
      source: schema.transactions.source, category: schema.categories.name,
      categoryId: schema.transactions.categoryId, cardId: schema.transactions.cardId, card: schema.cards.name,
    })
    .from(schema.transactions)
    .leftJoin(schema.categories, eq(schema.transactions.categoryId, schema.categories.id))
    .leftJoin(schema.cards, eq(schema.transactions.cardId, schema.cards.id))
    .where(and(gte(schema.transactions.date, monthStart(month)), lte(schema.transactions.date, monthEnd(month))))
    .orderBy(desc(schema.transactions.date), desc(schema.transactions.id));
}

export async function listSubscriptions() {
  const db = await getDb();
  return db.select().from(schema.subscriptions).orderBy(asc(schema.subscriptions.nextBillDate));
}

export async function listCards() {
  const db = await getDb();
  return db.select().from(schema.cards).orderBy(asc(schema.cards.name));
}

/** Card transactions in a window, for statement totals. */
async function cardTransactions(from: ISODate, to: ISODate) {
  const db = await getDb();
  return db.select({ date: schema.transactions.date, amount: schema.transactions.amount, type: schema.transactions.type, cardId: schema.transactions.cardId })
    .from(schema.transactions)
    .where(and(isNotNull(schema.transactions.cardId), gte(schema.transactions.date, from), lte(schema.transactions.date, to)));
}

export async function listInstalments() {
  const db = await getDb();
  return db.select().from(schema.instalments).orderBy(asc(schema.instalments.startDate));
}

/** Moves past-due subscription bill dates forward. Run daily by cron and on page loads. */
export async function rollSubscriptions(today: ISODate) {
  const db = await getDb();
  const subs = await db.select().from(schema.subscriptions);
  for (const s of subs) {
    const next = rollForward(s.nextBillDate, s.cycle, today);
    if (next !== s.nextBillDate) {
      await db.update(schema.subscriptions).set({ nextBillDate: next }).where(eq(schema.subscriptions.id, s.id));
    }
  }
}

export async function financeOverview(today: ISODate) {
  await rollSubscriptions(today);
  const [txs, subs, rawPlans, cards, cardTxs] = await Promise.all([
    monthTransactions(today), listSubscriptions(), listInstalments(), listCards(),
    cardTransactions(addMonths(today, -3), today),
  ]);
  const plans = rawPlans.map((p) => billedPlan(p, cards));
  return {
    summary: monthSummary(txs),
    transactions: txs,
    subscriptions: subs.map((s) => ({ ...s, monthly: monthlyCost(s) })),
    subscriptionMonthly: subs.reduce((t, s) => t + monthlyCost(s), 0),
    instalments: plans.map((p) => ({ ...p, status: instalmentStatus(p, today), card: cards.find((c) => c.id === p.cardId) })),
    repayment: monthlyRepayment(plans, today),
    cards: cards.map((c) => ({ ...c, ...cardSummary(c, today, cardTxs, rawPlans) })),
  };
}

/** Bills (subscriptions + instalments) falling due between from..to. */
export async function upcomingBills(from: ISODate, to: ISODate): Promise<DueItem[]> {
  const [subs, plans, cards, cardTxs] = await Promise.all([
    listSubscriptions(), listInstalments(), listCards(), cardTransactions(addMonths(from, -4), to),
  ]);
  return [
    ...subs.flatMap((s) => subscriptionOccurrences({ ...s, nextBillDate: rollForward(s.nextBillDate, s.cycle, from) }, from, to)),
    ...plans.flatMap((p) => instalmentOccurrences(billedPlan(p, cards), from, to)
      .map((o) => p.cardId != null ? { ...o, title: `${o.title} · on ${cards.find((c) => c.id === p.cardId)?.name ?? "card"}` } : o)),
    ...cardPaymentsDue(cards, from, to, from, cardTxs, plans),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
