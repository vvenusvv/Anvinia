"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { addDays, todayIn } from "@/lib/dates";
import { dedupeHash, looselyMatches } from "@/lib/modules/finance/logic";
import { parseStatementCsv, type ParsedRow } from "@/lib/modules/finance/statement";
import { toggleHabitLog } from "@/lib/modules/habits/queries";
import { extractStatementPdf, claudeConfigured } from "@/lib/integrations/claude";
import { runDailyBriefing } from "@/lib/briefing/run";
import { refreshNews } from "@/lib/modules/insights/news";
import { authEnabled, supabaseServer, isAllowedEmail } from "@/lib/auth/supabase";

/** Server actions are public POST endpoints: re-check the session on every call. */
async function guard() {
  if (!authEnabled()) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_NO_AUTH !== "1") throw new Error("Auth not configured");
    return;
  }
  const { data } = await (await supabaseServer()).auth.getUser();
  if (!isAllowedEmail(data.user?.email)) throw new Error("Not signed in");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(str(f, k));
const today = async () => todayIn((await getSettings()).timezone);

function refresh(...paths: string[]) {
  for (const p of ["/", ...paths]) revalidatePath(p);
}

// ───────────── Habits ─────────────
export async function toggleHabit(id: number, date?: string) {
  await guard();
  await toggleHabitLog(id, date ?? (await today()));
  refresh("/habits");
}

export async function createHabit(form: FormData) {
  await guard();
  const days = form.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
  const name = str(form, "name");
  if (!name) return;
  const db = await getDb();
  await db.insert(schema.habits).values({
    name, emoji: str(form, "emoji") || "✅",
    days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
    reminderTime: str(form, "reminderTime") || null,
  });
  refresh("/habits");
}

export async function archiveHabit(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.habits).set({ archived: true }).where(eq(schema.habits.id, id));
  refresh("/habits");
}

// ───────────── Finance ─────────────
const optionalId = (f: FormData, k: string) => Number(str(f, k)) || null;
/** Entered ISO currency code, defaulting to the home currency. */
const currencyOf = async (f: FormData) => {
  const c = str(f, "currency").toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? c : (await getSettings()).currency;
};

/** Fields shared by the add and edit transaction forms; null if the amount or date is invalid. */
async function transactionFields(form: FormData) {
  const amount = Math.abs(num(form, "amount"));
  const date = str(form, "date") || (await today());
  if (!amount || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    date, amount: amount.toFixed(2), type: str(form, "type") === "income" ? "income" as const : "expense" as const,
    description: str(form, "description"), categoryId: optionalId(form, "categoryId"), cardId: optionalId(form, "cardId"),
    fixed: form.get("fixed") === "on", currency: await currencyOf(form),
  };
}

export async function addTransaction(form: FormData) {
  await guard();
  const t = await transactionFields(form);
  if (!t) return;
  const db = await getDb();
  await db.insert(schema.transactions).values({
    ...t, source: "manual",
    // manual entries may legitimately repeat, so salt the hash
    dedupeHash: dedupeHash({ ...t, description: `${t.description}|manual|${Date.now()}` }),
  });
  refresh("/finance");
}

export async function updateTransaction(id: number, form: FormData) {
  await guard();
  const t = await transactionFields(form);
  if (!t) return;
  const db = await getDb();
  // The dedupe hash is kept so a re-imported statement still recognises this row.
  await db.update(schema.transactions).set(t).where(eq(schema.transactions.id, id));
  refresh("/finance");
}

export async function deleteTransaction(id: number) {
  await guard();
  const db = await getDb();
  await db.delete(schema.transactions).where(eq(schema.transactions.id, id));
  refresh("/finance");
}

export async function addCategory(form: FormData) {
  await guard();
  const name = str(form, "name");
  if (!name) return;
  const db = await getDb();
  await db.insert(schema.categories).values({
    name, kind: str(form, "kind") === "income" ? "income" : "expense", fixed: form.get("fixed") === "on",
  }).onConflictDoNothing();
  refresh("/finance");
}

const SubForm = z.object({
  name: z.string().min(1), amount: z.coerce.number().positive(),
  cycle: z.enum(["weekly", "monthly", "quarterly", "yearly"]),
  nextBillDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), url: z.string().optional(),
  cardId: z.coerce.number().int().positive().optional().catch(undefined),
});

async function subscriptionValues(form: FormData) {
  const p = SubForm.safeParse(Object.fromEntries(form));
  if (!p.success) return null;
  return { ...p.data, amount: p.data.amount.toFixed(2), url: p.data.url || null, cardId: p.data.cardId ?? null, currency: await currencyOf(form) };
}

export async function addSubscription(form: FormData) {
  await guard();
  const v = await subscriptionValues(form);
  if (!v) return;
  const db = await getDb();
  await db.insert(schema.subscriptions).values(v);
  refresh("/finance");
}

export async function updateSubscription(id: number, form: FormData) {
  await guard();
  const v = await subscriptionValues(form);
  if (!v) return;
  const db = await getDb();
  await db.update(schema.subscriptions).set(v).where(eq(schema.subscriptions.id, id));
  refresh("/finance");
}

export async function setSubscriptionStatus(id: number, status: "active" | "paused" | "cancelled") {
  await guard();
  const db = await getDb();
  await db.update(schema.subscriptions).set({ status }).where(eq(schema.subscriptions.id, id));
  refresh("/finance");
}

export async function deleteSubscription(id: number) {
  await guard();
  const db = await getDb();
  await db.delete(schema.subscriptions).where(eq(schema.subscriptions.id, id));
  refresh("/finance");
}

const InstForm = z.object({
  name: z.string().min(1), principal: z.coerce.number().positive(), monthlyAmount: z.coerce.number().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dueDay: z.coerce.number().int().min(1).max(31),
  monthsTotal: z.coerce.number().int().min(1).max(600),
  cardId: z.coerce.number().int().positive().optional().catch(undefined),
});

async function instalmentValues(form: FormData) {
  const p = InstForm.safeParse(Object.fromEntries(form));
  if (!p.success) return null;
  return { ...p.data, principal: p.data.principal.toFixed(2), monthlyAmount: p.data.monthlyAmount.toFixed(2), cardId: p.data.cardId ?? null, currency: await currencyOf(form) };
}

export async function addInstalment(form: FormData) {
  await guard();
  const v = await instalmentValues(form);
  if (!v) return;
  const db = await getDb();
  await db.insert(schema.instalments).values(v);
  refresh("/finance");
}

export async function updateInstalment(id: number, form: FormData) {
  await guard();
  const v = await instalmentValues(form);
  if (!v) return;
  const db = await getDb();
  await db.update(schema.instalments).set(v).where(eq(schema.instalments.id, id));
  refresh("/finance");
}

// ───────────── Credit cards ─────────────
const CardForm = z.object({
  name: z.string().trim().min(1),
  last4: z.string().trim().regex(/^\d{4}$/).optional().or(z.literal("")),
  statementDay: z.coerce.number().int().min(1).max(31),
  dueDay: z.coerce.number().int().min(1).max(31),
});

function cardValues(form: FormData) {
  const p = CardForm.safeParse(Object.fromEntries(form));
  return p.success ? { ...p.data, last4: p.data.last4 || null } : null;
}

export async function addCard(form: FormData) {
  await guard();
  const v = cardValues(form);
  if (!v) return;
  const db = await getDb();
  await db.insert(schema.cards).values(v);
  refresh("/finance");
}

export async function updateCard(id: number, form: FormData) {
  await guard();
  const v = cardValues(form);
  if (!v) return;
  const db = await getDb();
  await db.update(schema.cards).set(v).where(eq(schema.cards.id, id));
  refresh("/finance");
}

/** Linked transactions and plans are kept and simply unlinked (FK on delete set null). */
export async function deleteCard(id: number) {
  await guard();
  const db = await getDb();
  await db.delete(schema.cards).where(eq(schema.cards.id, id));
  refresh("/finance");
}

export async function deleteInstalment(id: number) {
  await guard();
  const db = await getDb();
  await db.delete(schema.instalments).where(eq(schema.instalments.id, id));
  refresh("/finance");
}

// ───────────── Statements ─────────────
export async function uploadStatement(_: unknown, form: FormData): Promise<{ ok: boolean; message: string; id?: number }> {
  await guard();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a CSV or PDF file." };
  let rows: ParsedRow[];
  try {
    if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
      if (!claudeConfigured()) return { ok: false, message: "PDF import needs ANTHROPIC_API_KEY. Upload a CSV export instead." };
      rows = await extractStatementPdf(Buffer.from(await file.arrayBuffer()));
    } else {
      rows = parseStatementCsv(await file.text(), {
        monthFirst: form.get("monthFirst") === "on",
        positiveIsExpense: form.get("positiveIsExpense") === "on",
      });
    }
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  if (!rows.length) return { ok: false, message: "No transactions found in that file." };

  // Flag rows that already exist (exact hash or same amount within ±1 day).
  const dates = rows.map((r) => r.date).sort();
  const db = await getDb();
  const existing = await db.select().from(schema.transactions)
    .where(and(gte(schema.transactions.date, addDays(dates[0], -1)), lte(schema.transactions.date, addDays(dates.at(-1)!, 1))));
  const hashes = new Set(existing.map((e) => e.dedupeHash));
  const used = new Set<number>();
  const out = rows.map((r) => {
    const h = dedupeHash(r);
    let duplicate = hashes.has(h);
    if (!duplicate) {
      const match = existing.find((e) => !used.has(e.id) && e.type === r.type && looselyMatches({ date: e.date, amount: Number(e.amount) }, r));
      if (match) { used.add(match.id); duplicate = true; }
    }
    return { ...r, dedupeHash: h, duplicate };
  });
  const [imp] = await db.insert(schema.statementImports).values({ filename: file.name, rows: out }).returning();
  refresh("/finance");
  const fresh = out.filter((r) => !r.duplicate).length;
  return { ok: true, id: imp.id, message: `Found ${out.length} transactions, ${fresh} not yet recorded. Review them below.` };
}

export async function confirmStatement(form: FormData) {
  await guard();
  const id = num(form, "importId");
  const selected = new Set(form.getAll("row").map(Number));
  const db = await getDb();
  const [imp] = await db.select().from(schema.statementImports).where(eq(schema.statementImports.id, id));
  if (!imp || imp.status !== "pending") return;
  const categoryId = optionalId(form, "categoryId");
  const cardId = optionalId(form, "cardId");
  const currency = await currencyOf(form);
  for (const [i, r] of imp.rows.entries()) {
    if (!selected.has(i)) continue;
    await db.insert(schema.transactions).values({
      date: r.date, amount: r.amount.toFixed(2), type: r.type, description: r.description,
      categoryId, cardId, currency, source: "statement", dedupeHash: r.dedupeHash,
    }).onConflictDoNothing();
  }
  await db.update(schema.statementImports).set({ status: "confirmed" }).where(eq(schema.statementImports.id, id));
  refresh("/finance");
}

export async function discardStatement(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.statementImports).set({ status: "discarded" }).where(eq(schema.statementImports.id, id));
  refresh("/finance");
}

// ───────────── Reminders ─────────────
export async function addReminder(form: FormData) {
  await guard();
  const title = str(form, "title");
  if (!title) return;
  const due = str(form, "due"); // datetime-local, interpreted in the user's timezone
  let dueAt: Date | null = null;
  if (due) {
    const { icsToIso } = await import("@/lib/integrations/caldav");
    const compact = due.replace(/[-:]/g, "").padEnd(15, "0").slice(0, 15);
    dueAt = new Date(icsToIso(compact, "", (await getSettings()).timezone).iso);
  }
  const db = await getDb();
  await db.insert(schema.reminders).values({ title, dueAt, source: "app" });
  refresh();
}

/** Doesn't refresh the page, so the ticked row stays visible with an Undo button until the next load. */
export async function completeReminder(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.reminders).set({ done: true }).where(eq(schema.reminders.id, id));
}

export async function reopenReminder(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.reminders).set({ done: false }).where(eq(schema.reminders.id, id));
}

// ───────────── Settings & manual triggers ─────────────
export async function saveSettings(form: FormData) {
  await guard();
  const tz = str(form, "timezone");
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { throw new Error(`Unknown timezone: ${tz}`); }
  const lines = (k: string) => str(form, k).split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  const db = await getDb();
  await getSettings();
  await db.update(schema.settings).set({
    timezone: tz,
    currency: str(form, "currency").toUpperCase() || "USD",
    locale: str(form, "locale") || "en-GB",
    city: str(form, "city"),
    latitude: String(num(form, "latitude")),
    longitude: String(num(form, "longitude")),
    briefingTime: /^\d{2}:\d{2}$/.test(str(form, "briefingTime")) ? str(form, "briefingTime") : "07:30",
    newsTopics: lines("newsTopics"),
    newsFeeds: lines("newsFeeds"),
  }).where(eq(schema.settings.id, 1));
  refresh("/settings");
}

export async function sendBriefingNow(): Promise<string> {
  await guard();
  const r = await runDailyBriefing();
  refresh("/settings");
  return JSON.stringify(r.results);
}

export async function refreshNewsNow(): Promise<string> {
  await guard();
  const s = await getSettings();
  // Return the error as text: production hides thrown server-action messages.
  const r = await refreshNews(todayIn(s.timezone), s.newsFeeds, s.newsTopics).catch((e: Error) => e);
  if (r instanceof Error) return `News refresh failed: ${r.message}`;
  refresh("/insights");
  return `Stored ${r.count} stories${r.highlight ? " with AI summaries" : " (headlines only: no AI key set)"}`;
}
