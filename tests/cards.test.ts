import { describe, expect, it } from "vitest";
import { billedPlan, cardPaymentsDue, cardSummary, paymentDue, statement, statementBefore, statementOnOrAfter } from "@/lib/modules/finance/cards";

const visa = { id: 1, name: "Visa", statementDay: 5, dueDay: 25 };
const amex = { id: 2, name: "Amex", statementDay: 20, dueDay: 10 }; // due the following month
const tx = (date: string, amount: number, type: "income" | "expense" = "expense", cardId: number | null = 1) => ({ date, amount, type, cardId });

describe("statement dates", () => {
  it("finds the statement a purchase lands on", () => {
    expect(statementOnOrAfter("2026-11-05", 5)).toBe("2026-11-05"); // statement day itself is included
    expect(statementOnOrAfter("2026-11-06", 5)).toBe("2026-12-05");
    expect(statementOnOrAfter("2026-02-15", 31)).toBe("2026-02-28"); // clamped to month end
    expect(statementBefore("2026-11-05", 5)).toBe("2026-10-05");
    expect(statementBefore("2026-11-17", 5)).toBe("2026-11-05");
  });
  it("puts the due date after the statement", () => {
    expect(paymentDue("2026-11-05", 25)).toBe("2026-11-25");
    expect(paymentDue("2026-11-20", 10)).toBe("2026-12-10");
    expect(paymentDue("2026-12-20", 10)).toBe("2027-01-10");
  });
});

describe("statement totals", () => {
  const txs = [
    tx("2026-10-05", 999),            // previous cycle (closes Oct 5)
    tx("2026-10-06", 100),
    tx("2026-11-05", 50),
    tx("2026-11-02", 20, "income"),   // refund
    tx("2026-11-03", 70, "expense", 2), // other card
    tx("2026-11-04", 30, "expense", null),
  ];
  const plan = { id: 9, name: "Phone", principal: "1200", monthlyAmount: "100", startDate: "2026-09-01", dueDay: 15, monthsTotal: 12, cardId: 1 };

  it("sums card purchases, refunds and billed instalments in the cycle", () => {
    const st = statement(visa, "2026-11-05", txs, [plan]);
    expect(st).toEqual({ start: "2026-10-06", end: "2026-11-05", due: "2026-11-25", total: 230 }); // 100 + 50 - 20 + 100 instalment
  });
  it("bills a linked instalment on the card's statement date", () => {
    expect(billedPlan(plan, [visa]).dueDay).toBe(5);
    expect(billedPlan({ ...plan, cardId: null }, [visa]).dueDay).toBe(15);
  });
  it("summarises the open cycle and the last statement", () => {
    const s = cardSummary(visa, "2026-11-17", [...txs, tx("2026-11-10", 40)], [plan]);
    expect(s.last.end).toBe("2026-11-05");
    expect(s.current).toMatchObject({ start: "2026-11-06", end: "2026-12-05", total: 140 }); // 40 + Dec 5 instalment
  });
  it("lists payments due in a window", () => {
    const due = cardPaymentsDue([visa, amex], "2026-11-17", "2026-12-17", "2026-11-17", txs, [plan]);
    expect(due.map((d) => [d.title, d.date, d.amount])).toEqual([
      ["Visa payment", "2026-11-25", 230],
      ["Amex payment (statement still open)", "2026-12-10", 70],
    ]);
  });
  it("tags each card payment with its statement date (used to mark it paid)", () => {
    const due = cardPaymentsDue([visa], "2026-11-17", "2026-12-17", "2026-11-17", txs, [plan]);
    expect(due[0].statement).toBe("2026-11-05");
  });
  it("skips card payments with nothing to pay", () => {
    expect(cardPaymentsDue([visa], "2026-11-17", "2026-12-17", "2026-11-17", [], [])).toEqual([]);
  });
});
