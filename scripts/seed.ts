// Demo data so the dashboard isn't empty. Safe to run once on a fresh database.
import { eq } from "drizzle-orm";
import { scriptDb, schema } from "./db";
import { addDays, todayIn } from "../lib/dates";
import { dedupeHash } from "../lib/modules/finance/logic";

const { db, migrate, close } = await scriptDb();
await migrate();
const today = todayIn(process.env.SEED_TZ || "UTC");
const month = today.slice(0, 8);

await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing();
const cats = await db.insert(schema.categories).values([
  { name: "Salary", kind: "income" }, { name: "Rent", kind: "expense", fixed: true },
  { name: "Groceries", kind: "expense" }, { name: "Dining", kind: "expense" }, { name: "Transport", kind: "expense" },
]).onConflictDoNothing().returning();
const cat = (n: string) => cats.find((c) => c.name === n)?.id ?? null;

const tx = [
  { date: `${month}01`, amount: 4200, type: "income" as const, description: "Salary", categoryId: cat("Salary") },
  { date: `${month}01`, amount: 1500, type: "expense" as const, description: "Rent", categoryId: cat("Rent"), fixed: true },
  { date: `${month}03`, amount: 86.4, type: "expense" as const, description: "Supermarket", categoryId: cat("Groceries") },
  { date: `${month}05`, amount: 32.5, type: "expense" as const, description: "Ramen bar", categoryId: cat("Dining") },
  { date: `${month}07`, amount: 45, type: "expense" as const, description: "Transit top-up", categoryId: cat("Transport") },
].filter((t) => t.date <= today);
for (const t of tx) {
  await db.insert(schema.transactions).values({ ...t, amount: t.amount.toFixed(2), source: "manual", dedupeHash: dedupeHash(t) }).onConflictDoNothing();
}
await db.insert(schema.subscriptions).values([
  { name: "Netflix", amount: "15.99", cycle: "monthly", nextBillDate: addDays(today, 3), url: "https://www.netflix.com/account" },
  { name: "Japanese lessons", amount: "3000", currency: "JPY", cycle: "monthly", nextBillDate: addDays(today, 12) },
  { name: "iCloud+", amount: "2.99", cycle: "monthly", nextBillDate: addDays(today, 9) },
  { name: "Domain renewal", amount: "12.00", cycle: "yearly", nextBillDate: addDays(today, 20) },
]);
const [visa] = await db.insert(schema.cards).values({ name: "Visa", last4: "4242", statementDay: 5, dueDay: 25 }).returning();
await db.insert(schema.transactions).values([
  { date: addDays(today, -2), amount: "58.20", type: "expense", description: "Bookshop", cardId: visa.id, source: "manual", dedupeHash: dedupeHash({ date: addDays(today, -2), amount: 58.2, type: "expense", description: "Bookshop card" }) },
  { date: addDays(today, -1), amount: "2400.00", currency: "JPY", type: "expense", description: "Tokyo bookshop", cardId: visa.id, source: "manual", dedupeHash: dedupeHash({ date: addDays(today, -1), amount: 2400, type: "expense", description: "Tokyo bookshop card" }) },
  { date: addDays(today, -15), amount: "120.00", type: "expense", description: "Electronics", cardId: visa.id, source: "manual", dedupeHash: dedupeHash({ date: addDays(today, -15), amount: 120, type: "expense", description: "Electronics card" }) },
]).onConflictDoNothing();
await db.insert(schema.instalments).values([
  { name: "iPhone", principal: "1199.00", monthlyAmount: "99.92", startDate: addDays(today, -200), dueDay: 5, monthsTotal: 12 },
  { name: "Sofa", principal: "900.00", monthlyAmount: "150.00", startDate: addDays(today, -40), dueDay: 25, monthsTotal: 6, cardId: visa.id },
]);
await db.update(schema.subscriptions).set({ cardId: visa.id }).where(eq(schema.subscriptions.name, "Netflix"));
const habits = await db.insert(schema.habits).values([
  { name: "Drink 2L water", emoji: "💧" },
  { name: "Run 5k", emoji: "🏃", days: [1, 3, 5], reminderTime: "18:00" },
  { name: "Read 20 pages", emoji: "📚", reminderTime: "21:30" },
]).returning();
for (let i = 1; i <= 5; i++) await db.insert(schema.habitLogs).values({ habitId: habits[0].id, date: addDays(today, -i) }).onConflictDoNothing();
for (let i = 1; i <= 9; i++) if (i !== 4) await db.insert(schema.habitLogs).values({ habitId: habits[2].id, date: addDays(today, -i) }).onConflictDoNothing();
await db.insert(schema.reminders).values([
  { title: "Book dentist appointment", source: "app" },
  { title: "Return library books", dueAt: new Date(`${addDays(today, -3)}T09:00:00Z`), source: "app" },
  { title: "Renew passport", dueAt: new Date(`${addDays(today, 2)}T09:00:00Z`), source: "app" },
]);
for (let i = 0; i < 10; i++) {
  await db.insert(schema.healthDaily).values({ date: addDays(today, -i), steps: 6000 + ((i * 1371) % 5000), sleepMin: 380 + ((i * 17) % 80), restingHr: 58 + (i % 4), activeKcal: 350 + ((i * 37) % 200) }).onConflictDoNothing();
}
await db.insert(schema.workouts).values([{ date: addDays(today, -1), type: "Running", durationMin: 32, kcal: 340 }, { date: addDays(today, -3), type: "Strength", durationMin: 45, kcal: 260 }]);
await close();
console.log("Seeded demo data for", today);
