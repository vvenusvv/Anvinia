# Health charts: design

Date: 2026-11-19 · Status: draft for owner approval · Phase 2, part 2

## Why

The owner wants to see at a glance **whether their weight and their exercise are heading the right way**. The trend is what matters, not single days. There are no targets: the charts just show the direction.

## How the data arrives today

- The nightly Health Shortcut (23:30) sends one day: steps, active energy and exercise minutes (運動分鐘) from the Apple Watch, plus weight, body fat and BMI from the smart scale (through Apple Health), to `/api/ingest/health`. Fields not sent are left as they are.
- The owner weighs themselves **every Saturday morning**, so there are about 4–5 weigh-ins a month.
- **Bug found:** the Shortcut's scale steps take the *latest* sample with no date limit, so every nightly run copies the last weigh-in onto that day. The database likely holds the same weight on seven days a week. That would break the charts and already makes the Health page's "since last reading" change read 0.
- Anvinia only has a few days of exercise data so far.

## Goals

- Two charts at the top of the Health page, each covering the **last 12 months**:
  - **Weight:** one dot per real weigh-in.
  - **Exercise:** one bar per week (the week's total exercise minutes).
- Each chart has a straight **trend line** and **one sentence giving the direction**, e.g. "▼ 2.1 kg over 12 months" and "▲ 18 min/week over 12 months".
- **One year of past data** is brought in once, so the charts are useful from day one.
- The copied weigh-ins are cleaned up, and the nightly Shortcut only sends scale data on the day of a weigh-in.

## Non-goals

- No targets, goal lines or "on track" messages.
- No charts for body fat, BMI, steps or active energy. The Body box and the 14-day table already show them.
- No tapping a point to see its value, and no zooming or range switching.
- No change to the weekly Shortcut schedule: the nightly Shortcut stays daily, because exercise minutes are daily totals.

## Anti-goals

- A chart that invents a direction from too few points, or from copied weigh-ins.
- A half-finished current week pulling the exercise trend down.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **1 (picked)** | Simple charts drawn by the app as inline SVG, server-rendered | No new dependency, matches the printed-timetable look, loads instantly on the iPhone. No tapping for exact values, so the latest value and the direction are labelled instead |
| 2 | A chart library (e.g. Recharts) | Tap-to-see values and built-in features, but a new dependency, a heavier client page, and work to make it fit the design |

The owner picked **1**.

History: the owner picked **bringing in past data once** (one year) over starting from now, because a direction needs several weeks of points.

## Design

### 1. Clean up the copied weigh-ins (owner runs SQL once)

`docs/migrations/2026-11-19-scale-copies.sql`: on any `health_daily` row whose weight, body fat and BMI all equal those of the **previous row that has a weight** (by date, so missed nights don't let a copy through), set those three to null. The file is safe to run more than once. *Claude's call: a real weigh-in with exactly the same weight, body fat and BMI as the one before would also be cleared; the catch-up below restores it, because it sends the real weigh-ins after the clean-up.*

### 2. Nightly Shortcut fix (owner edits on the iPhone)

In `shortcuts/README.md` §2, the weight, body fat and BMI steps get **Start Date is today**, so they return nothing on other days. Nothing is sent on those days, and the app already skips missing or zero scale values.

### 3. Catch-up: one year in one request

- **App:** `/api/ingest/health` also accepts `days`: a list of up to 400 entries, each with a `date` (YYYY-MM-DD) and any of the usual fields. Each entry is saved with the same rule as a single day: only fields that were sent are overwritten. A request may send either the usual single-day fields or `days`. The reply says how many days were saved.
- **Catch-up Shortcut** (new section in `shortcuts/README.md`, run once by hand):
  - Repeat 365 times, for each day going back from yesterday:
    - sum that day's 運動分鐘 (exercise minutes), and add it only when the sum is above 0 (a sum over no samples comes back as 0, which would fake a day of data before the Watch was worn);
    - get that day's weight, body fat and BMI, if any;
    - add a dictionary with the date and those values to a list.
  - Then send one POST to `/api/ingest/health` with `token` and `days`.
  - It sends exercise and scale fields only. Steps and active energy aren't charted, and the 14-day table fills itself from the nightly runs.
- If a single 365-day run proves too slow or crashes on the iPhone, the builder may split it into runs over shorter date ranges (e.g. one per quarter, with the range asked when the Shortcut starts). Each run still sends one request. *Claude's call.*
- Order for the owner: deploy → run the clean-up SQL → fix the nightly Shortcut → run the catch-up Shortcut once.

### 4. Charts on the Health page

- **Placement:** above the "Last 14 days" table. The two "Avg" figures stay where they are, and the other boxes are unchanged.
- **Weight chart:** "Weight · 12 months", with the latest weigh-in at the top right (e.g. 61.2 kg). One dot per day that has a weight in the last 365 days, the x position by date, plus the trend line. Below the title: the direction sentence.
- **Exercise chart:** "Exercise · weekly minutes · 12 months". One bar per week (Monday to Sunday) over the last 52 **complete** weeks; the current week is left out until it ends. A week whose total is 0 or missing has no bar and isn't used for the trend: the app can't tell "Watch not worn" from "no exercise", and zeros before the Watch would invent an upward trend (*Claude's call*). A week with some data counts days without data as 0. Then the trend line and the direction sentence.
- **Trend line:** a least-squares straight line through the points (weight: date → kg; exercise: week → minutes).
- **Direction sentence:** the line's value at the last point minus its value at the first, with ▲ / ▼ / "steady" and the span covered, e.g. "▼ 2.1 kg over 12 months", or "over 9 weeks" when there's less history. "Steady" is used when the change rounds to 0 (0.0 kg, or 0 min/week).
- **Too little data:** fewer than 3 points → the chart area says "Not enough data yet" (no line, no sentence).
- **Look:** follows `DESIGN.md`. Ink lines and dots, hairline grid, a few axis labels (min/max values, first and last month), and the yellow signal for the trend line. Colours come from the theme tokens so dark mode works. The SVG scales to the card width (phone and desktop), and has `role="img"` with the direction sentence as its label.

## Testing (left to the builder in detail)

- Pure helpers with unit tests: the least-squares line, weekly bucketing (Monday weeks, complete weeks only, empty weeks skipped), the direction sentence (▲ / ▼ / steady, span wording), the "fewer than 3 points" rule, and parsing `days` (dates, the 400 cap, single-day requests still working).
- Local check on the demo app (`npm run db:seed` gets a year of made-up weekly weigh-ins and daily exercise for screenshots), with phone and desktop screenshots.

## Database

No schema change, so no drizzle migration. The only SQL is the data clean-up in section 1, which the owner runs after the new version is live.

## Docs to update

`docs/CHANGELOG.md` (with the owner's four steps), `README.md` (Health row, Next, Decisions), and `shortcuts/README.md` (the nightly fix and the catch-up Shortcut, with Traditional Chinese labels and English in brackets).

## Left to the builder

- Exact SVG sizes, padding, tick count and label wording.
- How the catch-up Shortcut is written step by step (Repeat with Index, date arithmetic, formatting the date as yyyy-MM-dd), as long as it sends one request.
- Whether the chart helpers live in one file or two.

## Calls made by Claude (owner may override)

- Both charts cover 12 months, matching the catch-up.
- Exercise is summed per week, to line up with the weekly weigh-ins; the current half-week is excluded.
- No body fat or BMI charts.
- A straight trend line rather than a moving average.
- The clean-up removes copies by comparing each day with the previous day.
- The catch-up sends exercise and scale data only.
