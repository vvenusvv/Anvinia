# Anvinia

A personal assistant dashboard with a daily briefing sent to Discord and saved to Obsidian.

Live at **anvinia.vercel.app** (private, single user). Progress is logged in [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## What it does today

| Module | Features |
|---|---|
| Front page | Laid out like a newspaper: a fixed headline ("Eventually it will be good enough, and next time will be even better") over a short summary of the day; weather, clock and briefing status; numbered columns for the Timetable (7 days or a month of events, tasks and bills), Ledger (month spending by category, what comes out next) and Habits & body (check-ins, steps, weight, goal of the year); open projects; news |
| Projects | Several projects open at once, each a checklist of tasks with optional due dates and notes; loose tasks without a project; finished projects tucked away and reopenable |
| Achievements | Goals for this year, later years and long-term; tick a goal or count towards a target (+1 / −1) and it ticks itself at the target |
| Notes | Plain-text notes that save as you type, pinned to the top, searchable; lines starting `[ ]` become tappable checkboxes |
| Finance | Income and spending by month and category; subscriptions, instalments and credit cards (statement cycles, payment due dates, tick a payment as paid); a currency per item, converted to your home currency; Apple Pay purchases logged by an iOS Shortcut with a category picker |
| Habits | Daily check-ins, streaks, Discord reminders at a set time |
| Health | 12-month charts of weight (each weigh-in) and weekly exercise minutes, each with a trend line and its direction; steps, exercise minutes and active energy from the Apple Watch; weight, body fat and BMI from the smart scale (all via Apple Health); a by-hand Shortcut re-sends any chosen day (yesterday by default) |
| Insights | Daily news from your RSS feeds, picked and summarised by Gemini, fetched an hour before the briefing; a weekly AI & tech-tools trends summary (3–5 trends from several sources, new tools) at the day and time you set, also sent to Discord and Obsidian |
| Briefing | Every morning to Discord and as Markdown in your Obsidian vault: weather, events, tasks (with project), bills, repayments, news, unread Gmail (Primary) |
| Knowledge | Share a YouTube or Apple Podcasts link, a web page, pasted text or a PDF/text file (up to 4 MB) from the iPhone Share sheet or the page; Gemini makes a transcript, summary and key points in the background, and the summary is saved to your vault (`90 Anvinia/Knowledge/`). Check a note from `30 Knowledge/` against its source or a Google search: each claim is right, wrong or unverified, with what you missed. Daily flashcard review on fixed spaced intervals, and "🧠 N cards due" in the briefing. Spotify links aren't supported |
| Navigation | Phone tab bar: Front page, Projects, Notes, Finance, Habits, More (Achievements, Health, Insights, Knowledge, Settings); on desktop a row of section links under the Anvinia nameplate lists every module |
| Appearance | Newspaper look: warm paper, ink rules, Cambria headings (Caladea where Cambria isn't installed), Public Sans text, one deep-red accent. Light, dark or follow the device; switch in the masthead (desktop) or Settings, remembered per device |

**Next:** Knowledge is built; what comes next is open. Design in [`docs/superpowers/specs/2026-11-26-knowledge-design.md`](docs/superpowers/specs/2026-11-26-knowledge-design.md).

| | |
|---|---|
| Stack | Next.js 15 · Tailwind 4 · Drizzle ORM · Supabase (Postgres + Auth) · Vercel |
| Scheduling | cron-job.org (every 15 min) and GitHub Actions (backup, every 2 h) call `/api/cron/tick`; the app decides what is due |
| AI | Gemini API: news selection and summaries, weekly trends, Knowledge transcripts, summaries, note checks and flashcards |
| Phone data | iOS Shortcuts → `/api/ingest/*` (see [`shortcuts/README.md`](shortcuts/README.md)) |

## Run locally

```bash
npm install
npm run db:seed      # creates .data/pglite with made-up demo data in every module (London, GBP)
npm run dev          # http://localhost:3000
```

Without Supabase variables, sign-in is skipped in development. Without other keys, those sections show "not connected".

```bash
npm test             # unit tests (finance maths, streaks, cards, currency, renderers, scheduler)
npm run lint         # type-check
```

## Deploy

See [`docs/SETUP.md`](docs/SETUP.md) for the short reference.

## Manuals (plain language, no technical background needed)

- [`docs/SETUP-MANUAL.md`](docs/SETUP-MANUAL.md): try it on your own computer, then put it online, with troubleshooting
- [`docs/USER-MANUAL.md`](docs/USER-MANUAL.md): how to use every page
- PDF copies with screenshots: [`docs/pdf/SETUP-MANUAL.pdf`](docs/pdf/SETUP-MANUAL.pdf) and [`docs/pdf/USER-MANUAL.pdf`](docs/pdf/USER-MANUAL.pdf). Rebuild with `node scripts/build-manual-pdfs.mjs` (needs pandoc and Playwright's Chromium); styling is in `docs/manual.css`

## Layout

```
app/                 pages, server actions (app/actions.ts), API routes
  api/ingest/*       iOS Shortcuts webhooks (Bearer INGEST_TOKEN)
  api/cron/*         scheduler endpoints (Bearer CRON_SECRET)
  api/knowledge/work background worker for the Knowledge queue (Bearer CRON_SECRET, 300 s)
lib/
  db/schema.ts       all tables
  modules/           finance, habits, insights, projects, goals, notes, knowledge logic + queries
  integrations/      weather, discord, github, gmail, caldav, rss, gemini, fx
  briefing/          compose → render Markdown / Discord → send
  scheduler.ts       the tick: news, trends, briefing, habit reminders
components/          UI pieces (see DESIGN.md); modules.ts lists the sections for the nav
```

## Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | Vercel + Supabase Postgres; Gmail read-only | owner's call |
| 2026-11-26 | Redesign as a personal newspaper (chosen over a bento-tile layout from two mock-ups); Home renamed Front page | owner found the timetable look too basic |
| 2026-11-26 | Headings in Cambria with Caladea as the web font; Public Sans for text; paper `#F4EFE4`, ink `#1C1A16`, accent `#9E2B25` | owner's call; Cambria only ships with Windows/Office, and Caladea has the same metrics so iPhone and Mac match |
| 2026-11-26 | Front page headline is fixed in code, not a setting | owner's call; no migration needed |
| 2026-11-27 | Page grids declare `grid-cols-1` below `lg` and cards carry `min-w-0` | an implicit grid column grows to its widest child, so one long figure or row stretched Front page and Finance past the phone screen |
| 2026-11-27 | App icon: ink serif A with a press-red rule on newsprint (chosen over an ink tile and a double-rule monogram) | the old blue tile no longer matched the newspaper look; stays legible at 16px |
| 2026-11-26 | Discord embeds use the press red `#9E2B25` (one constant, `lib/brand.ts`) | match the app's new accent |
| 2026-11-18 | cron-job.org every 15 min, GitHub Actions as a 2-hour backup | GitHub ran the schedule only 2–4 times a day |
| 2026-11-18 | Gemini only (`gemini-flash-lite-latest`, minimal thinking) | fast enough for the 60 s scheduler limit |
| 2026-11-18 | Briefings saved to a private Obsidian vault repo | Obsidian is the knowledge centre |
| 2026-11-19 | Card payments: zero totals hidden, paid ones crossed out | no autopay on any card |
| 2026-11-20 | Theme colour `#75A0B3` (dimmed to `#5F8A9D` in dark mode), dark text on it | owner's call; white text on this blue fails contrast (2.8:1). Replaced 2026-11-26 |
| 2026-11-20 | Light/dark switch saved in the browser (per device), not a cookie or the database | applies before the page draws without making every page server-rendered; no migration |
| 2026-11-19 | Weekly trends instead of a newsletter/podcast to-do list | the unread pile was the problem; a short summary is enough |
| 2026-11-19 | Exercise minutes instead of workouts; unused Health fields removed | Shortcuts can't read workouts; only show what the Shortcut sends |
| 2026-11-19 | Health charts drawn by the app (no chart library), 12 months, straight trend line, no targets | the owner wants the direction at a glance; keeps the page light on the iPhone |
| 2026-11-20 | A Shortcut purchase is a duplicate only if resent within the same minute | the Shortcut sends no time, so a same-day rule dropped real repeat purchases |
| 2026-11-20 | A briefing or weekly summary that Discord rejects is retried on later ticks, 3 tries in all | Discord outages lost the day's briefing; the cap stops endless retries on a broken webhook |
| 2026-11-24 | Habit reminders sent as an embed in the theme blue `#75A0B3` | plain Discord text has no colour bar; matches the briefing |
| 2026-11-23 | Missed Health nights are re-sent by a by-hand Shortcut for a chosen day, no new code | the ingest endpoint already accepts a `date`; a re-send overwrites, so it is safe to repeat |
| 2026-11-25 | Reminders became tasks in the same table (project, order and done-time columns added) | existing reminders, the Home timeline and the briefing keep working with no data copy |
| 2026-11-25 | Notes checklists are typed `[ ]` / `[x]` lines in one plain-text body, no editor library | stays close to Markdown so it pastes into Obsidian cleanly; light on the phone |
| 2026-11-25 | Goals are a plain tick or a count towards a target, which ticks itself at the target | "read 24 books" needs progress; no project link keeps setup short |
| 2026-11-25 | Phone tab bar: Home, Projects, Notes, Finance, Habits, More (owner's option B) | six tabs fit at 390px; rarely used modules live under More |
| 2026-11-25 | Notes live in Anvinia, not Obsidian | quick jotting on the phone; Obsidian stays the knowledge centre, no sync built |
| 2026-11-26 | Knowledge transcripts by Gemini in the background (YouTube link read directly; Apple Podcasts audio uploaded to Gemini), in 20-minute windows on a 300 s worker route | no new account or cost; a transcription service can replace just that step later if accuracy falls short |
| 2026-11-26 | Note checks: against the source when it can be fetched, otherwise Gemini + Google Search; claims without a quote or link shown as "couldn't verify" | the owner's notes also come from books and papers with no transcript; never invent a verdict |
| 2026-11-26 | Check results kept in Anvinia; the note only gets a `checked:` date property | owner's call; avoids Obsidian Git conflicts while editing on the phone |
| 2026-11-26 | Testing by flashcards on fixed spaced intervals (1, 3, 7, 21, 60, 120 days), 15 new cards a day | owner chose spaced review and flashcards; fast on the phone |
| 2026-11-26 | Apple Podcasts links only (no Spotify); generated summaries saved under `90 Anvinia/Knowledge/`, notes read from `30 Knowledge/` | Spotify doesn't expose audio; keeps generated files out of the notes to check |
| 2026-12-02 | Manuals written as two new files, with the short `SETUP.md` kept | beginners need every step and a safe try-out path; the owner still needs a quick reference |
| 2026-12-02 | Manual PDFs built from the Markdown with pandoc and Chromium; screenshots copied from the portfolio repo and shrunk to JPEG (about 1.6 MB) | one source for the text, no new dependency in `package.json`, and the images are real screens of the app |
| 2026-11-30 | A note check whose source already failed goes straight to a web search; Retry on the source page picks the source up again from the step that failed | saves YouTube quota |
