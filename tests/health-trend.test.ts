import { describe, expect, it } from "vitest";
import { direction, fitLine, weeklyTotals } from "@/lib/modules/health/trend";

describe("health trend", () => {
  it("fitLine needs 3 points", () => {
    expect(fitLine([{ x: 0, y: 1 }, { x: 1, y: 3 }])).toBeNull();
    expect(fitLine([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }])).toEqual({ slope: 2, intercept: 1 });
  });
  it("weeklyTotals skips empty weeks and the current week", () => {
    // today Thu 2026-11-19 → current week starts 2026-11-16 (excluded); earliest week 2025-11-17
    const days = [
      { date: "2026-11-17", exerciseMin: 30 },
      { date: "2026-11-10", exerciseMin: 20 }, { date: "2026-11-12", exerciseMin: null }, { date: "2026-11-14", exerciseMin: 15 },
      { date: "2026-11-03", exerciseMin: 0 },
      { date: "2025-11-16", exerciseMin: 40 },
      { date: "2025-11-17", exerciseMin: 10 },
    ];
    expect(weeklyTotals(days, "2026-11-19")).toEqual([{ week: "2025-11-17", total: 10 }, { week: "2026-11-09", total: 35 }]);
  });
  it("direction wording", () => {
    expect(direction(-2.06, "kg", 364)).toBe("▼ 2.1 kg over 12 months");
    expect(direction(18.4, "min/week", 63)).toBe("▲ 18 min/week over 9 weeks");
    expect(direction(0.04, "kg", 100)).toBe("steady over 3 months");
  });
});

import { chartStart } from "@/lib/modules/health/trend";

describe("chart window", () => {
  it("chartStart begins on the Monday of the first counted week", () => {
    expect(chartStart("2026-11-19")).toBe("2025-11-17"); // Thursday → whole first week loaded
    expect(chartStart("2026-11-22")).toBe("2025-11-17"); // Sunday
  });
});
