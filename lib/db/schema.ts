import {
  pgTable, serial, text, integer, numeric, boolean, date, timestamp, jsonb, uniqueIndex, index, time,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

// ---------- Finance ----------
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  kind: text("kind", { enum: ["income", "expense"] }).notNull().default("expense"),
});

export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  last4: text("last4"),
  statementDay: integer("statement_day").notNull(), // day of month the statement closes
  dueDay: integer("due_day").notNull(),             // day of month the payment is due
  createdAt: createdAt(),
});

/** Card statements marked as paid (one row per card and statement closing date). */
export const cardPayments = pgTable("card_payments", {
  id: serial("id").primaryKey(),
  cardId: integer("card_id").notNull().references(() => cards.id, { onDelete: "cascade" }),
  statementDate: date("statement_date").notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("card_payments_unique").on(t.cardId, t.statementDate)]);

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  type: text("type", { enum: ["income", "expense"] }).notNull(),
  description: text("description").notNull().default(""),
  merchant: text("merchant"),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  cardId: integer("card_id").references(() => cards.id, { onDelete: "set null" }),
  currency: text("currency"), // ISO code; null = the home currency in settings
  source: text("source", { enum: ["manual", "shortcut", "statement"] }).notNull().default("manual"),
  dedupeHash: text("dedupe_hash").notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("transactions_dedupe_idx").on(t.dedupeHash)]);

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  cycle: text("cycle", { enum: ["weekly", "monthly", "quarterly", "yearly"] }).notNull().default("monthly"),
  nextBillDate: date("next_bill_date").notNull(),
  status: text("status", { enum: ["active", "paused", "cancelled"] }).notNull().default("active"),
  url: text("url"),
  cardId: integer("card_id").references(() => cards.id, { onDelete: "set null" }), // charged to this card
  currency: text("currency"),
  createdAt: createdAt(),
});

export const instalments = pgTable("instalments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  principal: numeric("principal", { precision: 12, scale: 2 }).notNull(),
  monthlyAmount: numeric("monthly_amount", { precision: 12, scale: 2 }).notNull(),
  startDate: date("start_date").notNull(),
  dueDay: integer("due_day").notNull().default(1),
  monthsTotal: integer("months_total").notNull(),
  cardId: integer("card_id").references(() => cards.id, { onDelete: "set null" }), // billed on this card's statement date
  currency: text("currency"),
  createdAt: createdAt(),
});

// ---------- Habits ----------
export const habits = pgTable("habits", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("✅"),
  // days of week the habit is due, 0=Sun..6=Sat
  days: jsonb("days").$type<number[]>().notNull().default([0, 1, 2, 3, 4, 5, 6]),
  reminderTime: time("reminder_time"),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
});

export const habitLogs = pgTable("habit_logs", {
  id: serial("id").primaryKey(),
  habitId: integer("habit_id").notNull().references(() => habits.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
}, (t) => [uniqueIndex("habit_logs_unique").on(t.habitId, t.date)]);

// ---------- Health ----------
export const healthDaily = pgTable("health_daily", {
  date: date("date").primaryKey(),
  steps: integer("steps"),
  activeKcal: integer("active_kcal"),
  exerciseMin: integer("exercise_min"), // Apple Watch exercise ring (運動分鐘)
  weightKg: numeric("weight_kg", { precision: 5, scale: 2 }),
  bodyFatPct: numeric("body_fat_pct", { precision: 4, scale: 1 }),
  bmi: numeric("bmi", { precision: 4, scale: 1 }),
});

// ---------- Insights (phase 2) ----------
export const newsItems = pgTable("news_items", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull().unique(),
  source: text("source").notNull(),
  summary: text("summary"),
});

/** Feed items collected daily for the weekly trends summary (kept 28 days). */
export const trendItems = pgTable("trend_items", {
  id: serial("id").primaryKey(),
  url: text("url").notNull().unique(),
  title: text("title").notNull(),
  source: text("source").notNull(),
  snippet: text("snippet"),
  published: timestamp("published", { withTimezone: true }),
  firstSeen: date("first_seen").notNull(),
});

export const trendDigests = pgTable("trend_digests", {
  id: serial("id").primaryKey(),
  week: text("week").notNull().unique(), // e.g. "2026-W47"
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  digest: jsonb("digest").notNull(),
  markdown: text("markdown").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  deliveryError: text("delivery_error"),
});

// ---------- Planning ----------
export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  notes: text("notes"),
  done: boolean("done").notNull().default(false),
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  // null = long-term
  year: integer("year"),
  // null = plain tick, otherwise a count to reach
  target: integer("target"),
  progress: integer("progress").notNull().default(0),
  done: boolean("done").notNull().default(false),
  doneAt: date("done_at"),
  position: integer("position").notNull().default(0),
  createdAt: createdAt(),
});

export const notes = pgTable("notes", {
  id: serial("id").primaryKey(),
  body: text("body").notNull().default(""),
  pinned: boolean("pinned").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------- Knowledge ----------
/** Things Anvinia learns from: a video link, pasted article text, etc. Text unions are checked in zod. */
export const knowledgeSources = pgTable("knowledge_sources", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  url: text("url"),
  title: text("title").notNull().default(""),
  status: text("status").notNull().default("queued"),
  error: text("error"),
  transcript: text("transcript"),
  summary: text("summary"),
  keyPoints: jsonb("key_points").$type<string[]>(),
  durationS: integer("duration_s"),
  obsidianPath: text("obsidian_path"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("knowledge_sources_url_unique").on(t.url)]);

/** Background work queue for the knowledge pipeline (one row per source or note check). */
export const knowledgeJobs = pgTable("knowledge_jobs", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  refId: integer("ref_id").notNull(),
  step: text("step").notNull(),
  state: jsonb("state").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  error: text("error"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("knowledge_jobs_status_locked_idx").on(t.status, t.lockedUntil)]);

/** A check of one Obsidian note (by path and content hash). */
export const noteChecks = pgTable("note_checks", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  sha: text("sha").notNull(),
  sourceId: integer("source_id").references(() => knowledgeSources.id, { onDelete: "set null" }),
  mode: text("mode"),
  status: text("status").notNull().default("queued"),
  result: jsonb("result"),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Spaced-repetition flashcards. (Named flashcards: `cards` is already the credit cards table.) */
export const flashcards = pgTable("flashcards", {
  id: serial("id").primaryKey(),
  sourceId: integer("source_id").references(() => knowledgeSources.id, { onDelete: "cascade" }),
  checkId: integer("check_id").references(() => noteChecks.id, { onDelete: "cascade" }),
  notePath: text("note_path"),
  front: text("front").notNull(),
  back: text("back").notNull(),
  step: integer("step").notNull().default(0),
  dueOn: date("due_on").notNull(),
  paused: boolean("paused").notNull().default(false),
  lastReviewedOn: date("last_reviewed_on"),
  createdAt: createdAt(),
}, (t) => [index("flashcards_due_on_idx").on(t.dueOn)]);

// ---------- Shared ----------
export const reminders = pgTable("reminders", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }),
  done: boolean("done").notNull().default(false),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
  position: integer("position").notNull().default(0),
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const briefings = pgTable("briefings", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().unique(),
  markdown: text("markdown").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  deliveryError: text("delivery_error"), // why the Discord send failed, if it did
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  timezone: text("timezone").notNull().default("UTC"),
  currency: text("currency").notNull().default("USD"),
  locale: text("locale").notNull().default("en-GB"),
  latitude: numeric("latitude", { precision: 8, scale: 4 }).notNull().default("51.5072"),
  longitude: numeric("longitude", { precision: 8, scale: 4 }).notNull().default("-0.1276"),
  city: text("city").notNull().default("London"),
  briefingTime: text("briefing_time").notNull().default("07:30"), // HH:MM local time
  newsTopics: jsonb("news_topics").$type<string[]>().notNull().default(["technology", "finance", "world"]),
  newsFeeds: jsonb("news_feeds").$type<string[]>().notNull().default([
    "https://feeds.bbci.co.uk/news/world/rss.xml",
    "https://feeds.bbci.co.uk/news/technology/rss.xml",
    "https://feeds.bbci.co.uk/news/business/rss.xml",
  ]),
  trendsDay: integer("trends_day").notNull().default(0), // 0=Sun..6=Sat
  trendsTime: text("trends_time").notNull().default("09:00"), // HH:MM local time
  trendsFeeds: jsonb("trends_feeds").$type<string[]>().notNull().default([
    "https://tldr.tech/api/rss/ai",
    "https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml",
    "https://www.producthunt.com/feed",
    "https://hnrss.org/best",
    "https://simonwillison.net/atom/everything/",
    "https://www.latent.space/feed",
    "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
  ]),
});

/** Idempotency log for scheduled sends (e.g. "briefing:2026-11-14", "habit:3:2026-11-14"). */
export const sentNotifications = pgTable("sent_notifications", {
  key: text("key").primaryKey(),
  sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Settings = typeof settings.$inferSelect;
export type Habit = typeof habits.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Card = typeof cards.$inferSelect;
export type Instalment = typeof instalments.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
