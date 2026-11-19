import { describe, expect, it } from "vitest";
import { isoWeek, quarterHour, trendsDue } from "@/lib/dates";

describe("weekly trends scheduling", () => {
  it("isoWeek gives the ISO week key", () => {
    expect(isoWeek("2026-11-19")).toBe("2026-W47");
  });
  it("isoWeek handles the year boundary", () => {
    expect(isoWeek("2026-12-31")).toBe("2026-W53");
    expect(isoWeek("2027-01-01")).toBe("2026-W53");
    expect(isoWeek("2027-01-04")).toBe("2027-W01");
  });
  it("quarterHour rounds down", () => {
    expect(quarterHour("23:59")).toBe("23:45");
    expect(quarterHour("09:00")).toBe("09:00");
    expect(quarterHour("7:5")).toBe("09:00");
  });
  it("trendsDue checks weekday, time and feeds", () => {
    // 2026-11-22 is a Sunday
    const s = { trendsDay: 0, trendsTime: "09:00", trendsFeeds: ["https://x"] };
    expect(trendsDue(s, "2026-11-22", "09:00")).toBe(true);
    expect(trendsDue(s, "2026-11-22", "08:45")).toBe(false);
    expect(trendsDue(s, "2026-11-23", "10:00")).toBe(false);
    expect(trendsDue({ ...s, trendsFeeds: [] }, "2026-11-22", "10:00")).toBe(false);
  });
});
