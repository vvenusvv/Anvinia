# Health Charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show 12-month weight and weekly-exercise charts with a trend line and a direction sentence on the Health page, after bringing in one year of history and cleaning up copied weigh-ins.

**Architecture:** The trend maths (best-fit line, weekly totals, direction sentence) lives in a pure, tested module. A server-rendered inline-SVG component draws a chart from points plus a fitted line. The health ingest accepts a `days` list so a one-off catch-up Shortcut can send a year in one request. A rerunnable SQL file clears weigh-ins that were copied onto non-weigh-in days.

**Tech Stack:** Next.js 15 App Router (server components), TypeScript 5, Tailwind 4 with the `DESIGN.md` tokens, Drizzle (Postgres / PGlite), zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-19-health-charts-design.md`

## Global Constraints

- Both charts cover the **last 12 months**. Exercise = one bar per **Monday–Sunday week**, the last **52 complete** weeks; the current week is excluded.
- A week whose total is 0 or missing has no bar and isn't used for the trend.
- Fewer than **3 points** → "Not enough data yet" (no line, no sentence).
- Direction sentence: `▲`/`▼` + change + unit + `over <span>`, or `steady over <span>` when the change rounds to 0. Weight to 1 decimal (`kg`), exercise to whole minutes (`min/week`). Span: under 70 days → `N weeks`, else `N months` (days / 30.44, rounded).
- `days` cap: **400** entries, each needing a `date` in `YYYY-MM-DD`. Each entry follows the existing rule: only fields that were sent are saved.
- No new dependencies and no schema change. Colours come from theme tokens (dark mode works). The SVG has `role="img"` and an `aria-label` with the direction sentence. No explanatory subtitles on module pages (owner rule).
- Repo rules (`CLAUDE.md`): a dated `docs/CHANGELOG.md` entry; README and `shortcuts/README.md` in step; `npm test` and `npm run build` before pushing. With no schema change, this is a non-major change and can go straight to `main`.

## Review Focus

1. **Catch-up sends dates in the iPhone's display format** (e.g. `3 Jan 2026`): the request is rejected with a clear 400 rather than saving to the wrong day. → Task 1 test `days rejects non-ISO dates`.
2. **Weight comes back from the DB as text** (`numeric` → string): it must be converted to a number before fitting, or the line is NaN. → Task 3 Step 3 builds points with `Number(...)`; Task 2's tests use numbers.
3. **Only 1–2 weigh-ins in the year:** no line and no sentence, just "Not enough data yet". → Task 2 test `fitLine needs 3 points`.
4. **A zero-minute week before the Watch existed:** no bar, so no fake rising trend. → Task 2 test `weeklyTotals skips empty weeks and the current week`.
5. **Copies after a missed nightly run** (copy two days after the weigh-in): cleared, and a second run of the SQL changes nothing. → Task 4 Step 2.

---

### Task 1: Batch health ingest (`days`)

**Files:**
- Modify: `lib/ingest.ts` (`HealthBody`)
- Modify: `app/api/ingest/health/route.ts`
- Test: `tests/health-ingest.test.ts`

**Interfaces:**
- Produces: `HealthBody` gains `days?: Array<{ date: string; steps, activeKcal, exerciseMin, weightKg, bodyFatPct, bmi }>` (same field parsers as the single-day body; `date` required, regex `^\d{4}-\d{2}-\d{2}$`), with at most 400 entries. Route reply: `{ ok: true, days: <count saved> }` for a batch, and the existing `{ ok, date, saved }` for a single day.

- [ ] **Step 1: Write the failing tests** in `tests/health-ingest.test.ts`:

```ts
it("days parses a list of dated entries", () => {
  const b = HealthBody.parse({ days: [{ date: "2026-01-03", exerciseMin: "20", weightKg: "61.2 kg" }] });
  expect(b.days![0]).toMatchObject({ date: "2026-01-03", exerciseMin: 20, weightKg: 61.2 });
});
it("days rejects non-ISO dates", () => {
  expect(HealthBody.safeParse({ days: [{ date: "3 Jan 2026" }] }).success).toBe(false);
  expect(HealthBody.safeParse({ days: [{ exerciseMin: 5 }] }).success).toBe(false);
});
it("days is capped at 400", () => {
  expect(HealthBody.safeParse({ days: Array(401).fill({ date: "2026-01-01" }) }).success).toBe(false);
});
```

- [ ] **Step 2: Run** `npx vitest run tests/health-ingest.test.ts`. Expected: FAIL (no `days`).
- [ ] **Step 3: Implement.** In `lib/ingest.ts`, pull the per-day fields into one `z.object` (`HealthDay`), and build `HealthBody = HealthDay.extend({ date: optional, days: z.array(HealthDay.extend({ date: required })).max(400).optional() })`. In the route, move the "only overwrite what was sent" upsert into a local `saveDay(date, fields)`, and call it for each entry in `days` or for the single day.
- [ ] **Step 4: Run** `npm test`. Expected: all pass, including the existing body test.
- [ ] **Step 5: Commit** `feat(health): accept a list of days in the health ingest`

### Task 2: Trend maths

**Files:**
- Create: `lib/modules/health/trend.ts` (pure, no `server-only`)
- Test: `tests/health-trend.test.ts`

**Interfaces:**
- Produces:
  - `type Point = { x: number; y: number }`
  - `fitLine(points: Point[]): { slope: number; intercept: number } | null`: least squares; `null` when fewer than 3 points
  - `mondayOf(d: ISODate): ISODate`
  - `weeklyTotals(days: { date: ISODate; exerciseMin: number | null }[], today: ISODate): { week: ISODate; total: number }[]`: oldest first; weeks with `mondayOf(today) − 364 ≤ week < mondayOf(today)`; null counts as 0; weeks with total 0 are dropped
  - `direction(change: number, unit: "kg" | "min/week", spanDays: number): string`

- [ ] **Step 1: Write the failing tests:**

```ts
it("fitLine needs 3 points", () => {
  expect(fitLine([{ x: 0, y: 1 }, { x: 1, y: 3 }])).toBeNull();
  expect(fitLine([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }])).toEqual({ slope: 2, intercept: 1 });
});
it("weeklyTotals skips empty weeks and the current week", () => {
  // today Thu 2026-11-19 → current week starts 2026-11-16 (excluded); earliest week 2025-11-17
  const days = [
    { date: "2026-11-17", exerciseMin: 30 },          // current week: excluded
    { date: "2026-11-10", exerciseMin: 20 }, { date: "2026-11-12", exerciseMin: null }, { date: "2026-11-14", exerciseMin: 15 },
    { date: "2026-11-03", exerciseMin: 0 },            // week of 2026-11-02 totals 0: dropped
    { date: "2025-11-16", exerciseMin: 40 },           // week of 2025-11-10: older than 52 weeks
    { date: "2025-11-17", exerciseMin: 10 },           // first week in range
  ];
  expect(weeklyTotals(days, "2026-11-19")).toEqual([{ week: "2025-11-17", total: 10 }, { week: "2026-11-09", total: 35 }]);
});
it("direction wording", () => {
  expect(direction(-2.06, "kg", 364)).toBe("▼ 2.1 kg over 12 months");
  expect(direction(18.4, "min/week", 63)).toBe("▲ 18 min/week over 9 weeks");
  expect(direction(0.04, "kg", 100)).toBe("steady over 3 months");
});
```

- [ ] **Step 2: Run** `npx vitest run tests/health-trend.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** in `lib/modules/health/trend.ts`, reusing `addDays`, `dayOfWeek` and `daysBetween` from `lib/dates.ts`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(health): trend line, weekly totals and direction wording`

### Task 3: Chart component and Health page

**Files:**
- Create: `components/TrendChart.tsx` (server component, inline SVG)
- Modify: `app/health/page.tsx` (two charts above "Last 14 days")
- Modify: `scripts/seed.ts` (a year of demo data: weekly Saturday weigh-ins with a gentle downward drift; daily exercise minutes, none before about 8 months ago, so the "no bar" rule shows)

**Interfaces:**
- Consumes: Task 2 `Point`, `fitLine`, `weeklyTotals`, `direction`.
- Produces: `TrendChart({ title, value, points, kind, xLabels, unit }: { title: string; value?: string; points: Point[]; kind: "dots" | "bars"; xLabels: [string, string]; unit: "kg" | "min/week" })`. It fits the line itself, computes the sentence from the fitted values at the first and last x (span = last x − first x, in days), and renders "Not enough data yet" when `fitLine` returns null. It uses `Card` from `components/ui` for the title, with `value` in the header's right-hand slot.

- [ ] **Step 1: Implement the component.** The SVG uses a `viewBox` (e.g. 320×140) with `width="100%"`. Hairline grid lines with min/max y labels; dots or bars in `currentColor` (ink); the trend line in the signal yellow token; the two x labels (first and last month). Below the title, the direction sentence in the `muted` style. `role="img"` and `aria-label` = the sentence.
- [ ] **Step 2: Wire the page.** Load `health_daily` rows from `addDays(today, -364)` to today. Weight points: rows with a weight, `x = daysBetween(first date, date)`, `y = Number(weightKg)`; `value` = the latest weight, e.g. `61.2 kg`. Exercise points: `weeklyTotals(rows, today)` mapped to `x = daysBetween(first week, week)`, `y = total`. x labels are month names in the user's locale (`formatDay(..., { month: "short" })`).
- [ ] **Step 3: Verify locally.** Run `npm run build`; reseed a fresh PGlite dir (`DATABASE_URL=pglite:<dir> npm run db:seed`); start `ALLOW_NO_AUTH=1 DATABASE_URL=pglite:<dir> npx next start -p 3100`. Take iPhone 15 and desktop screenshots of `/health`, in both light and dark (`colorScheme: "dark"`). Expected: both charts drawn, the weight sentence "▼ … kg over 12 months", no exercise bars in the early months, and no NaN anywhere. Then on an empty DB, both charts say "Not enough data yet".
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `feat(health): weight and weekly exercise charts`

### Task 4: Clean-up SQL, Shortcuts and docs

**Files:**
- Create: `docs/migrations/2026-11-19-scale-copies.sql`
- Modify: `shortcuts/README.md` §2 (nightly fix) plus a new §3 "Health catch-up (run once)"
- Modify: `docs/CHANGELOG.md`, `README.md` (Health row, Next, Decisions)

- [ ] **Step 1: Write the SQL** (header: what it does, run after the new version is live, safe to run more than once):

```sql
UPDATE "health_daily" h SET "weight_kg" = NULL, "body_fat_pct" = NULL, "bmi" = NULL
FROM (
  SELECT "date", "weight_kg", "body_fat_pct", "bmi",
    LAG("weight_kg") OVER w AS pw, LAG("body_fat_pct") OVER w AS pf, LAG("bmi") OVER w AS pb
  FROM "health_daily" WHERE "weight_kg" IS NOT NULL WINDOW w AS (ORDER BY "date")
) p
WHERE h."date" = p."date" AND p."weight_kg" = p.pw
  AND p."body_fat_pct" IS NOT DISTINCT FROM p.pf AND p."bmi" IS NOT DISTINCT FROM p.pb;
```

- [ ] **Step 2: Verify the SQL** on an in-memory PGlite: seed rows d1 = 60.00, d2 = 60.00, d3 = 60.00, d5 = 60.00 (after a gap) and d8 = 59.50, each with the same body fat and BMI, then run the file twice. Expected: only d1 and d8 keep a weight.
- [ ] **Step 3: Shortcuts docs.**
  - In §2, add "Start Date *is today*" to the weight, body fat and BMI rows.
  - Write §3, the catch-up Shortcut, with Traditional Chinese labels and English in brackets:
    - 重複 (Repeat) 365 times. In each loop: 調整日期 (Adjust Date) today − Repeat Index days; 格式化日期 (Format Date) `yyyy-MM-dd`.
    - 尋找健康狀況樣本 (Find Health Samples) for 運動分鐘 (Exercise Minutes) on that day → 計算統計資料 (Calculate Statistics) 總和 (Sum). 如果 (If) the sum > 0, add `exerciseMin` to the day's 辭典 (Dictionary).
    - Same pattern for weight, body fat and BMI, each Limit 1.
    - 加入到變數 (Add to Variable) `days`.
    - After the loop, one 取得URL的內容 (Get Contents of URL) POST with `token` and `days` (陣列 (Array)).
    - Note the fallback: split the range into quarters if one run is too slow.
- [ ] **Step 4: Changelog and README.** The changelog entry lists the owner's steps in order: (1) wait for Ready; (2) run `docs/migrations/2026-11-19-scale-copies.sql`; (3) add "Start Date is today" to the three scale steps in the nightly Shortcut; (4) build and run the catch-up Shortcut once. In the README: the Health row mentions the charts, "Next" moves to Knowledge, and a Decisions row is added.
- [ ] **Step 5: Run** `npm test` and `npm run build`. Expected: pass. **Commit** `docs(health): scale copies clean-up, catch-up Shortcut, changelog`. Push to the session branch and to `main` (no schema change).
