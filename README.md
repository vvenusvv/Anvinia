# Anvinia

A personal assistant dashboard with a daily briefing sent to Discord and saved to Obsidian.

Live at **anvinia.vercel.app** (private, single user). Progress is logged in [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

## What it does today

| Module | Features |
|---|---|
| Home | Clock, weather, a 7-day timetable of calendar events, reminders and bills, habit check-ins, status of each module, news highlights |
| Finance | Income and spending by month and category; subscriptions, instalments and credit cards (statement cycles, payment due dates, tick a payment as paid); a currency per item, converted to your home currency; Apple Pay purchases logged by an iOS Shortcut with a category picker |
| Habits | Daily check-ins, streaks, Discord reminders at a set time |
| Health | Steps, active energy, workouts, weight, body fat and BMI from Apple Health (Xiaomi via Mi Fitness) |
| Insights | Daily news from your RSS feeds, picked and summarised by Gemini, fetched an hour before the briefing |
| Briefing | Every morning to Discord and as Markdown in your Obsidian vault: weather, events, reminders, bills, repayments, news, unread Gmail (Primary) |
| Knowledge | Coming soon |

**Next:** newsletters and podcasts as a digest to-do list, Health charts, then Knowledge (note checking and quizzes).

| | |
|---|---|
| Stack | Next.js 15 · Tailwind 4 · Drizzle ORM · Supabase (Postgres + Auth) · Vercel |
| Scheduling | cron-job.org (every 15 min) and GitHub Actions (backup, every 2 h) call `/api/cron/tick`; the app decides what is due |
| AI | Gemini API: news selection and summaries |
| Phone data | iOS Shortcuts → `/api/ingest/*` (see [`shortcuts/README.md`](shortcuts/README.md)) |

## Run locally

```bash
npm install
npm run db:seed      # creates .data/pglite with made-up demo data in every module (London, GBP)
npm run dev          # http://localhost:3000
```

Without Supabase variables, sign-in is skipped in development. Without other keys, those sections show "not connected".

```bash
npm test             # unit tests (finance maths, streaks, cards, currency, renderers)
npm run lint         # type-check
```

## Deploy

See [`docs/SETUP.md`](docs/SETUP.md).

## Layout

```
app/                 pages, server actions (app/actions.ts), API routes
  api/ingest/*       iOS Shortcuts webhooks (Bearer INGEST_TOKEN)
  api/cron/*         scheduler endpoints (Bearer CRON_SECRET)
lib/
  db/schema.ts       all tables
  modules/           finance, habits, insights logic + queries
  integrations/      weather, discord, github, gmail, caldav, rss, gemini, fx
  briefing/          compose → render Markdown / Discord → send
  scheduler.ts       the tick: news, briefing, habit reminders
components/          UI pieces (see DESIGN.md)
```
