"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { quarterHour, todayIn } from "@/lib/dates";
import { dedupeHash } from "@/lib/modules/finance/logic";
import { editGoalTarget, stepGoal } from "@/lib/modules/goals/logic";
import { toggleHabitLog } from "@/lib/modules/habits/queries";
import { runDailyBriefing } from "@/lib/briefing/run";
import { refreshNews } from "@/lib/modules/insights/news";
import { runWeeklyTrends } from "@/lib/modules/insights/trends";
import { authEnabled, supabaseServer, isAllowedEmail } from "@/lib/auth/supabase";
import { createSource } from "@/lib/modules/knowledge/source-steps";
import { startCheck } from "@/lib/modules/knowledge/check-steps";
import { deleteCard as deleteFlashcard, reviewCard, setPaused, updateCard as updateFlashcard } from "@/lib/modules/knowledge/cards";
import { checkRunning, knowledgeFolder, removeSource, requeueSource } from "@/lib/modules/knowledge/queries";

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
    currency: await currencyOf(form),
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
    dedupeHash: dedupeHash(t, `manual|${Date.now()}`),
  });
  refresh("/finance");
}

export async function updateTransaction(id: number, form: FormData) {
  await guard();
  const t = await transactionFields(form);
  if (!t) return;
  const db = await getDb();
  // The dedupe hash is kept so a re-sent Shortcut purchase is still recognised as a duplicate.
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
    name, kind: str(form, "kind") === "income" ? "income" : "expense",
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

// ───────────── Tasks & projects ─────────────
/** datetime-local value from a form, interpreted in the user's timezone; null when empty. */
async function dueFromForm(form: FormData): Promise<Date | null> {
  const due = str(form, "due");
  if (!due) return null;
  const { icsToIso } = await import("@/lib/integrations/caldav");
  const compact = due.replace(/[-:]/g, "").padEnd(15, "0").slice(0, 15);
  return new Date(icsToIso(compact, "", (await getSettings()).timezone).iso);
}

/** The form's optional project id, or null for "No project"; a stale, missing or finished project also gives null. */
async function projectFromForm(form: FormData): Promise<number | null> {
  const v = str(form, "project");
  if (!v) return null;
  const parsed = z.coerce.number().int().positive().safeParse(v);
  if (!parsed.success) return null;
  const db = await getDb();
  const [p] = await db.select({ id: schema.projects.id, done: schema.projects.done }).from(schema.projects).where(eq(schema.projects.id, parsed.data));
  return p && !p.done ? p.id : null;
}

const Id = z.number().int().positive();

export async function addReminder(form: FormData) {
  await guard();
  const title = str(form, "title");
  if (!title) return;
  const dueAt = await dueFromForm(form);
  const projectId = await projectFromForm(form);
  const db = await getDb();
  let position = 0;
  if (projectId != null) {
    const [m] = await db.select({ max: max(schema.reminders.position) }).from(schema.reminders).where(eq(schema.reminders.projectId, projectId));
    position = (m?.max ?? 0) + 1;
  }
  await db.insert(schema.reminders).values({ title, dueAt, projectId, position });
  refresh("/projects");
}

/** Doesn't refresh the page, so the ticked row stays visible with an Undo button until the next load. */
export async function completeReminder(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.reminders).set({ done: true, doneAt: new Date() }).where(eq(schema.reminders.id, id));
}

export async function reopenReminder(id: number) {
  await guard();
  const db = await getDb();
  await db.update(schema.reminders).set({ done: false, doneAt: null }).where(eq(schema.reminders.id, id));
}

/** Tick or untick a task on the Projects page. */
export async function setTaskDone(id: number, done: boolean) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.update(schema.reminders).set({ done, doneAt: done ? new Date() : null }).where(eq(schema.reminders.id, id));
  refresh("/projects");
}

export async function updateTask(form: FormData) {
  await guard();
  const id = Id.parse(num(form, "id"));
  const title = str(form, "title");
  if (!title) return;
  const dueAt = await dueFromForm(form);
  const projectId = await projectFromForm(form);
  const db = await getDb();
  const [cur] = await db.select().from(schema.reminders).where(eq(schema.reminders.id, id));
  if (!cur) return;
  const set: Partial<typeof schema.reminders.$inferInsert> = { title, dueAt, projectId };
  if (projectId !== cur.projectId && projectId != null) { // moved: go to the end of the new project's list
    const [m] = await db.select({ max: max(schema.reminders.position) }).from(schema.reminders).where(eq(schema.reminders.projectId, projectId));
    set.position = (m?.max ?? 0) + 1;
  }
  await db.update(schema.reminders).set(set).where(eq(schema.reminders.id, id));
  refresh("/projects");
}

export async function deleteTask(id: number) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.delete(schema.reminders).where(eq(schema.reminders.id, id));
  refresh("/projects");
}

export async function addProject(form: FormData) {
  await guard();
  const name = str(form, "name");
  if (!name) return;
  const db = await getDb();
  await db.insert(schema.projects).values({ name });
  refresh("/projects");
}

export async function updateProject(form: FormData) {
  await guard();
  const id = Id.parse(num(form, "id"));
  const name = str(form, "name");
  if (!name) return;
  const db = await getDb();
  await db.update(schema.projects).set({ name, notes: str(form, "notes") || null }).where(eq(schema.projects.id, id));
  refresh("/projects");
}

export async function setProjectDone(id: number, done: boolean) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.update(schema.projects).set({ done, doneAt: done ? new Date() : null }).where(eq(schema.projects.id, id));
  refresh("/projects");
}

/** Deletes the project's tasks too (FK cascade). */
export async function deleteProject(id: number) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.delete(schema.projects).where(eq(schema.projects.id, id));
  refresh("/projects");
}

// ───────────── Goals (Achievements) ─────────────

const GoalForm = z.object({
  title: z.string().min(1),
  year: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int().min(1900).max(3000).nullable()),
  target: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int().min(1).max(1_000_000).nullable()),
});

function goalFields(form: FormData) {
  return GoalForm.parse({ title: str(form, "title"), year: str(form, "year"), target: str(form, "target") });
}

export async function addGoal(form: FormData) {
  await guard();
  const f = goalFields(form);
  const db = await getDb();
  const [m] = await db.select({ max: max(schema.goals.position) }).from(schema.goals);
  await db.insert(schema.goals).values({ ...f, position: (m?.max ?? 0) + 1 });
  refresh("/goals");
}

export async function updateGoal(form: FormData) {
  await guard();
  const id = Id.parse(num(form, "id"));
  const f = goalFields(form);
  const db = await getDb();
  const [cur] = await db.select().from(schema.goals).where(eq(schema.goals.id, id));
  if (!cur) return;
  const next = editGoalTarget(cur, f.target, await today());
  await db.update(schema.goals).set({ ...next, title: f.title, year: f.year }).where(eq(schema.goals.id, id));
  refresh("/goals");
}

/** Plain goals only; count goals move with stepGoalAction. */
export async function toggleGoal(id: number) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  const [g] = await db.select().from(schema.goals).where(eq(schema.goals.id, id));
  if (!g || g.target != null) return;
  const done = !g.done;
  await db.update(schema.goals).set({ done, doneAt: done ? await today() : null }).where(eq(schema.goals.id, id));
  refresh("/goals");
}

export async function stepGoalAction(id: number, delta: 1 | -1) {
  await guard();
  Id.parse(id);
  z.union([z.literal(1), z.literal(-1)]).parse(delta);
  const db = await getDb();
  const [g] = await db.select().from(schema.goals).where(eq(schema.goals.id, id));
  if (!g || g.target == null) return;
  const next = stepGoal(g, delta, await today());
  await db.update(schema.goals).set({ progress: next.progress, done: next.done, doneAt: next.doneAt }).where(eq(schema.goals.id, id));
  refresh("/goals");
}

export async function deleteGoal(id: number) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.delete(schema.goals).where(eq(schema.goals.id, id));
  refresh("/goals");
}

// ───────────── Notes ─────────────

export async function createNote() {
  await guard();
  const db = await getDb();
  const [n] = await db.insert(schema.notes).values({}).returning({ id: schema.notes.id });
  refresh("/notes");
  redirect("/notes/" + n.id);
}

/** Autosave: no revalidation, so typing never resets the editor. */
export async function saveNote(id: number, body: string) {
  await guard();
  Id.parse(id);
  const text = z.string().max(100_000).parse(body);
  const db = await getDb();
  const rows = await db.update(schema.notes).set({ body: text, updatedAt: new Date() }).where(eq(schema.notes.id, id)).returning({ id: schema.notes.id });
  if (!rows.length) throw new Error("Note not found");
}

export async function setNotePinned(id: number, pinned: boolean) {
  await guard();
  Id.parse(id);
  z.boolean().parse(pinned);
  const db = await getDb();
  await db.update(schema.notes).set({ pinned }).where(eq(schema.notes.id, id));
  refresh("/notes");
}

export async function deleteNote(id: number) {
  await guard();
  Id.parse(id);
  const db = await getDb();
  await db.delete(schema.notes).where(eq(schema.notes.id, id));
  refresh("/notes");
  redirect("/notes");
}

const CardPaid = z.object({ cardId: z.number().int().positive(), statement: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), paid: z.boolean() });

/** Tick or untick a card statement as paid. */
export async function setCardPaid(input: { cardId: number; statement: string; paid: boolean }) {
  await guard();
  const { cardId, statement, paid } = CardPaid.parse(input);
  const db = await getDb();
  if (paid) await db.insert(schema.cardPayments).values({ cardId, statementDate: statement }).onConflictDoNothing();
  else await db.delete(schema.cardPayments).where(and(eq(schema.cardPayments.cardId, cardId), eq(schema.cardPayments.statementDate, statement)));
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
    trendsDay: Number.isInteger(num(form, "trendsDay")) && num(form, "trendsDay") >= 0 && num(form, "trendsDay") <= 6 ? num(form, "trendsDay") : 0,
    trendsTime: quarterHour(str(form, "trendsTime")),
    trendsFeeds: lines("trendsFeeds"),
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

/** Runs this week's trends summary now, whatever the day (and even if this week's was already sent). */
export async function sendTrendsNow(): Promise<string> {
  await guard();
  const s = await getSettings();
  const r = await runWeeklyTrends(todayIn(s.timezone), s.trendsFeeds).catch((e: Error) => e);
  if (r instanceof Error) return `Weekly trends failed: ${r.message}`;
  refresh("/insights");
  return JSON.stringify(r.results);
}

// ---------- Knowledge ----------
// These return errors as values: production hides thrown server-action messages.

function refreshKnowledge() {
  revalidatePath("/");
  revalidatePath("/knowledge", "layout");
}

/** Adds a source from a link, pasted text (with an optional title) or an uploaded file. */
export async function addKnowledgeSource(form: FormData): Promise<{ id?: number; error?: string }> {
  await guard();
  const file = form.get("file");
  const url = str(form, "url");
  const text = String(form.get("text") ?? "").trim();
  let r: Awaited<ReturnType<typeof createSource>>;
  if (file instanceof File && file.size > 0) {
    r = await createSource({ file: { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) } });
  } else if (url) {
    r = await createSource({ url });
  } else if (text) {
    r = await createSource({ text, title: str(form, "title") || undefined });
  } else {
    return { error: "Add a link, some text or a file" };
  }
  if ("error" in r) return { error: r.error };
  refreshKnowledge();
  return { id: r.id };
}

/** Runs a failed source again from the step that failed. */
export async function retrySource(id: number): Promise<{ error?: string }> {
  await guard();
  Id.parse(id);
  const r = await requeueSource(id);
  refreshKnowledge();
  return r;
}

export async function deleteSource(id: number) {
  await guard();
  Id.parse(id);
  await removeSource(id);
  refreshKnowledge();
  redirect("/knowledge");
}

/** Starts a check of one note in the vault's knowledge folder. */
export async function checkNote(path: string): Promise<{ error?: string }> {
  await guard();
  const p = z.string().min(1).max(1000).parse(path);
  const root = knowledgeFolder().replace(/\/+$/, "") + "/";
  if (!p.startsWith(root) || !p.toLowerCase().endsWith(".md") || p.split("/").includes("..")) return { error: "That note is not in the knowledge folder" };
  if (!process.env.OBSIDIAN_REPO) return { error: "The Obsidian vault is not connected (OBSIDIAN_REPO is not set)" };
  if (!process.env.GEMINI_API_KEY) return { error: "Gemini is not connected (GEMINI_API_KEY is not set)" };
  if (await checkRunning(p)) return {};
  await startCheck(p);
  refreshKnowledge();
  return {};
}

/** Records one review. No revalidation, so the review screen keeps its place. */
export async function reviewCardAction(id: number, knew: boolean) {
  await guard();
  Id.parse(id);
  await reviewCard(id, z.boolean().parse(knew));
}

export async function editCard(form: FormData) {
  await guard();
  const id = Id.parse(num(form, "id"));
  const front = str(form, "front"), back = str(form, "back");
  if (!front || !back) return;
  await updateFlashcard(id, { front, back });
  refreshKnowledge();
}

export async function removeCard(id: number) {
  await guard();
  Id.parse(id);
  await deleteFlashcard(id);
  refreshKnowledge();
}

export async function pauseCard(id: number, paused: boolean) {
  await guard();
  Id.parse(id);
  await setPaused(id, z.boolean().parse(paused));
  refreshKnowledge();
}
