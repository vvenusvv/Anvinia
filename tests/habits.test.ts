import { describe, expect, it } from "vitest";
import { completionRate, streaks } from "@/lib/modules/habits/logic";

const daily = { days: [0, 1, 2, 3, 4, 5, 6] };

describe("streaks", () => {
  it("today not done yet doesn't break the streak", () => {
    const logs = new Set(["2026-11-11", "2026-11-12", "2026-11-13"]);
    expect(streaks(daily, logs, "2026-11-14")).toMatchObject({ current: 3, best: 3, doneToday: false });
    logs.add("2026-11-14");
    expect(streaks(daily, logs, "2026-11-14").current).toBe(4);
  });
  it("a missed scheduled day resets", () => {
    const logs = new Set(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-12", "2026-11-13"]);
    expect(streaks(daily, logs, "2026-11-14")).toMatchObject({ current: 2, best: 4 });
  });
  it("unscheduled days are skipped (weekdays only habit)", () => {
    // 2026-11-14 is a Saturday. Mon–Fri logged; weekend off.
    const weekdays = { days: [1, 2, 3, 4, 5] };
    const logs = new Set(["2026-11-06", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"]);
    expect(streaks(weekdays, logs, "2026-11-14")).toMatchObject({ current: 6, dueToday: false });
  });
  it("completion rate over scheduled days", () => {
    const logs = new Set(["2026-11-13", "2026-11-12"]);
    expect(completionRate({ ...daily, createdAt: "2026-11-11" }, logs, "2026-11-14")).toBe(67);
  });
});
