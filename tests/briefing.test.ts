import { describe, expect, it } from "vitest";
import { renderMarkdown } from "@/lib/briefing/render-md";
import { renderDiscord } from "@/lib/briefing/render-discord";
import { PRESS_RED } from "@/lib/brand";
import type { Briefing } from "@/lib/briefing/types";
import { parseIcsEvents, icsToIso } from "@/lib/integrations/caldav";

const b: Briefing = {
  date: "2026-11-14", generatedAt: "2026-11-14T07:30:00Z", timezone: "Europe/London", locale: "en-GB", currency: "GBP", city: "London",
  weather: { summary: "Light rain", emoji: "🌦️", tempNow: 9, tempMax: 11, tempMin: 6, rainChance: 70 },
  events: [{ date: "2026-11-14", time: "10:00", title: "Dentist", kind: "event", detail: "Home" }],
  reminders: [{ date: "2026-11-14", title: "Call mum", kind: "reminder" }],
  bills: [{ date: "2026-11-14", title: "Netflix", kind: "subscription", amount: 10.99 }],
  repayment: { total: 150.5, dueToDate: 50.5, upcoming: 100 },
  news: { highlight: "Markets calm.", items: [{ title: "A [big] story", url: "https://example.com/a", source: "BBC", summary: "Summary." }] },
  mail: { count: 3, top: [{ from: "Bank", subject: "Statement ready" }] },
  habits: [{ name: "Run", emoji: "🏃", streak: 4, done: false }],
  cardsDue: 0,
  errors: [],
};

describe("briefing renderers", () => {
  it("renders Obsidian markdown with front-matter", () => {
    const md = renderMarkdown(b);
    expect(md.startsWith("---\ndate: 2026-11-14\ntype: daily-briefing")).toBe(true);
    expect(md).toContain("repayment_due_to_date: 50.5");
    expect(md).toMatch(/# Daily Briefing — Saturday,? 14 November 2026/);
    expect(md).toContain("- **10:00** Dentist _(Home)_");
    expect(md).toContain("- [ ] 💳 Netflix — £10.99");
    expect(md).toContain("[A \\[big\\] story](https://example.com/a)");
    expect(md).toContain("**3** unread");
  });
  it("shows the project after a task title and calls the section Tasks", () => {
    const withProject = { ...b, reminders: [{ date: "2026-11-14", title: "Call mum", kind: "reminder" as const, project: "Japan trip" }] };
    const md = renderMarkdown(withProject);
    expect(md).toContain("- [ ] Call mum (Japan trip)");
    expect(md).toContain("## ⏰ Tasks");
    const tasks = renderDiscord(withProject).embeds![0].fields!.find((f) => f.name === "⏰ Tasks")!;
    expect(tasks.value).toContain("• Call mum (Japan trip)");
  });
  it("renders a Discord payload within limits", () => {
    const p = renderDiscord(b, "https://app.example.com");
    expect(p.embeds).toHaveLength(2);
    expect(p.embeds![0].description).toContain("Light rain");
    expect(p.embeds![0].fields!.find((f) => f.name.includes("Repayments"))!.value).toContain("£50.50");
    for (const f of p.embeds![0].fields!) expect(f.value.length).toBeLessThanOrEqual(1024);
  });
  it("colours both embeds with the app's press red", () => {
    expect(renderDiscord(b).embeds!.map((e) => e.color)).toEqual([PRESS_RED, PRESS_RED]);
    expect(PRESS_RED).toBe(0x9e2b25);
  });
});

describe("cards due line", () => {
  it("cards due line shown only when due", () => {
    const old = process.env.APP_URL;
    process.env.APP_URL = "https://app.example.com";
    try {
      expect(renderMarkdown(b)).not.toContain("🧠");
      expect(JSON.stringify(renderDiscord(b))).not.toContain("🧠");
      const md = renderMarkdown({ ...b, cardsDue: 12 });
      expect(md).toContain("🧠 12 cards due");
      expect(md).toContain("https://app.example.com/knowledge/review");
      expect(md.indexOf("🧠")).toBeLessThan(md.indexOf("## 📰 News"));
      expect(renderMarkdown({ ...b, cardsDue: 1 })).toContain("🧠 1 card due");
      expect(renderMarkdown({ ...b, cardsDue: 1 })).not.toContain("1 cards");
      expect(renderDiscord({ ...b, cardsDue: 3 }).embeds![0].description).toContain("🧠 3 cards due");
      process.env.APP_URL = "https://app.example.com/";
      expect(renderMarkdown({ ...b, cardsDue: 2 })).toContain(" — https://app.example.com/knowledge/review");
      expect(renderDiscord({ ...b, cardsDue: 2 }).embeds![0].description).toContain(" — https://app.example.com/knowledge/review");
      delete process.env.APP_URL;
      expect(renderMarkdown({ ...b, cardsDue: 2 })).toMatch(/🧠 2 cards due\n/);
    } finally {
      if (old === undefined) delete process.env.APP_URL; else process.env.APP_URL = old;
    }
  });
});

describe("ics parsing", () => {
  it("handles UTC, TZID and all-day events", () => {
    const ics = [
      "BEGIN:VCALENDAR", "BEGIN:VEVENT", "SUMMARY:Standup", "DTSTART:20261114T090000Z", "END:VEVENT",
      "BEGIN:VEVENT", "SUMMARY:Lunch\\, team", "DTSTART;TZID=America/New_York:20261114T120000", "END:VEVENT",
      "BEGIN:VEVENT", "SUMMARY:Holiday", "DTSTART;VALUE=DATE:20261114", "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const ev = parseIcsEvents(ics, "Work", "UTC");
    expect(ev.map((e) => [e.title, e.start, e.allDay])).toEqual([
      ["Standup", "2026-11-14T09:00:00Z", false],
      ["Lunch, team", "2026-11-14T17:00:00.000Z", false],
      ["Holiday", "2026-11-14", true],
    ]);
    expect(icsToIso("20260701T120000", "", "Europe/London").iso).toBe("2026-07-01T11:00:00.000Z");
  });
});

import { hourBefore } from "@/lib/dates";
describe("hourBefore", () => {
  it("is an hour earlier", () => expect(hourBefore("07:30")).toBe("06:30"));
  it("crosses the hour", () => expect(hourBefore("10:05")).toBe("09:05"));
  it("never goes before midnight", () => expect(hourBefore("00:20")).toBe("00:00"));
});
