import { addDays, addMonths, daysInMonth, monthDiff, monthEnd, monthStart, parse, type ISODate } from "@/lib/dates";
import { createHash } from "node:crypto";

export type Cycle = "weekly" | "monthly" | "quarterly" | "yearly";

export type SubscriptionLike = {
  id: number; name: string; amount: string | number; cycle: Cycle; nextBillDate: ISODate; status: string;
};

export type InstalmentLike = {
  id: number; name: string; principal: string | number; monthlyAmount: string | number;
  startDate: ISODate; dueDay: number; monthsTotal: number;
};

export type DueItem = { date: ISODate; title: string; amount: number; kind: "subscription" | "instalment" | "card"; refId: number };

const n = (v: string | number) => (typeof v === "number" ? v : Number(v));

function step(d: ISODate, cycle: Cycle, times = 1): ISODate {
  switch (cycle) {
    case "weekly": return addDays(d, 7 * times);
    case "monthly": return addMonths(d, times);
    case "quarterly": return addMonths(d, 3 * times);
    case "yearly": return addMonths(d, 12 * times);
  }
}

/** Roll a bill date forward until it is on or after `today`. */
export function rollForward(next: ISODate, cycle: Cycle, today: ISODate): ISODate {
  if (next >= today) return next;
  // Step from the original date by k cycles (avoids cumulative month-end drift).
  let k = 1;
  while (step(next, cycle, k) < today) k++;
  return step(next, cycle, k);
}

/** All bill dates of a subscription between from..to (inclusive). */
export function subscriptionOccurrences(s: SubscriptionLike, from: ISODate, to: ISODate): DueItem[] {
  if (s.status !== "active") return [];
  const out: DueItem[] = [];
  // Earlier bills (before nextBillDate) that fall in the window, e.g. for a card statement.
  let k = 0;
  while (k > -500 && step(s.nextBillDate, s.cycle, k - 1) >= from) k--;
  let d = step(s.nextBillDate, s.cycle, k);
  while (d <= to && k < 500) {
    if (d >= from) out.push({ date: d, title: s.name, amount: n(s.amount), kind: "subscription", refId: s.id });
    k++;
    d = step(s.nextBillDate, s.cycle, k);
  }
  return out;
}

/** Due date of payment #i (0-based) of an instalment plan. */
export function instalmentDueDate(p: InstalmentLike, i: number): ISODate {
  // First payment is in the start month on dueDay (or the next month if dueDay already passed).
  const start = p.startDate;
  const startDay = parse(start).getUTCDate();
  const offset = p.dueDay >= startDay ? 0 : 1;
  return addMonths(monthStart(start), i + offset, p.dueDay);
}

export function instalmentOccurrences(p: InstalmentLike, from: ISODate, to: ISODate): DueItem[] {
  const out: DueItem[] = [];
  for (let i = 0; i < p.monthsTotal; i++) {
    const d = instalmentDueDate(p, i);
    if (d > to) break;
    if (d >= from) out.push({ date: d, title: `${p.name} (${i + 1}/${p.monthsTotal})`, amount: n(p.monthlyAmount), kind: "instalment", refId: p.id });
  }
  return out;
}

export type InstalmentStatus = {
  id: number; name: string; paid: number; remaining: number; remainingBalance: number;
  nextDue: ISODate | null; monthly: number; done: boolean;
};

export function instalmentStatus(p: InstalmentLike, today: ISODate): InstalmentStatus {
  let paid = 0;
  let nextDue: ISODate | null = null;
  for (let i = 0; i < p.monthsTotal; i++) {
    const d = instalmentDueDate(p, i);
    if (d <= today) paid++;
    else { nextDue = d; break; }
  }
  const monthly = n(p.monthlyAmount);
  const remaining = p.monthsTotal - paid;
  return { id: p.id, name: p.name, paid, remaining, remainingBalance: round(remaining * monthly), nextDue, monthly, done: remaining === 0 };
}

export type MonthlyRepayment = {
  total: number;      // all instalment payments falling in this month
  dueToDate: number;  // payments with due date <= today
  upcoming: number;   // payments still to come this month
  items: DueItem[];
};

/** "Monthly repayment amount as at current date". */
export function monthlyRepayment(plans: InstalmentLike[], today: ISODate): MonthlyRepayment {
  const items = plans.flatMap((p) => instalmentOccurrences(p, monthStart(today), monthEnd(today)))
    .sort((a, b) => a.date.localeCompare(b.date));
  const total = round(items.reduce((s, i) => s + i.amount, 0));
  const dueToDate = round(items.filter((i) => i.date <= today).reduce((s, i) => s + i.amount, 0));
  return { total, dueToDate, upcoming: round(total - dueToDate), items };
}

/** Normalised monthly cost of a subscription. */
export function monthlyCost(s: SubscriptionLike): number {
  if (s.status !== "active") return 0;
  const a = n(s.amount);
  return round({ weekly: (a * 52) / 12, monthly: a, quarterly: a / 3, yearly: a / 12 }[s.cycle]);
}

export type TxLike = { date: ISODate; amount: string | number; type: "income" | "expense"; fixed: boolean; category?: string | null };

export function monthSummary(txs: TxLike[]) {
  let income = 0, fixed = 0, variable = 0;
  const byCategory = new Map<string, number>();
  for (const t of txs) {
    const a = n(t.amount);
    if (t.type === "income") { income += a; continue; }
    if (t.fixed) fixed += a; else variable += a;
    const c = t.category || "Uncategorised";
    byCategory.set(c, (byCategory.get(c) ?? 0) + a);
  }
  const expense = fixed + variable;
  return {
    income: round(income), fixed: round(fixed), variable: round(variable), expense: round(expense),
    net: round(income - expense),
    byCategory: [...byCategory.entries()].map(([name, total]) => ({ name, total: round(total) })).sort((a, b) => b.total - a.total),
  };
}

/** Stable hash used to detect duplicate transactions across manual, Shortcut and statement sources. */
export function dedupeHash(t: { date: ISODate; amount: number | string; type: string; description: string }): string {
  const desc = t.description.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  return createHash("sha256").update(`${t.date}|${n(t.amount).toFixed(2)}|${t.type}|${desc}`).digest("hex").slice(0, 32);
}

/** Loose match: same date (±1 day) and same amount — used to flag statement rows already recorded. */
export function looselyMatches(a: { date: ISODate; amount: number }, b: { date: ISODate; amount: number }): boolean {
  if (Math.abs(a.amount - b.amount) > 0.005) return false;
  return a.date === b.date || addDays(a.date, 1) === b.date || addDays(b.date, 1) === a.date;
}

export function round(x: number): number {
  return Math.round(x * 100) / 100;
}

export { daysInMonth, monthDiff };
