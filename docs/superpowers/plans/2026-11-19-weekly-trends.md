# Weekly AI & Tech-Tools Trends Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Collect AI/tools feed items daily and, once a week at the owner's chosen day and time, send a Gemini-written summary of 3–5 trends to Discord, Obsidian and the Insights page.

**Architecture:** A daily scheduler claim saves new items from `settings.trendsFeeds` into `trend_items`. A weekly claim (keyed by ISO week) sends the last 7 days of items to Gemini as indexed titles/snippets. It maps the returned indices back to stored items, renders Markdown and a Discord payload, stores the result in `trend_digests`, then delivers it. Pure logic (due check, week key, index mapping, rendering) lives in a tested module; DB and network code stays thin.

**Tech Stack:** Next.js 15 App Router, TypeScript 5, Drizzle ORM (Postgres / PGlite), rss-parser via `fetchFeeds`, Gemini REST, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-19-weekly-trends-design.md`

## Global Constraints

- Defaults: `trends_day` = 0 (Sunday), `trends_time` = `09:00`, `trends_feeds` = the 7 URLs in the spec's Sources table (verbatim). An empty feed list turns the feature off.
- Collection: `fetchFeeds(urls, 50)`, once per local day (claim `trends-collect:<YYYY-MM-DD>`). Delete items with `first_seen` older than 28 days.
- Weekly claim key `trends:<ISO year>-W<ww>` (e.g. `trends:2026-W47`); the input is items first seen in the last 7 days including today.
- Digest: 3–5 trends, each backed by items from **≥ 2 distinct sources**, 2–3 example items each; up to 5 "new tools worth a look"; never pad.
- Obsidian path: `<dirname(OBSIDIAN_FOLDER ?? "Daily Briefings")>/Weekly Trends/<week key>.md`. When the folder has no parent, use `Weekly Trends/<week key>.md`.
- Gemini: same `GEMINI_MODEL` default (`gemini-flash-lite-latest`), minimal thinking, 40 s timeout. Cap the input at the newest 600 items.
- Repo rules (`CLAUDE.md`): a dated `docs/CHANGELOG.md` entry; README in step; a drizzle migration plus a rerunnable `docs/migrations/*.sql`; `npm test` and `npm run build` before pushing. The owner runs the SQL **before** the code reaches `main`.
- No new dependencies. Module pages get no explanatory subtitles (owner rule).

## Review Focus

1. **Gemini returns bad indices** (out of range, duplicates, or a trend whose items come from one source). Drop those indices, then drop trends left with fewer than 2 sources. Never show a link the model invented. → Task 2 test `pickTrends drops bad indices and single-source trends`.
2. **A week with zero stored items** (feeds down or just added). Make no Gemini call and send nothing, and the result says why. → Task 3 test `buildTrendsInput returns null with no items`.
3. **Trend time later than the last tick** (e.g. `23:59` with ticks every 15 min would never fire). Saved times round down to a quarter hour. → Task 1 test `quarterHour rounds down`.
4. **Long titles or snippets breaking Discord limits** (description 4096, field value 1024 chars). → Task 2 test `renderTrendsDiscord stays within Discord limits`.
5. **Week key around New Year** (e.g. 2026-12-31 is ISO week 2026-W53; 2027-01-01 is also 2026-W53). → Task 1 test `isoWeek handles the year boundary`.

---

### Task 1: Schema, migration and scheduling helpers

**Files:**
- Modify: `lib/db/schema.ts` (settings columns; new tables after `newsItems`)
- Modify: `lib/dates.ts` (append helpers)
- Create: `drizzle/0006_weekly_trends.sql` (via `npm run db:generate`, then rename and update the tag in `drizzle/meta/_journal.json`)
- Create: `docs/migrations/2026-11-19-weekly-trends.sql`
- Modify: `scripts/seed.ts` (no change needed unless types break)
- Test: `tests/trends.test.ts`

**Interfaces:**
- Produces (schema):
  - `settings.trendsDay: integer("trends_day").notNull().default(0)`
  - `settings.trendsTime: text("trends_time").notNull().default("09:00")`
  - `settings.trendsFeeds: jsonb("trends_feeds").$type<string[]>().notNull().default([...7 URLs])`
  - `trendItems` table `trend_items`: `id serial pk, url text notNull unique, title text notNull, source text notNull, snippet text, published timestamptz, firstSeen date("first_seen") notNull`
  - `trendDigests` table `trend_digests`: `id serial pk, week text notNull unique, periodStart date notNull, periodEnd date notNull, digest jsonb notNull, markdown text notNull, sentAt timestamptz, deliveryError text`
- Produces (`lib/dates.ts`):
  - `isoWeek(d: ISODate): string`, e.g. `"2026-W47"`
  - `quarterHour(hhmm: string): string` rounds minutes down to 00/15/30/45; invalid input → `"09:00"`
  - `trendsDue(s: { trendsDay: number; trendsTime: string; trendsFeeds: string[] }, today: ISODate, hhmm: string): boolean`

- [ ] **Step 1: Write the failing tests** in `tests/trends.test.ts`:

```ts
expect(isoWeek("2026-11-19")).toBe("2026-W47");
// isoWeek handles the year boundary
expect(isoWeek("2026-12-31")).toBe("2026-W53");
expect(isoWeek("2027-01-01")).toBe("2026-W53");
expect(isoWeek("2027-01-04")).toBe("2027-W01");
// quarterHour rounds down
expect(quarterHour("23:59")).toBe("23:45");
expect(quarterHour("09:00")).toBe("09:00");
expect(quarterHour("7:5")).toBe("09:00");
// trendsDue: 2026-11-22 is a Sunday
const s = { trendsDay: 0, trendsTime: "09:00", trendsFeeds: ["https://x"] };
expect(trendsDue(s, "2026-11-22", "09:00")).toBe(true);
expect(trendsDue(s, "2026-11-22", "08:45")).toBe(false);
expect(trendsDue(s, "2026-11-23", "10:00")).toBe(false);
expect(trendsDue({ ...s, trendsFeeds: [] }, "2026-11-22", "10:00")).toBe(false);
```

- [ ] **Step 2: Run** `npx vitest run tests/trends.test.ts`. Expected: FAIL (functions not exported).
- [ ] **Step 3: Implement** the three helpers in `lib/dates.ts`. `trendsDue` uses the existing `dayOfWeek`. Add the schema columns and tables listed above.
- [ ] **Step 4: Run** `npm run db:generate`. Rename the file to `0006_weekly_trends.sql` and update its tag in `_journal.json`. Write `docs/migrations/2026-11-19-weekly-trends.sql` as rerunnable SQL: `CREATE TABLE IF NOT EXISTS` for both tables, `ALTER TABLE "settings" ADD COLUMN IF NOT EXISTS` for the three columns with the same defaults, and a header comment saying to run it before the new version goes live.
- [ ] **Step 5: Run** `npx vitest run tests/trends.test.ts` and `npx tsc --noEmit`. Expected: PASS, no type errors. Then run `rm -rf <scratch>/t && DATABASE_URL=pglite:<scratch>/t npm run db:seed`. Expected: "Seeded demo data". Also run the docs SQL twice against that PGlite DB without errors.
- [ ] **Step 6: Commit** `feat(trends): schema, migration and scheduling helpers`

### Task 2: Gemini trends call, index mapping and rendering

**Files:**
- Modify: `lib/integrations/gemini.ts` (extract the shared request into `generateJson`, add `summariseTrendsGemini`)
- Create: `lib/modules/insights/trends-logic.ts` (pure, no `server-only`)
- Test: `tests/trends.test.ts`, `tests/gemini.test.ts` (existing news tests must stay green)

**Interfaces:**
- Produces (`trends-logic.ts`):
  - `type TrendSource = { title: string; url: string; source: string; snippet: string | null }`
  - `TrendsOut = z.object({ trends: z.array(z.object({ title: z.string(), why: z.string(), items: z.array(z.number().int()) })), tools: z.array(z.number().int()) })`
  - `type TrendDigest = { trends: { title: string; why: string; links: TrendSource[] }[]; tools: TrendSource[] }`
  - `pickTrends(items: TrendSource[], out: z.infer<typeof TrendsOut>): TrendDigest`: drops out-of-range and duplicate indices, keeps at most 3 links per trend, drops a trend whose links span fewer than 2 distinct `source`s, keeps at most 5 trends and 5 tools
  - `TRENDS_SYSTEM: string`, `trendsPrompt(items: TrendSource[]): string`, with the content rules from Global Constraints and the snippet clipped to 300 chars
  - `renderTrendsMarkdown(d: TrendDigest, meta: { week: string; start: ISODate; end: ISODate }): string`, with front-matter `week`, `period`, `type: weekly-trends`
  - `renderTrendsDiscord(d: TrendDigest, meta: same, appUrl?: string): DiscordPayload`: one embed, title `Weekly trends · <d MMM>–<d MMM>`, one field per trend, plus a "New tools worth a look" field
- Produces (`gemini.ts`): `summariseTrendsGemini(items: TrendSource[]): Promise<TrendDigest>`, which calls Gemini with the `TrendsOut` response schema, parses with `TrendsOut`, and returns `pickTrends(...)`. `summariseNewsGemini` keeps its signature and behaviour.

- [ ] **Step 1: Write the failing tests:**

```ts
// pickTrends drops bad indices and single-source trends
const items = [a("A","TLDR AI"), a("B","Hacker News"), a("C","TLDR AI")];
const d = pickTrends(items, { trends: [
  { title: "T1", why: "w", items: [0, 1, 1, 9] },   // dup + out of range dropped → 2 sources, kept
  { title: "T2", why: "w", items: [0, 2] },         // one source only → dropped
], tools: [2, 7] });
expect(d.trends.map((t) => [t.title, t.links.map((l) => l.title)])).toEqual([["T1", ["A", "B"]]]);
expect(d.tools.map((t) => t.title)).toEqual(["C"]);
// renderTrendsDiscord stays within Discord limits
const long = { trends: Array.from({ length: 5 }, (_, i) => ({ title: "x".repeat(300), why: "y".repeat(2000), links: [items[0], items[1]] })), tools: [] };
const e = renderTrendsDiscord(long, { week: "2026-W47", start: "2026-11-16", end: "2026-11-22" }).embeds![0];
expect(e.fields!.every((f) => f.value.length <= 1024 && f.name.length <= 256)).toBe(true);
// renderTrendsMarkdown
expect(renderTrendsMarkdown(d, meta)).toContain("type: weekly-trends");
expect(renderTrendsMarkdown(d, meta)).toContain("[A](");
```

- [ ] **Step 2: Run** `npx vitest run tests/trends.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `trends-logic.ts`. In `gemini.ts`, extract `generateJson(system: string, prompt: string, schema: object): Promise<unknown>` from `summariseNewsGemini` (same timeout, retry-on-400, error messages), then add `summariseTrendsGemini`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass, including the existing Gemini tests.
- [ ] **Step 5: Commit** `feat(trends): Gemini trend summary, index mapping and rendering`

### Task 3: Collection, weekly run and scheduler

**Files:**
- Create: `lib/modules/insights/trends.ts` (`server-only`)
- Modify: `lib/scheduler.ts` (two new claim blocks after the news block)
- Test: `tests/trends.test.ts`

**Interfaces:**
- Consumes: Task 1 schema and helpers; Task 2 `summariseTrendsGemini`, `renderTrends*`; existing `fetchFeeds`, `sendDiscord`, `upsertFile`, `geminiConfigured`.
- Produces (`trends.ts`):
  - `collectTrendItems(today: ISODate, feeds: string[]): Promise<{ added: number; deleted: number }>`: insert with `onConflictDoNothing` on `url`, then delete `first_seen < addDays(today, -28)`
  - `buildTrendsInput(rows: TrendSource[]): TrendSource[] | null`: pure, exported for tests; `null` when empty, otherwise the newest 600
  - `runWeeklyTrends(today: ISODate): Promise<{ week: string; results: Record<string, string> }>`: collect for today, load items with `first_seen` in `[today−6, today]`, stop with `results.skipped = "no items this week"` when `buildTrendsInput` is null, throw when Gemini isn't configured, otherwise summarise, upsert the `trend_digests` row by `week`, then send to Discord and Obsidian, recording each outcome as the briefing does (`results.discord`, `results.obsidian`, `deliveryError`)
  - `latestTrendDigest(): Promise<typeof schema.trendDigests.$inferSelect | undefined>`
- Scheduler: when `settings.trendsFeeds.length`, claim `trends-collect:<today>` → `collectTrendItems`, releasing on error. When `trendsDue(...) && geminiConfigured()` (no key = no weekly run, no retry loop), claim `trends:<isoWeek(today)>` → `runWeeklyTrends`, releasing on error. Log both under `log.trends`.

- [ ] **Step 1: Write the failing test:** `buildTrendsInput returns null with no items` → `expect(buildTrendsInput([])).toBeNull()`, and `expect(buildTrendsInput(Array(700).fill(x))!.length).toBe(600)`.
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Implement** `trends.ts` and the scheduler blocks.
- [ ] **Step 4: Verify locally:** run `npm test` and `npm run build` (both pass). Then start the demo app (`ALLOW_NO_AUTH=1 DATABASE_URL=pglite:<dir> CRON_SECRET=x npx next start -p 3100`) and POST `/api/cron/tick` with `Authorization: Bearer x` (curl `--noproxy '*'`). Expected: the JSON log shows `trends.collect.added > 0`. A second tick shows no new collect run.
- [ ] **Step 5: Commit** `feat(trends): daily collection and weekly run in the scheduler`

### Task 4: Settings, Insights page and docs

**Files:**
- Modify: `app/actions.ts` (`saveSettings` fields; new `sendTrendsNow`)
- Modify: `app/settings/page.tsx` (day select, time input `step={900}`, feeds textarea, "Send this week's trends now" button next to the briefing buttons, same component pattern as `SendNow`)
- Modify: `app/insights/page.tsx` (latest digest above today's news: week label, trends with links, tools line; nothing when there is no digest)
- Modify: `docs/CHANGELOG.md`, `README.md`, `docs/SETUP.md`, `PRODUCT.md`

**Interfaces:**
- Consumes: `quarterHour`, `runWeeklyTrends`, `latestTrendDigest`, `todayIn`.
- Produces: `sendTrendsNow(): Promise<string>`, which calls `runWeeklyTrends(today)` regardless of day or claim and returns `JSON.stringify(results)`. `saveSettings` validates `trendsDay` as an integer 0–6 (else 0), stores `trendsTime` as `quarterHour(...)` and `trendsFeeds` as `lines("trendsFeeds")`.

- [ ] **Step 1: Implement** the action, the Settings fields and the Insights section, following the existing markup and classes on those pages.
- [ ] **Step 2: Verify locally** on the demo app: save Sunday / 09:10 → the page shows 09:00. Clearing the feeds saves an empty list, and the next tick logs no trends work. The Insights page renders without a digest. "Send this week's trends now" without `GEMINI_API_KEY` shows a clear Gemini error, not a crash. Take one desktop and one iPhone screenshot of Settings and Insights to check the layout.
- [ ] **Step 3: Docs.** Add a changelog entry (with the action to run `docs/migrations/2026-11-19-weekly-trends.sql` first), update the README Insights row and "Next", add the Settings fields to `docs/SETUP.md`, and move "Insights digests" to Built in `PRODUCT.md`.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `feat(trends): settings, Insights page and docs`. Push to the session branch only. Push to `main` **after the owner confirms the SQL ran**.
