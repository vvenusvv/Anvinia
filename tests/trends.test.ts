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

import { pickTrends, renderTrendsDiscord, renderTrendsMarkdown, type TrendSource } from "@/lib/modules/insights/trends-logic";

const a = (title: string, source: string): TrendSource => ({ title, url: `https://e/${title}`, source, snippet: null });
const items = [a("A", "TLDR AI"), a("B", "Hacker News"), a("C", "TLDR AI")];
const meta = { week: "2026-W47", start: "2026-11-16", end: "2026-11-22" };

describe("weekly trends digest", () => {
  it("pickTrends drops bad indices and single-source trends", () => {
    const d = pickTrends(items, { trends: [
      { title: "T1", why: "w", items: [0, 1, 1, 9] }, // dup + out of range dropped → 2 sources, kept
      { title: "T2", why: "w", items: [0, 2] },       // one source only → dropped
    ], tools: [2, 7] });
    expect(d.trends.map((t) => [t.title, t.links.map((l) => l.title)])).toEqual([["T1", ["A", "B"]]]);
    expect(d.tools.map((t) => t.title)).toEqual(["C"]);
  });
  it("renderTrendsDiscord stays within Discord limits", () => {
    const long = { trends: Array.from({ length: 5 }, () => ({ title: "x".repeat(300), why: "y".repeat(2000), links: [items[0], items[1]] })), tools: [] };
    const e = renderTrendsDiscord(long, meta).embeds![0];
    expect(e.fields!.every((f) => f.value.length <= 1024 && f.name.length <= 256)).toBe(true);
    expect(e.title).toBe("Weekly trends · 16 Nov–22 Nov");
    const total = e.title!.length + e.fields!.reduce((n, f) => n + f.name.length + f.value.length, 0);
    expect(total).toBeLessThanOrEqual(6000); // Discord limit per message
  });
  it("renderTrendsMarkdown has front-matter and links", () => {
    const d = pickTrends(items, { trends: [{ title: "T1", why: "w", items: [0, 1] }], tools: [2] });
    const md = renderTrendsMarkdown(d, meta);
    expect(md).toContain("type: weekly-trends");
    expect(md).toContain("[A](https://e/A)");
  });
});

import { buildTrendsInput, trendsPath } from "@/lib/modules/insights/trends-logic";

describe("weekly trends input", () => {
  it("buildTrendsInput returns null with no items", () => {
    expect(buildTrendsInput([])).toBeNull();
    expect(buildTrendsInput(Array(700).fill(items[0]))!.length).toBe(600);
  });
  it("trendsPath sits next to the daily briefings folder", () => {
    expect(trendsPath("90 Anvinia/Daily Briefings", "2026-W47")).toBe("90 Anvinia/Weekly Trends/2026-W47.md");
    expect(trendsPath("Daily Briefings", "2026-W47")).toBe("Weekly Trends/2026-W47.md");
  });
});

describe("weekly trends review fixes", () => {
  const long = (t: string): TrendSource => ({ title: t.repeat(60), url: `https://www.producthunt.com/products/${t}?utm_campaign=producthunt-atom-posts-feed&utm_medium=rss-feed&utm_source=producthunt-atom-posts-feed`, source: "Product Hunt", snippet: null });
  it("Discord fields never cut a link in half", () => {
    const tools = ["a", "b", "c", "d", "e"].map(long);
    const d = { trends: [{ title: "T", why: "w".repeat(400), links: [long("f"), long("g"), { ...long("h"), source: "HN" }] }], tools };
    for (const f of renderTrendsDiscord(d, meta).embeds![0].fields!) {
      expect(f.value.length).toBeLessThanOrEqual(1024);
      for (const line of f.value.split("\n").filter((l) => l.includes("]("))) expect(line).toMatch(/\) · \S/);
    }
  });
  it("pickTrends strips links the model wrote into titles and explanations", () => {
    const d = pickTrends(items, { trends: [{ title: "Go [here](https://evil.x)", why: "See [docs](https://evil.x) or http://bad.y now", items: [0, 1] }], tools: [] });
    const t = d.trends[0];
    expect(t.title + t.why).not.toMatch(/https?:|\[|\]/);
    expect(t.why).toContain("now");
  });
});
