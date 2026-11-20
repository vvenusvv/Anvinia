import { describe, expect, it } from "vitest";
import {
  dedupeHash, instalmentDueDate, instalmentStatus, monthSummary, monthlyCost, monthlyRepayment,
  rollForward, subscriptionOccurrences,
} from "@/lib/modules/finance/logic";
import { addMonths } from "@/lib/dates";

const plan = (o: Partial<Parameters<typeof instalmentStatus>[0]> = {}) => ({
  id: 1, name: "Phone", principal: "1200", monthlyAmount: "100", startDate: "2026-01-10", dueDay: 15, monthsTotal: 12, ...o,
});

describe("dates", () => {
  it("clamps month-end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
});

describe("subscriptions", () => {
  it("rolls past-due dates forward without month-end drift", () => {
    expect(rollForward("2026-01-31", "monthly", "2026-03-15")).toBe("2026-03-31");
    expect(rollForward("2026-11-20", "monthly", "2026-11-14")).toBe("2026-11-20");
    expect(rollForward("2025-06-01", "yearly", "2026-11-14")).toBe("2027-06-01");
    expect(rollForward("2026-11-01", "weekly", "2026-11-14")).toBe("2026-11-15");
  });
  it("lists occurrences in a window", () => {
    const s = { id: 1, name: "Gym", amount: "10", cycle: "weekly" as const, nextBillDate: "2026-11-02", status: "active" };
    expect(subscriptionOccurrences(s, "2026-11-01", "2026-11-30").map((o) => o.date)).toEqual(["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(subscriptionOccurrences({ ...s, status: "paused" }, "2026-11-01", "2026-11-30")).toEqual([]);
    // earlier bills before nextBillDate are included when the window starts before it
    expect(subscriptionOccurrences({ ...s, cycle: "monthly", nextBillDate: "2026-11-20" }, "2026-09-25", "2026-12-31").map((o) => o.date)).toEqual(["2026-10-20", "2026-11-20", "2026-12-20"]);
  });
  it("normalises cost to monthly", () => {
    expect(monthlyCost({ id: 1, name: "x", amount: "120", cycle: "yearly", nextBillDate: "2026-01-01", status: "active" })).toBe(10);
    expect(monthlyCost({ id: 1, name: "x", amount: "30", cycle: "quarterly", nextBillDate: "2026-01-01", status: "active" })).toBe(10);
  });
});

describe("instalments", () => {
  it("first payment is in start month when due day is after start day", () => {
    expect(instalmentDueDate(plan(), 0)).toBe("2026-01-15");
    expect(instalmentDueDate(plan({ dueDay: 5 }), 0)).toBe("2026-02-05");
    expect(instalmentDueDate(plan({ dueDay: 31 }), 1)).toBe("2026-02-28");
  });
  it("counts payments made as of a date", () => {
    const st = instalmentStatus(plan(), "2026-11-14");
    expect(st.paid).toBe(10); // Jan..Oct
    expect(st.nextDue).toBe("2026-11-15");
    expect(st.remainingBalance).toBe(200);
    expect(instalmentStatus(plan(), "2027-01-15").done).toBe(true);
  });
  it("monthly repayment as at current date", () => {
    const plans = [plan(), plan({ id: 2, name: "Laptop", monthlyAmount: "50.5", dueDay: 1, startDate: "2026-06-01", monthsTotal: 24 })];
    const r = monthlyRepayment(plans, "2026-11-14");
    expect(r.total).toBe(150.5);
    expect(r.dueToDate).toBe(50.5);
    expect(r.upcoming).toBe(100);
    // Plan finished → nothing due
    expect(monthlyRepayment([plan({ monthsTotal: 3 })], "2026-11-14").total).toBe(0);
  });
});

describe("summary & dedupe", () => {
  it("totals income, spending and categories", () => {
    const s = monthSummary([
      { date: "2026-11-01", amount: "3000", type: "income" },
      { date: "2026-11-02", amount: "1000", type: "expense", category: "Rent" },
      { date: "2026-11-03", amount: "25.5", type: "expense", category: "Food" },
      { date: "2026-11-04", amount: "14.5", type: "expense", category: "Food" },
    ]);
    expect(s).toMatchObject({ income: 3000, expense: 1040, net: 1960 });
    expect(s.byCategory[1]).toEqual({ name: "Food", total: 40 });
  });
  it("hash ignores punctuation/case; loose match tolerates a day", () => {
    const a = dedupeHash({ date: "2026-11-01", amount: 12, type: "expense", description: "STARBUCKS #123" });
    const b = dedupeHash({ date: "2026-11-01", amount: "12.00", type: "expense", description: "starbucks 123" });
    expect(a).toBe(b);
  });
  it("hash keeps non-Latin names and a salt past the 24-character cut", () => {
    const t = { date: "2026-11-01", amount: 500, type: "expense" };
    expect(dedupeHash({ ...t, description: "スターバックス" })).not.toBe(dedupeHash({ ...t, description: "ローソン" }));
    const long = { ...t, description: "A merchant name longer than twenty-four characters" };
    expect(dedupeHash(long, "2026-11-01T08:15")).not.toBe(dedupeHash(long, "2026-11-01T08:16"));
    expect(dedupeHash(long, "2026-11-01T08:15")).toBe(dedupeHash(long, "2026-11-01T08:15"));
  });
});
