# Weekly AI & tech-tools trends: design

Date: 2026-11-19 · Status: draft for owner approval · Phase 2, part 1 (Health charts come after, as a separate piece)

## Why

The owner used to subscribe to many newsletters to keep up with the newest trends, but stopped reading them: there was too much content, and the unread pile became the outcome. They have since unsubscribed from most. What they want is **to know the newest trends in AI and tech tools** without reading the sources.

## Goals

- Once a week, at a day and time the owner sets, deliver one short summary of the trends in AI and tech tools from the past 7 days.
- "Trend" means something that came up across several sources and kept coming up during the week, not just yesterday's launches.
- Deliver it to Discord, save it to Obsidian, and show the latest one on the Insights page.

## Non-goals

- No to-do or reading list, no "mark as read". The summary itself is enough (owner's words).
- No podcasts (the owner doesn't listen to them now).
- No Gmail or newsletter-inbox reading (most subscriptions are cancelled).
- No per-item summaries, and no daily trend message.
- Health charts are not part of this.

## Anti-goals (failure even if it technically works)

- Anything that builds up as an unread pile again: long digests, many messages, item counts that grow.
- Padding: inventing a trend in a quiet week, or presenting one launch as a trend.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Collect feed items daily into a table; summarise the stored week once a week | Covers the full 7 days; one AI call a week. Needs a new table and a cleanup of old items |
| B | Fetch all feeds only at summary time | Simplest, but feeds keep only their last 10–50 items (Product Hunt and HN cover about a day), so the result leans on the slow feeds |
| C | Daily AI summaries, then a weekly summary of those | Small AI calls, but 8 calls a week, and each daily note filters before the weekly pattern is visible |

The owner picked **A**.

## Design

### Sources (default feed list, editable in Settings)

| Feed | URL |
|---|---|
| TLDR AI | https://tldr.tech/api/rss/ai |
| The Rundown AI | https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml |
| Product Hunt | https://www.producthunt.com/feed |
| Hacker News (best) | https://hnrss.org/best |
| Simon Willison | https://simonwillison.net/atom/everything/ |
| Latent Space | https://www.latent.space/feed |
| The Verge (AI) | https://www.theverge.com/rss/ai-artificial-intelligence/index.xml |

All seven were checked on 2026-11-19: they answer with HTTP 200 and were updated recently.

### Settings (new fields on the `settings` row)

- `trends_day`: day of the week, 0 = Sunday … 6 = Saturday. Default 0 (Sunday).
- `trends_time`: HH:MM local time. Default `09:00`.
- `trends_feeds`: list of feed URLs. Default is the list above. **An empty list turns the feature off.**
- On the Settings page: a day select, a time input, a feeds textarea (one per line), and a "Send this week's trends now" button, next to the existing daily-briefing controls.

### Collection (daily)

- On the first scheduler tick of each local day (once-a-day claim key `trends-collect:<date>`, the same pattern as the existing claims), fetch `trends_feeds` with `fetchFeeds(urls, perFeed = 50)` and save new items to a new table `trend_items`: url (unique), title, source, snippet, published (when the feed gives it) and first_seen (date). Items whose URL is already stored are skipped.
- In the same run, delete items whose first_seen is older than 28 days.
- If a fetch fails, the claim is released and the next tick retries, as the scheduler already does for news.

### Weekly summary

- **When:** on a tick where the local weekday = `trends_day` and the local time ≥ `trends_time`, claim `trends:<ISO year>-W<ISO week>` once. Run today's collection first so the latest items are included.
- **Input:** `trend_items` with first_seen in the last 7 days (including today), as title + source + a short snippet, each with an index.
- **Model:** Gemini (same key, same `GEMINI_MODEL` default, same structured-JSON style as `summariseNewsGemini`). The output is the trends, plus "new tools worth a look", referring to items by index so links come from stored data, never from the model.
- **Content rules in the prompt:** 3–5 trends. A trend must be backed by items from **at least 2 different sources**. Each trend gets a short title, a 1–2 sentence explanation (what is happening and why it matters), and 2–3 example items. Then up to 5 new tools worth a look. In a quiet week, fewer trends is fine: never pad.
- **Storage:** new table `trend_digests`: week key (unique, e.g. `2026-W47`), period start/end dates, the structured result (JSON), the Markdown text, sent_at and delivery_error (like `briefings`).
- **Delivery:**
  - Discord: one message using the same webhook as the briefing.
  - Obsidian: `<parent of OBSIDIAN_FOLDER>/Weekly Trends/<week key>.md`, e.g. `90 Anvinia/Weekly Trends/2026-W47.md`, through the existing `upsertFile`, with front-matter (week, period, type: weekly-trends).
  - Insights page: the latest digest shown above today's news.
- **Failures:**
  - If Gemini fails, release the claim so the next tick retries, as the briefing does.
  - A Discord or Obsidian failure is recorded on the digest row and doesn't block the other destination.
  - Without a Gemini key, no digest is produced, and Settings shows Gemini as not connected (as it does today).

### Example of what the owner receives

```
Weekly trends · 16–22 Nov
1. Coding agents move into the terminal
   Three launches and two HN threads this week… why it matters: …
   · Link A (TLDR AI) · Link B (Hacker News) · Link C (Simon Willison)
2. …
New tools worth a look: Tool X · Tool Y · Tool Z
```

### Database

- One drizzle migration: the two new tables plus the three new settings columns.
- One rerunnable SQL file: `docs/migrations/<date>-weekly-trends.sql`.
- The owner runs the SQL **before** the code goes live (the app reads the new columns), then the code is pushed to `main`.

### Docs to update with the change

`docs/CHANGELOG.md`, `README.md` (Insights row and "Next"), `docs/SETUP.md` (no new keys needed; mention the Settings fields), and `PRODUCT.md` (the Built/Planned lines).

## Left to the builder

- The exact prompt wording, and how long each snippet is. Daily newsletters such as TLDR AI put many stories in one item, so a longer snippet for those helps.
- Keeping the Gemini call inside the scheduler's 60-second limit. Expect about 500–800 items a week; send titles and short snippets, and cap the input (e.g. newest 600) if needed. Use the same 40-second timeout pattern as news.
- The Discord message layout, which must fit Discord's embed limits.
- Tests: the due check (weekday and time, once per ISO week), the retention cut-off, and mapping model indices back to stored items.

## Calls made by Claude (owner may override)

- Default schedule: Sunday 09:00 (the owner will set their own).
- Item retention: 28 days.
- No catch-up: if every tick fails on the chosen day, that week has no digest (the "Send this week's trends now" button covers it).
- The first digest after launch only covers the days collected so far.
- "At least 2 sources per trend" rule, and 3–5 trends.
- Where the digest goes: Discord, plus Obsidian folder `Weekly Trends` next to `Daily Briefings`, plus the Insights page.
- The starting feed list of 7.
