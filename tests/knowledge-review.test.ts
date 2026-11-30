import { describe, expect, it } from "vitest";
import { INTERVALS, NEW_PER_DAY, nextStep, review, firstDueDates } from "@/lib/modules/knowledge/review";
import { todayIn } from "@/lib/dates";

describe("review ladder", () => {
  it("knew climbs the ladder and stays at 120", () => {
    expect(INTERVALS).toEqual([1, 3, 7, 21, 60, 120]);
    let step = 0, today = "2026-01-01";
    const gaps: number[] = [];
    for (let i = 0; i < 8; i++) {
      const r = review({ step, lastReviewedOn: null }, true, today)!;
      gaps.push((Date.parse(r.dueOn) - Date.parse(today)) / 86400000);
      step = r.step; today = r.dueOn;
    }
    expect(gaps).toEqual([1, 3, 7, 21, 60, 120, 120, 120]);
    expect(nextStep(5, true)).toBe(5);
    expect(nextStep(2, true)).toBe(3);
  });
  it("didn't resets to 1 day", () => {
    expect(review({ step: 4, lastReviewedOn: null }, false, "2026-11-26")).toEqual({ step: 0, dueOn: "2026-11-27", lastReviewedOn: "2026-11-26" });
  });
  it("second review same day is ignored", () => {
    expect(review({ step: 2, lastReviewedOn: "2026-11-26" }, true, "2026-11-26")).toBeNull();
  });
  it("due date uses owner timezone", () => {
    const today = todayIn("Asia/Hong_Kong", new Date("2026-11-26T16:30:00Z"));
    expect(today).toBe("2026-11-27");
    expect(review({ step: 0, lastReviewedOn: null }, true, today)!.dueOn).toBe("2026-11-28");
  });
});

describe("firstDueDates", () => {
  const count = (ds: string[]) => ds.reduce<Record<string, number>>((m, d) => ({ ...m, [d]: (m[d] ?? 0) + 1 }), {});
  it("spreads 40 new cards as 15/15/10", () => {
    expect(NEW_PER_DAY).toBe(15);
    expect(count(firstDueDates(40, new Map(), "2026-11-26"))).toEqual({ "2026-11-26": 15, "2026-11-27": 15, "2026-11-28": 10 });
  });
  it("counts new cards already scheduled", () => {
    expect(count(firstDueDates(40, new Map([["2026-11-26", 5]]), "2026-11-26"))).toEqual({ "2026-11-26": 10, "2026-11-27": 15, "2026-11-28": 15 });
  });
});
