import { describe, expect, it } from "vitest";
import { dayDeck } from "@/lib/modules/frontpage";
import type { AgendaItem } from "@/lib/modules/agenda";

const money = (v: number) => `£${v.toFixed(2)}`;
const d = "2026-11-26";
const item = (p: Partial<AgendaItem>): AgendaItem => ({ date: d, title: "x", kind: "event", ...p });

describe("front page deck", () => {
  it("counts the day and names what is next", () => {
    const items = [
      item({ kind: "event", time: "09:00", title: "Standup" }),
      item({ kind: "reminder", time: "11:00", title: "Call mum" }),
      item({ kind: "event", time: "14:30", title: "Review" }),
      item({ kind: "card", title: "Mastercard", amount: 412.3 }),
    ];
    expect(dayDeck({ today: d, items, now: "10:00", habitsDone: 2, habitsDue: 3, money }))
      .toBe("Today: 2 events, 1 task and 1 payment. Next up: Call mum at 11:00. £412.30 goes out today. 2 of 3 habits done.");
  });
  it("flags overdue tasks", () => {
    const items = [item({ kind: "reminder", title: "Books", overdueSince: "2026-11-25" }), item({ kind: "reminder", title: "Bins", overdueSince: "2026-11-24" })];
    expect(dayDeck({ today: d, items, now: "08:00", habitsDone: 0, habitsDue: 0, money })).toBe("Today: 2 tasks. 2 tasks are overdue.");
  });
  it("says when the day is clear", () => {
    expect(dayDeck({ today: d, items: [], now: "08:00", habitsDone: 3, habitsDue: 3, money })).toBe("Nothing in the diary today. All 3 habits done.");
    expect(dayDeck({ today: d, items: [], now: "08:00", habitsDone: 0, habitsDue: 0, money })).toBe("Nothing in the diary today.");
  });
  it("leaves out a paid card and items from other days", () => {
    const items = [item({ kind: "card", title: "Visa", amount: 20, card: { id: 1, statement: d, paid: true } }), item({ date: "2026-11-27", kind: "event", time: "09:00" })];
    expect(dayDeck({ today: d, items, now: "08:00", habitsDone: 0, habitsDue: 1, money })).toBe("Nothing in the diary today. 0 of 1 habit done.");
  });
});
