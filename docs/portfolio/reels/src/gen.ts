import { writeFileSync } from "node:fs";
import { renderDiscord } from "@/lib/briefing/render-discord";
import { renderMarkdown } from "@/lib/briefing/render-md";
import type { Briefing } from "@/lib/briefing/types";

process.env.APP_URL = "https://anvinia.vercel.app";
const d = "2026-11-30";
const b: Briefing = {
  date: d, generatedAt: "2026-11-30T07:31:00Z", timezone: "Europe/London", locale: "en-GB", currency: "GBP", city: "London",
  weather: { summary: "Light drizzle", emoji: "🌦️", tempNow: 9, tempMin: 8, tempMax: 12, rainChance: 94 },
  events: [{ date: d, time: "14:00", title: "Design review", kind: "event", detail: "Zoom" }],
  reminders: [
    { date: d, title: "Return library books", kind: "reminder", overdueSince: "29 Nov" },
    { date: d, title: "Book dentist appointment", kind: "reminder" },
    { date: d, time: "11:00", title: "Call mum", kind: "reminder" },
    { date: d, time: "09:00", title: "Pick a colour palette", kind: "reminder", project: "Website redesign" },
  ],
  bills: [],
  repayment: { total: 174.92, dueToDate: 174.92, upcoming: 0 },
  news: {
    highlight: "Chip stocks lead a cautious rally in Asia as investors wait on central banks, while climate talks open with a push on adaptation funding.",
    items: [
      ["Tech Wire", "Chipmakers lift forecasts as AI demand stays strong", "Several suppliers raised full-year guidance, citing data-centre orders."],
      ["Markets Daily", "Asian stocks edge higher ahead of central bank decisions", "Investors await rate decisions later this week."],
      ["World Desk", "Climate talks open with focus on adaptation funding", "Delegates aim to agree a new finance target for vulnerable countries."],
      ["Tech Wire", "New battery design promises faster phone charging", "Researchers report a full charge in under ten minutes in lab tests."],
    ].map(([source, title, summary], i) => ({ source, title, summary, url: `https://example.com/news/${d}-${i}` })),
  },
  mail: { count: 4, top: [
    { from: "Northbank", subject: "Your November statement is ready" },
    { from: "Kyoto Stay", subject: "Reply to your booking enquiry" },
    { from: "Library Service", subject: "1 item is overdue" },
  ] },
  habits: [
    { name: "Drink 2L water", emoji: "💧", streak: 12, done: true },
    { name: "Run 5k", emoji: "🏃", streak: 9, done: false },
    { name: "Read 20 pages", emoji: "📚", streak: 3, done: false },
    { name: "Japanese practice", emoji: "🗣️", streak: 21, done: false },
  ],
  cardsDue: 6,
  errors: [],
};
writeFileSync(process.argv[2] + "/payload.json", JSON.stringify(renderDiscord(b, "https://anvinia.vercel.app"), null, 1));
writeFileSync(process.argv[2] + "/briefing.md", renderMarkdown(b));
