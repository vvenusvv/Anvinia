import { addDays, addMonths, monthStart, type ISODate } from "@/lib/dates";
import { instalmentOccurrences, round, type DueItem, type InstalmentLike } from "./logic";

export type CardLike = { id: number; name: string; statementDay: number; dueDay: number };
type CardTx = { date: ISODate; amount: string | number; type: "income" | "expense"; cardId: number | null };
type CardPlan = InstalmentLike & { cardId: number | null };

/** The card's statement date in the month containing `d` (day clamped to month end). */
function statementIn(d: ISODate, day: number): ISODate {
  return addMonths(monthStart(d), 0, day);
}

/** Statement that a purchase on `d` lands on: the first statement date on or after it. */
export function statementOnOrAfter(d: ISODate, day: number): ISODate {
  const s = statementIn(d, day);
  return s >= d ? s : statementIn(addMonths(monthStart(d), 1), day);
}

/** The last statement date strictly before `d`. */
export function statementBefore(d: ISODate, day: number): ISODate {
  const s = statementIn(d, day);
  return s < d ? s : statementIn(addMonths(monthStart(d), -1), day);
}

/** Payment due date for a statement: the first `dueDay` after the statement date. */
export function paymentDue(statement: ISODate, dueDay: number): ISODate {
  const d = addMonths(monthStart(statement), 0, dueDay);
  return d > statement ? d : addMonths(monthStart(statement), 1, dueDay);
}

/** A plan billed to a card is charged on the card's statement date instead of its own due day. */
export function billedPlan<P extends CardPlan>(p: P, cards: CardLike[]): P {
  const card = p.cardId != null ? cards.find((c) => c.id === p.cardId) : undefined;
  return card ? { ...p, dueDay: card.statementDay } : p;
}

export type Statement = { start: ISODate; end: ISODate; due: ISODate; total: number };

/** Charges on the statement closing on `end`: card purchases minus refunds, plus instalments billed to it. */
export function statement(card: CardLike, end: ISODate, txs: CardTx[], plans: CardPlan[]): Statement {
  const start = addDays(statementBefore(end, card.statementDay), 1);
  let total = 0;
  for (const t of txs) {
    if (t.cardId !== card.id || t.date < start || t.date > end) continue;
    total += (t.type === "expense" ? 1 : -1) * Number(t.amount);
  }
  for (const p of plans) {
    if (p.cardId !== card.id) continue;
    for (const o of instalmentOccurrences(billedPlan(p, [card]), start, end)) total += o.amount;
  }
  return { start, end, due: paymentDue(end, card.dueDay), total: round(total) };
}

export type CardSummary = { current: Statement; last: Statement };

/** The open cycle (closing on or after today) and the last closed statement. */
export function cardSummary(card: CardLike, today: ISODate, txs: CardTx[], plans: CardPlan[]): CardSummary {
  return {
    current: statement(card, statementOnOrAfter(today, card.statementDay), txs, plans),
    last: statement(card, statementBefore(today, card.statementDay), txs, plans),
  };
}

/** Card payments falling due between from..to, with the statement total (so far, if still open). Nothing to pay = not listed. */
export function cardPaymentsDue(cards: CardLike[], from: ISODate, to: ISODate, today: ISODate, txs: CardTx[], plans: CardPlan[]): DueItem[] {
  const out: DueItem[] = [];
  for (const card of cards) {
    // Due dates come at most ~2 months after their statement, so start a little before `from`.
    let end = statementBefore(addMonths(from, -2), card.statementDay);
    for (let i = 0; i < 40 && end <= to; i++) {
      const due = paymentDue(end, card.dueDay);
      if (due >= from && due <= to) {
        const st = statement(card, end, txs, plans);
        if (st.total !== 0) out.push({ date: due, title: `${card.name} payment${end >= today ? " (statement still open)" : ""}`, amount: st.total, kind: "card", refId: card.id, statement: end });
      }
      end = statementOnOrAfter(addDays(end, 1), card.statementDay);
    }
  }
  return out;
}
