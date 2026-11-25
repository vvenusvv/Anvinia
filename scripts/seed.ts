// Demo data (all made up) so every module looks lived-in, e.g. for screenshots. Run once on a fresh database.
import { scriptDb, schema } from "./db";
import { addDays, isoWeek, todayIn } from "../lib/dates";
import { renderTrendsMarkdown, type TrendDigest } from "../lib/modules/insights/trends-logic";
import { dedupeHash } from "../lib/modules/finance/logic";

const { db, migrate, close } = await scriptDb();
await migrate();
const tz = process.env.SEED_TZ || "Europe/London";
const today = todayIn(tz);
const month = today.slice(0, 8);
const day = (n: number) => `${month}${String(n).padStart(2, "0")}`;

await db.insert(schema.settings).values({
  id: 1, timezone: tz, currency: "GBP", locale: "en-GB", city: "London",
}).onConflictDoNothing();
const cats = await db.insert(schema.categories).values([
  { name: "Salary", kind: "income" }, { name: "Freelance", kind: "income" }, { name: "Rent", kind: "expense" },
  { name: "Groceries", kind: "expense" }, { name: "Dining", kind: "expense" }, { name: "Transport", kind: "expense" },
  { name: "Utilities", kind: "expense" }, { name: "Shopping", kind: "expense" }, { name: "Health", kind: "expense" },
]).onConflictDoNothing().returning();
const cat = (n: string) => cats.find((c) => c.name === n)?.id ?? null;

const [visa, master] = await db.insert(schema.cards).values([
  { name: "Visa", last4: "4242", statementDay: 5, dueDay: 25 },
  { name: "Mastercard", last4: "8817", statementDay: 20, dueDay: 12 },
]).returning();

type Tx = { date: string; amount: number; type: "income" | "expense"; description: string; merchant?: string; category: string; cardId?: number; currency?: string; source?: "manual" | "shortcut" };
const tx = ([
  { date: day(1), amount: 3400, type: "income", description: "Salary", category: "Salary" },
  { date: day(1), amount: 1350, type: "expense", description: "Rent", category: "Rent" },
  { date: day(3), amount: 64.2, type: "expense", description: "Supermarket", merchant: "Supermarket", category: "Groceries", cardId: visa.id, source: "shortcut" },
  { date: day(4), amount: 82, type: "expense", description: "Electricity", category: "Utilities" },
  { date: day(6), amount: 18.5, type: "expense", description: "Noodle bar", merchant: "Noodle bar", category: "Dining", cardId: master.id, source: "shortcut" },
  { date: day(8), amount: 40, type: "expense", description: "Travelcard top-up", category: "Transport", cardId: visa.id, source: "shortcut" },
  { date: day(9), amount: 450, type: "income", description: "Logo design", category: "Freelance" },
  { date: day(10), amount: 39.9, type: "expense", description: "Clothing store", merchant: "Clothing store", category: "Shopping", cardId: master.id, source: "shortcut" },
  { date: day(11), amount: 2400, type: "expense", description: "Tokyo bookshop", merchant: "Bookshop", category: "Shopping", cardId: visa.id, currency: "JPY" },
  { date: day(12), amount: 31.6, type: "expense", description: "Grocer", merchant: "Grocer", category: "Groceries", cardId: visa.id, source: "shortcut" },
  { date: day(13), amount: 42, type: "expense", description: "Paris bistro", category: "Dining", currency: "EUR" },
  { date: day(14), amount: 24, type: "expense", description: "Ramen bar", merchant: "Ramen bar", category: "Dining", cardId: master.id, source: "shortcut" },
  { date: day(15), amount: 45, type: "expense", description: "Physio", category: "Health", cardId: visa.id },
  { date: day(16), amount: 3.8, type: "expense", description: "Coffee shop", merchant: "Coffee shop", category: "Dining", cardId: visa.id, source: "shortcut" },
  { date: day(17), amount: 12.4, type: "expense", description: "Train", category: "Transport" },
  { date: addDays(today, -40), amount: 149, type: "expense", description: "Headphones", category: "Shopping", cardId: visa.id },
] as Tx[]).filter((t) => t.date <= today);
for (const { category, amount, ...t } of tx) {
  await db.insert(schema.transactions).values({
    ...t, amount: amount.toFixed(2), categoryId: cat(category), source: t.source ?? "manual",
    dedupeHash: dedupeHash({ date: t.date, amount, type: t.type, description: t.description }),
  }).onConflictDoNothing();
}

await db.insert(schema.subscriptions).values([
  { name: "Netflix", amount: "10.99", cycle: "monthly", nextBillDate: addDays(today, 3), cardId: visa.id, url: "https://www.netflix.com/account" },
  { name: "Spotify", amount: "11.99", cycle: "monthly", nextBillDate: addDays(today, 6), cardId: master.id },
  { name: "iCloud+", amount: "2.99", cycle: "monthly", nextBillDate: addDays(today, 9) },
  { name: "Japanese lessons", amount: "3000", currency: "JPY", cycle: "monthly", nextBillDate: addDays(today, 12) },
  { name: "Domain renewal", amount: "12.00", currency: "USD", cycle: "yearly", nextBillDate: addDays(today, 20) },
]);
await db.insert(schema.instalments).values([
  { name: "iPhone", principal: "899.00", monthlyAmount: "74.92", startDate: addDays(today, -150), dueDay: 5, monthsTotal: 12, cardId: visa.id },
  { name: "Sofa", principal: "600.00", monthlyAmount: "100.00", startDate: addDays(today, -40), dueDay: 25, monthsTotal: 6, cardId: master.id },
]);

const habits = await db.insert(schema.habits).values([
  { name: "Drink 2L water", emoji: "💧" },
  { name: "Run 5k", emoji: "🏃", days: [1, 3, 5], reminderTime: "18:00" },
  { name: "Read 20 pages", emoji: "📚", reminderTime: "21:30" },
  { name: "Japanese practice", emoji: "🗣️", reminderTime: "20:00" },
].map((h) => ({ ...h, createdAt: new Date(`${addDays(today, -30)}T08:00:00Z`) }))).returning(); // streaks only count days after creation
const log = async (h: number, days: number[]) => {
  for (const i of days) await db.insert(schema.habitLogs).values({ habitId: habits[h].id, date: addDays(today, -i) }).onConflictDoNothing();
};
await log(0, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
// Run 5k is Mon/Wed/Fri: log the past due days so it has a streak.
for (let i = 1; i <= 21; i++) if ([1, 3, 5].includes(new Date(`${addDays(today, -i)}T12:00:00Z`).getUTCDay())) await log(1, [i]);
await log(2, [1, 2, 3, 5, 6, 7, 8, 9]);
await log(3, Array.from({ length: 21 }, (_, i) => i + 1));

await db.insert(schema.reminders).values([
  { title: "Book dentist appointment" },
  { title: "Return library books", dueAt: new Date(`${addDays(today, -1)}T09:00:00Z`) },
  { title: "Renew passport", dueAt: new Date(`${addDays(today, 2)}T09:00:00Z`) },
  { title: "Call mum", dueAt: new Date(`${today}T11:00:00Z`) },
]);

const [redesign, japan] = await db.insert(schema.projects).values([
  { name: "Website redesign", notes: "New landing page for the portfolio.\nLaunch before the new year." },
  { name: "Japan trip", notes: null },
]).returning();
await db.insert(schema.reminders).values([
  { projectId: redesign.id, position: 1, title: "Sketch the new layout", done: true, doneAt: new Date(`${addDays(today, -2)}T10:00:00Z`) },
  { projectId: redesign.id, position: 2, title: "Pick a colour palette" },
  { projectId: redesign.id, position: 3, title: "Write the about page", dueAt: new Date(`${addDays(today, 4)}T09:00:00Z`) },
  { projectId: redesign.id, position: 4, title: "Test on the phone" },
  { projectId: japan.id, position: 1, title: "Book flights" },
  { projectId: japan.id, position: 2, title: "Reserve the Kyoto hotel" },
  { projectId: japan.id, position: 3, title: "Buy a rail pass" },
]);

const year = Number(today.slice(0, 4));
await db.insert(schema.goals).values([
  { title: "Run a half marathon", year, position: 1, done: true, progress: 0, doneAt: addDays(today, -20) },
  { title: "Read 24 books", year, target: 24, progress: 14, position: 2 },
  { title: "Learn 500 kanji", year, position: 3 },
  { title: "Visit Japan", year: year + 1, position: 4 },
  { title: "Own a home", position: 5 },
  { title: "Speak Japanese fluently", position: 6 },
]);

const stamp = (mins: number) => new Date(Date.now() - mins * 60_000);
await db.insert(schema.notes).values([
  { body: "Ideas for the blog\nA post on how the briefing works\nA tour of the habit streaks", pinned: true, createdAt: stamp(3000), updatedAt: stamp(2900) },
  { body: "Packing list\n[x] Passport\n[x] Charger\n[ ] Rail pass\n[ ] Travel adapter", createdAt: stamp(600), updatedAt: stamp(120) },
  { body: "Book to read next\nSomething about habits, recommended by a friend.", createdAt: stamp(90), updatedAt: stamp(60) },
]);

// A year of history: the Watch for the last ~8 months, a weigh-in every Saturday drifting down.
for (let i = 0; i < 365; i++) {
  const date = addDays(today, -i);
  const saturday = new Date(`${date}T00:00:00Z`).getUTCDay() === 6;
  await db.insert(schema.healthDaily).values({
    date, steps: 6200 + ((i * 1371) % 5200), activeKcal: 360 + ((i * 37) % 220),
    exerciseMin: i < 240 ? 12 + ((i * 17) % 40) + (i < 120 ? 8 : 0) : null,
    ...(saturday ? {
      weightKg: (61.2 + i * 0.006 + ((i * 7) % 5) * 0.1).toFixed(2),
      bodyFatPct: (24.1 + i * 0.004).toFixed(1), bmi: (22.5 + i * 0.002).toFixed(1),
    } : {}),
  }).onConflictDoNothing();
}

const news = [
  ["Tech Wire", "Chipmakers lift forecasts as AI demand stays strong", "Several suppliers raised full-year guidance, citing data-centre orders."],
  ["Markets Daily", "Asian stocks edge higher ahead of central bank decisions", "Investors await rate decisions later this week."],
  ["World Desk", "Climate talks open with focus on adaptation funding", "Delegates aim to agree a new finance target for vulnerable countries."],
  ["Tech Wire", "New battery design promises faster phone charging", "Researchers report a full charge in under ten minutes in lab tests."],
  ["Markets Daily", "UK retail sales rise for a second month", "Early holiday spending helped lift the figures."],
  ["World Desk", "Space agency confirms crewed lunar flyby date", "The mission will test life-support systems ahead of a landing."],
];
await db.insert(schema.newsItems).values([
  ...news.map(([source, title, summary], i) => ({ date: today, source, title, summary, url: `https://example.com/news/${today}-${i}` })),
  { date: today, title: "__highlight__", url: `highlight:${today}`, source: "Anvinia", summary: "Chip stocks lead a cautious rally in Asia as investors wait on central banks, while climate talks open with a push on adaptation funding." },
]);

// A made-up weekly trends summary for the top of the Insights page.
const src = (title: string, source: string, i: number) => ({ title, source, url: `https://example.com/trends/${i}`, snippet: null });
const digest: TrendDigest = {
  trends: [
    { title: "Coding agents move into the terminal", why: "Several launches this week run agents from the command line with project memory. It points to agents working on real repos, not just snippets.", links: [src("Agent CLIs compared", "Hacker News", 1), src("Terminal-first coding tools", "Latent Space", 2)] },
    { title: "Small models on the phone", why: "Phone makers and researchers showed models that run offline. Private, instant features get cheaper to ship.", links: [src("On-device models get faster", "The Verge AI", 3), src("Running a 3B model locally", "Simon Willison", 4)] },
    { title: "Evals become a product feature", why: "Tool makers now ship test suites next to prompts. Teams want proof a change helps before it ships.", links: [src("Why evals matter now", "TLDR AI", 5), src("Prompt testing tools launch", "Product Hunt", 6)] },
  ],
  tools: [src("Notebook-style AI data explorer", "Product Hunt", 7), src("Open-source meeting note taker", "Hacker News", 8), src("Browser agent toolkit", "The Rundown AI", 9)],
};
const meta = { week: isoWeek(today), start: addDays(today, -6), end: today };
await db.insert(schema.trendDigests).values({
  week: meta.week, periodStart: meta.start, periodEnd: meta.end, digest, markdown: renderTrendsMarkdown(digest, meta), sentAt: new Date(),
}).onConflictDoNothing();

// Shows the briefing as sent at 07:31 on the dashboard (the real text comes from the scheduler).
await db.insert(schema.briefings).values({ date: today, markdown: "", sentAt: new Date(`${today}T07:31:00Z`) }).onConflictDoNothing();

await close();
console.log("Seeded demo data for", today);
