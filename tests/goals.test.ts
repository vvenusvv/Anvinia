import { describe, expect, it } from "vitest";
import { editGoalTarget, groupGoals, normaliseGoal, stepGoal } from "@/lib/modules/goals/logic";

const T = "2026-11-25";

describe("stepGoal", () => {
  it("count reaching target ticks", () =>
    expect(stepGoal({ target: 3, progress: 2, done: false, doneAt: null }, 1, T)).toEqual({ target: 3, progress: 3, done: true, doneAt: T }));
  it("minus one below target unticks", () =>
    expect(stepGoal({ target: 3, progress: 3, done: true, doneAt: "2026-11-01" }, -1, T)).toEqual({ target: 3, progress: 2, done: false, doneAt: null }));
  it("clamps", () => {
    expect(stepGoal({ target: 3, progress: 3, done: true, doneAt: "2026-11-01" }, 1, T)).toEqual({ target: 3, progress: 3, done: true, doneAt: "2026-11-01" });
    expect(stepGoal({ target: 3, progress: 0, done: false, doneAt: null }, -1, T).progress).toBe(0);
  });
});

describe("normaliseGoal", () => {
  it("normalise after target edit", () => {
    expect(normaliseGoal({ target: 2, progress: 3, done: false, doneAt: null }, T)).toMatchObject({ done: true, doneAt: T });
    expect(normaliseGoal({ target: 10, progress: 3, done: true, doneAt: "2026-11-01" }, T)).toMatchObject({ done: false, doneAt: null });
  });
  it("plain goals unchanged", () => {
    const g = { target: null, progress: 0, done: true, doneAt: "2026-11-01" };
    expect(normaliseGoal(g, T)).toEqual(g);
  });
});

describe("groupGoals", () => {
  it("orders current, future, past, long-term", () =>
    expect(groupGoals([{ year: 2025 }, { year: null }, { year: 2027 }, { year: 2026 }], 2026).map((g) => g.label)).toEqual(["2026", "2027", "2025", "Long-term"]));
  it("empty gives current and long-term", () =>
    expect(groupGoals([], 2026).map((g) => g.label)).toEqual(["2026", "Long-term"]));
});

describe("editGoalTarget", () => {
  it("clamps progress when the target is lowered", () =>
    expect(editGoalTarget({ target: 5, progress: 3, done: false, doneAt: null }, 2, T)).toEqual({ target: 2, progress: 2, done: true, doneAt: T }));
  it("returns only goal state fields, even from a full row", () => {
    const row = { id: 1, title: "old", year: 2025, target: 5, progress: 3, done: false, doneAt: null };
    expect(Object.keys(editGoalTarget(row, 2, T)).sort()).toEqual(["done", "doneAt", "progress", "target"]);
  });
  it("raising the target above progress unticks", () =>
    expect(editGoalTarget({ target: 2, progress: 2, done: true, doneAt: "2026-11-01" }, 5, T)).toEqual({ target: 5, progress: 2, done: false, doneAt: null }));
});
