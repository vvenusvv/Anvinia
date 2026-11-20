import "server-only";
import { and, asc, desc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { addMonths, monthEnd, monthStart, todayIn, type ISODate } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { converterFor } from "@/lib/integrations/fx";
import { formatMoney } from "@/lib/format";
import { billedPlan, cardPaymentsDue, cardSummary } from "./cards";
import {
  instalmentOccurrences, instalmentStatus, monthSummary, monthlyCost, monthlyRepayment, rollForward,
  subscriptionOccurrences, type DueItem,
} from "./logic";

/**
 * Rewrites the money fields of foreign-currency rows into the home currency so every total adds up.
 * `orig` keeps the entered amounts (for edit forms and display); `fxMissing` marks rows with no rate (counted as 0).
 */
async function toHome<T extends { currency: string | null }, K extends keyof T & string>(rows: T[], keys: K[]) {
  const s = await getSettings();
  const conv = await converterFor(s.currency, rows.map((r) => r.currency));
  return rows.map((r) => {
    const orig = {} as Pick<T, K>;
    const out = { ...r, orig, foreign: !!r.currency && r.currency !== s.currency, fxMissing: false };
    for (const k of keys) {
      orig[k] = r[k];
      const v = conv(r[k] as string, r.currency);
      if (v === null) out.fxMissing = true;
      (out as Record<string, unknown>)[k] = (v ?? 0).toFixed(2);
    }
    return out;
  });
}

export async function listCategories() {
  const db = await getDb();
  return db.select().from(schema.categories).orderBy(asc(schema.categories.name));
}

export async function monthTransactions(month: ISODate) {
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.transactions.id, date: schema.transactions.date, amount: schema.transactions.amount,
      type: schema.transactions.type, description: schema.transactions.description,
      source: schema.transactions.source, category: schema.categories.name,
      categoryId: schema.transactions.categoryId, cardId: schema.transactions.cardId, card: schema.cards.name,
      currency: schema.transactions.currency,
    })
    .from(schema.transactions)
    .leftJoin(schema.categories, eq(schema.transactions.categoryId, schema.categories.id))
    .leftJoin(schema.cards, eq(schema.transactions.cardId, schema.cards.id))
    .where(and(gte(schema.transactions.date, monthStart(month)), lte(schema.transactions.date, monthEnd(month))))
    .orderBy(desc(schema.transactions.date), desc(schema.transactions.id));
  return toHome(rows, ["amount"]);
}

export async function listSubscriptions() {
  const db = await getDb();
  return toHome(await db.select().from(schema.subscriptions).orderBy(asc(schema.subscriptions.nextBillDate)), ["amount"]);
}

export async function listCards() {
  const db = await getDb();
  return db.select().from(schema.cards).orderBy(asc(schema.cards.name));
}

/** Card transactions in a window, for statement totals. */
async function cardTransactions(from: ISODate, to: ISODate) {
  const db = await getDb();
  const rows = await db.select({ date: schema.transactions.date, amount: schema.transactions.amount, type: schema.transactions.type, cardId: schema.transactions.cardId, currency: schema.transactions.currency })
    .from(schema.transactions)
    .where(and(isNotNull(schema.transactions.cardId), gte(schema.transactions.date, from), lte(schema.transactions.date, to)));
  return toHome(rows, ["amount"]);
}

type Sub = Awaited<ReturnType<typeof listSubscriptions>>[number];

/** Subscription bills charged to a card, as card transactions (never before the subscription was added). */
function subscriptionCharges(subs: Sub[], from: ISODate, to: ISODate, tz: string) {
  return subs.filter((s) => s.cardId != null).flatMap((s) => {
    const added = todayIn(tz, s.createdAt); // local day, not UTC
    return subscriptionOccurrences(s, added > from ? added : from, to)
      .map((o) => ({ date: o.date, amount: o.amount, type: "expense" as const, cardId: s.cardId }));
  });
}

export async function listInstalments() {
  const db = await getDb();
  return toHome(await db.select().from(schema.instalments).orderBy(asc(schema.instalments.startDate)), ["principal", "monthlyAmount"]);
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
  const [txs, subs, rawPlans, cards, realCardTxs, s] = await Promise.all([
    monthTransactions(today), listSubscriptions(), listInstalments(), listCards(),
    cardTransactions(addMonths(today, -3), today), getSettings(),
  ]);
  const cardTxs = [...realCardTxs, ...subscriptionCharges(subs, addMonths(today, -3), addMonths(today, 2), s.timezone)];
  const plans = rawPlans.map((p) => billedPlan(p, cards));
  return {
    summary: monthSummary(txs),
    transactions: txs,
    subscriptions: subs.map((s) => ({ ...s, monthly: monthlyCost(s), card: cards.find((c) => c.id === s.cardId) })),
    subscriptionMonthly: subs.reduce((t, s) => t + monthlyCost(s), 0),
    instalments: plans.map((p) => ({ ...p, status: instalmentStatus(p, today), card: cards.find((c) => c.id === p.cardId) })),
    repayment: monthlyRepayment(plans, today),
    cards: cards.map((c) => ({ ...c, ...cardSummary(c, today, cardTxs, rawPlans) })),
  };
}

/** Bills (subscriptions + instalments) falling due between from..to. */
export async function upcomingBills(from: ISODate, to: ISODate): Promise<DueItem[]> {
  const db = await getDb();
  const [subs, plans, cards, realCardTxs, s, paidRows] = await Promise.all([
    listSubscriptions(), listInstalments(), listCards(), cardTransactions(addMonths(from, -4), to), getSettings(),
    db.select().from(schema.cardPayments),
  ]);
  const paid = new Set(paidRows.map((r) => `${r.cardId}:${r.statementDate}`));
  const cardTxs = [...realCardTxs, ...subscriptionCharges(subs, addMonths(from, -4), to, s.timezone)];
  // "· on HSBC Visa" for card-billed items, "(¥1,500)" for foreign-currency ones.
  const label = (title: string, x: { cardId: number | null; foreign: boolean; currency: string | null }, orig: string) =>
    title + (x.foreign && x.currency ? ` (${formatMoney(orig, x.currency, s.locale)})` : "")
      + (x.cardId != null ? ` · on ${cards.find((c) => c.id === x.cardId)?.name ?? "card"}` : "");
  return [
    ...subs.flatMap((x) => subscriptionOccurrences({ ...x, nextBillDate: rollForward(x.nextBillDate, x.cycle, from) }, from, to)
      .map((o) => ({ ...o, title: label(o.title, x, x.orig.amount) }))),
    ...plans.flatMap((p) => instalmentOccurrences(billedPlan(p, cards), from, to)
      .map((o) => ({ ...o, title: label(o.title, p, p.orig.monthlyAmount) }))),
    ...cardPaymentsDue(cards, from, to, from, cardTxs, plans).map((c) => ({ ...c, paid: paid.has(`${c.refId}:${c.statement}`) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
